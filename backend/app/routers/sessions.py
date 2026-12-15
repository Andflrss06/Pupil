from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session as DBSession
from sqlmodel import select

from app import gemini_client
from app.config import settings
from app.db import get_session
from app.deps import get_device
from app.models import Device, Message, Session
from app.prompts import build_first_message, build_system_prompt
from app.schemas import MessageCreate, MessageReplyOut, SessionCreate, SessionCreateOut
from app.traits import SUPPORTED_LANGUAGES, validate_trait_ids

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.post("", response_model=SessionCreateOut, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionCreate,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> SessionCreateOut:
    """Create a new teaching session and return it with the student's opening line."""
    topic_title = payload.topic_title.strip()
    if len(topic_title) < 2 or len(topic_title) > 120:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="topic_title must be between 2 and 120 characters",
        )

    if payload.language not in SUPPORTED_LANGUAGES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"language must be one of: {', '.join(SUPPORTED_LANGUAGES)}",
        )

    source_text = payload.source_text.strip() if payload.source_text else None
    if source_text == "":
        source_text = None
    if source_text is not None and len(source_text) > settings.MAX_SOURCE_TEXT_CHARS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"source_text must be at most {settings.MAX_SOURCE_TEXT_CHARS} characters",
        )

    try:
        trait_ids = validate_trait_ids(payload.trait_ids)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    db_session = Session(
        device_id=device.id,
        topic_title=topic_title,
        source_text=source_text,
        source_kind="text",
        language=payload.language,
        trait_ids=trait_ids,
    )
    db.add(db_session)

    if device.preferred_language != payload.language:
        device.preferred_language = payload.language
        db.add(device)

    db.flush()

    first_message = build_first_message(topic_title, payload.language)
    opening_msg = Message(
        session_id=db_session.id,
        role="student",
        content=first_message,
    )
    db.add(opening_msg)
    db.commit()
    db.refresh(db_session)

    return SessionCreateOut(
        id=db_session.id,
        device_id=db_session.device_id,
        topic_title=db_session.topic_title,
        source_text=db_session.source_text,
        source_kind=db_session.source_kind,
        language=db_session.language,
        trait_ids=db_session.trait_ids,
        status=db_session.status,
        turn_count=db_session.turn_count,
        created_at=db_session.created_at,
        finished_at=db_session.finished_at,
        first_message=first_message,
    )


@router.post("/{session_id}/messages", response_model=MessageReplyOut)
def post_message(
    session_id: UUID,
    payload: MessageCreate,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> MessageReplyOut:
    """Accept a user explanation turn, get Gemini's in-character student reply, and save both."""
    content = payload.content.strip()
    if not content or len(content) > settings.MAX_USER_MESSAGE_CHARS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"content must be between 1 and {settings.MAX_USER_MESSAGE_CHARS} characters",
        )

    db_session = db.exec(
        select(Session).where(Session.id == session_id, Session.device_id == device.id)
    ).first()
    if db_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found",
        )

    if db_session.status != "active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Session is already finished",
        )

    prior_messages = db.exec(
        select(Message)
        .where(Message.session_id == db_session.id)
        .order_by(Message.created_at.asc())
    ).all()
    history = [(msg.role, msg.content) for msg in prior_messages]

    system_prompt = build_system_prompt(
        topic_title=db_session.topic_title,
        source_text=db_session.source_text,
        trait_ids=db_session.trait_ids,
        language=db_session.language,
    )

    # Call Gemini before persisting the user turn so a transient failure never leaves orphan turns.
    reply_text = gemini_client.chat_reply(
        system_prompt=system_prompt,
        history=history,
        user_message=content,
    )

    user_msg = Message(session_id=db_session.id, role="user", content=content)
    student_msg = Message(session_id=db_session.id, role="student", content=reply_text)
    db_session.turn_count += 1

    db.add(user_msg)
    db.add(student_msg)
    db.add(db_session)
    db.commit()
    db.refresh(student_msg)
    db.refresh(db_session)

    return MessageReplyOut(
        id=student_msg.id,
        session_id=student_msg.session_id,
        role=student_msg.role,
        content=student_msg.content,
        created_at=student_msg.created_at,
        turn_count=db_session.turn_count,
    )
