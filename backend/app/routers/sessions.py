import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlmodel import Session as DBSession
from sqlmodel import select

from app import gemini_client
from app.config import settings
from app.db import get_session
from app.deps import get_device
from app.models import Device, Evaluation, Message, Session, utc_now
from app.prompts import (
    build_evaluation_prompt,
    build_first_message,
    build_opening_instruction,
    build_system_prompt,
)
from app.schemas import (
    EvaluationOut,
    MessageCreate,
    MessageOut,
    MessageReplyOut,
    SessionCreate,
    SessionCreateOut,
    SessionDetailOut,
    SessionListItemOut,
)
from app.traits import SUPPORTED_LANGUAGES, validate_trait_ids

router = APIRouter(prefix="/api/sessions", tags=["sessions"])
logger = logging.getLogger(__name__)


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

    system_prompt = build_system_prompt(
        topic_title=topic_title,
        source_text=source_text,
        trait_ids=trait_ids,
        language=payload.language,
    )
    opening_instruction = build_opening_instruction(topic_title, payload.language)
    try:
        first_message = gemini_client.generate_opening_message(system_prompt, opening_instruction)
    except gemini_client.GeminiClientError as exc:
        # Session creation must never fail because of the opening message.
        logger.warning("Falling back to templated opening message: code=%s", exc.code)
        first_message = build_first_message(topic_title, payload.language, trait_ids)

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


@router.get("", response_model=list[SessionListItemOut])
def list_sessions(
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> list[SessionListItemOut]:
    """List all sessions belonging to the current device, newest first."""
    rows = db.exec(
        select(Session, Evaluation.score_total)
        .outerjoin(Evaluation, Evaluation.session_id == Session.id)
        .where(Session.device_id == device.id)
        .order_by(Session.created_at.desc())
    ).all()

    return [
        SessionListItemOut(
            id=s.id,
            device_id=s.device_id,
            topic_title=s.topic_title,
            source_kind=s.source_kind,
            language=s.language,
            trait_ids=s.trait_ids,
            status=s.status,
            turn_count=s.turn_count,
            created_at=s.created_at,
            finished_at=s.finished_at,
            score_total=score_total,
        )
        for s, score_total in rows
    ]


@router.get("/{session_id}", response_model=SessionDetailOut)
def get_session_detail(
    session_id: UUID,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> SessionDetailOut:
    """Return a single session with its messages and optional evaluation."""
    db_session = db.exec(
        select(Session).where(Session.id == session_id, Session.device_id == device.id)
    ).first()
    if db_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found",
        )

    messages = db.exec(
        select(Message)
        .where(Message.session_id == db_session.id)
        .order_by(Message.created_at.asc())
    ).all()

    evaluation = db.exec(
        select(Evaluation).where(Evaluation.session_id == db_session.id)
    ).first()

    return SessionDetailOut(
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
        messages=[
            MessageOut(
                id=m.id,
                session_id=m.session_id,
                role=m.role,
                content=m.content,
                created_at=m.created_at,
            )
            for m in messages
        ],
        evaluation=(
            EvaluationOut(
                id=evaluation.id,
                session_id=evaluation.session_id,
                score_total=evaluation.score_total,
                score_clarity=evaluation.score_clarity,
                score_accuracy=evaluation.score_accuracy,
                score_analogies=evaluation.score_analogies,
                score_adaptation=evaluation.score_adaptation,
                strengths=evaluation.strengths,
                gaps=evaluation.gaps,
                summary=evaluation.summary,
                suggested_next=evaluation.suggested_next,
                created_at=evaluation.created_at,
            )
            if evaluation
            else None
        ),
    )


@router.post("/{session_id}/finish", response_model=EvaluationOut)
def finish_session(
    session_id: UUID,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> EvaluationOut | JSONResponse:
    """Evaluate the session transcript via Gemini, store Evaluation, and mark finished."""
    db_session = db.exec(
        select(Session).where(Session.id == session_id, Session.device_id == device.id)
    ).first()
    if db_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found",
        )

    existing_eval = db.exec(
        select(Evaluation).where(Evaluation.session_id == db_session.id)
    ).first()
    if existing_eval is not None:
        return EvaluationOut(
            id=existing_eval.id,
            session_id=existing_eval.session_id,
            score_total=existing_eval.score_total,
            score_clarity=existing_eval.score_clarity,
            score_accuracy=existing_eval.score_accuracy,
            score_analogies=existing_eval.score_analogies,
            score_adaptation=existing_eval.score_adaptation,
            strengths=existing_eval.strengths,
            gaps=existing_eval.gaps,
            summary=existing_eval.summary,
            suggested_next=existing_eval.suggested_next,
            created_at=existing_eval.created_at,
        )

    if db_session.turn_count < 2:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "detail": "At least 2 user turns are required before finishing.",
                "code": "too_few_turns",
            },
        )

    messages = db.exec(
        select(Message)
        .where(Message.session_id == db_session.id)
        .order_by(Message.created_at.asc())
    ).all()
    transcript = [(m.role, m.content) for m in messages]

    system_instruction, evaluation_input = build_evaluation_prompt(
        topic_title=db_session.topic_title,
        source_text=db_session.source_text,
        trait_ids=db_session.trait_ids,
        transcript=transcript,
        language=db_session.language,
    )

    result = gemini_client.evaluate(system_instruction, evaluation_input)

    evaluation = Evaluation(
        session_id=db_session.id,
        score_total=result.score_total,
        score_clarity=result.score_clarity,
        score_accuracy=result.score_accuracy,
        score_analogies=result.score_analogies,
        score_adaptation=result.score_adaptation,
        strengths=result.strengths,
        gaps=result.gaps,
        summary=result.summary,
        suggested_next=result.suggested_next,
    )
    db_session.status = "finished"
    db_session.finished_at = utc_now()

    db.add(evaluation)
    db.add(db_session)
    db.commit()
    db.refresh(evaluation)

    return EvaluationOut(
        id=evaluation.id,
        session_id=evaluation.session_id,
        score_total=evaluation.score_total,
        score_clarity=evaluation.score_clarity,
        score_accuracy=evaluation.score_accuracy,
        score_analogies=evaluation.score_analogies,
        score_adaptation=evaluation.score_adaptation,
        strengths=evaluation.strengths,
        gaps=evaluation.gaps,
        summary=evaluation.summary,
        suggested_next=evaluation.suggested_next,
        created_at=evaluation.created_at,
    )
