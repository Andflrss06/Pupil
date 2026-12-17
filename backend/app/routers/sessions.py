import logging
from uuid import UUID, uuid4

from deep_translator import GoogleTranslator, MyMemoryTranslator
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import JSONResponse
from sqlmodel import Session as DBSession
from sqlmodel import func, select

from app import gemini_client
from app.config import settings
from app.db import get_session
from app.deps import get_device
from app.models import (
    Device,
    Evaluation,
    EvaluationTranslation,
    Material,
    Message,
    Session,
    SessionContext,
    utc_now,
)
from app.prompts import (
    build_evaluation_prompt,
    build_evaluation_translation_prompt,
    build_first_message,
    build_materials_digest_prompt,
    build_opening_instruction,
    build_system_prompt,
)
from app.schemas import (
    EvaluationOut,
    EvaluationTranslationOut,
    MessageCreate,
    MessageOut,
    MessageReplyOut,
    SessionCreate,
    SessionCreateOut,
    SessionDetailOut,
    SessionListItemOut,
    SessionMaterialOut,
)
from app.traits import SUPPORTED_LANGUAGES, validate_trait_ids

router = APIRouter(prefix="/api/sessions", tags=["sessions"])
logger = logging.getLogger(__name__)


def _generate_opening_with_fallback(
    *,
    topic_title: str,
    source_text: str | None,
    trait_ids: list[str],
    language: str,
    study_digest: dict | None = None,
) -> str:
    """Generate a profile-specific opening message via Gemini, falling back to template."""
    system_prompt = build_system_prompt(
        topic_title=topic_title,
        source_text=source_text,
        trait_ids=trait_ids,
        language=language,
        study_digest=study_digest,
    )
    key_concepts = (
        study_digest.get("key_concepts", [])
        if study_digest and study_digest.get("relevant")
        else None
    )
    opening_instruction = build_opening_instruction(
        topic_title,
        language,
        key_concepts=key_concepts,
    )
    try:
        return gemini_client.generate_opening_message(system_prompt, opening_instruction)
    except gemini_client.GeminiClientError as exc:
        logger.warning("Falling back to templated opening message: code=%s", exc.code)
        return build_first_message(topic_title, language, trait_ids)


def _prepare_materials_digest(
    topic_title: str,
    materials: list[Material],
) -> dict:
    """Run the topic-authoritative digest call with a safe raw-text fallback."""
    remaining = settings.MAX_MATERIAL_CHARS_TOTAL
    material_tuples: list[tuple[str, str, str]] = []
    fallback_chunks: list[str] = []

    for mat in materials:
        if remaining <= 0:
            break
        slice_text = mat.extracted_text[:remaining]
        remaining -= len(slice_text)
        material_tuples.append((str(mat.id), mat.filename, slice_text))
        fallback_chunks.append(slice_text)

    sys_instr, digest_input = build_materials_digest_prompt(topic_title, material_tuples)
    try:
        digest_out = gemini_client.build_materials_digest(sys_instr, digest_input)
        return digest_out.model_dump()
    except gemini_client.GeminiClientError as exc:
        logger.warning("Material digest failed (%s); falling back to raw text", exc.code)
        return {
            "relevant": True,
            "relevant_file_ids": [str(m.id) for m in materials],
            "key_concepts": [],
            "notes": "\n\n".join(fallback_chunks),
        }


@router.post("", response_model=SessionCreateOut, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionCreate,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> SessionCreateOut:
    """Create a new teaching session, attach optional materials, and return the opening line."""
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

    # Validate optional material_ids: deduplicate, check cap, ownership, and unattached state.
    unique_mat_ids = list(dict.fromkeys(payload.material_ids))
    if len(unique_mat_ids) > settings.MAX_FILES_PER_SESSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"At most {settings.MAX_FILES_PER_SESSION} materials can be attached",
        )

    attached_materials: list[Material] = []
    if unique_mat_ids:
        found = db.exec(
            select(Material).where(
                Material.id.in_(unique_mat_ids),
                Material.device_id == device.id,
                Material.session_id.is_(None),
            )
        ).all()
        if len(found) != len(unique_mat_ids):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more materials are invalid, unavailable, or already attached",
            )
        by_id = {m.id: m for m in found}
        attached_materials = [by_id[mid] for mid in unique_mat_ids]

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

    study_digest: dict | None = None
    materials_ignored = 0
    if attached_materials:
        study_digest = _prepare_materials_digest(topic_title, attached_materials)
        is_relevant = bool(study_digest.get("relevant"))
        relevant_ids = set(study_digest.get("relevant_file_ids", [])) if is_relevant else set()

        for mat in attached_materials:
            mat.session_id = db_session.id
            mat.used = is_relevant and (str(mat.id) in relevant_ids or not relevant_ids)
            if not mat.used:
                materials_ignored += 1
            db.add(mat)

        db.add(
            SessionContext(
                session_id=db_session.id,
                digest=study_digest,
                materials_relevant=is_relevant,
            )
        )

    first_message = _generate_opening_with_fallback(
        topic_title=topic_title,
        source_text=source_text,
        trait_ids=trait_ids,
        language=payload.language,
        study_digest=study_digest,
    )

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
        materials=[
            SessionMaterialOut(id=m.id, filename=m.filename, kind=m.kind, used=m.used)
            for m in attached_materials
        ],
        materials_ignored=materials_ignored,
    )


@router.post("/{session_id}/restart", response_model=SessionCreateOut, status_code=status.HTTP_201_CREATED)
def restart_session(
    session_id: UUID,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> SessionCreateOut:
    """Create a fresh session with the same topic, profile, materials, and digest."""
    old_session = db.exec(
        select(Session).where(Session.id == session_id, Session.device_id == device.id)
    ).first()
    if old_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found",
        )

    old_materials = db.exec(
        select(Material).where(
            Material.session_id == old_session.id,
            Material.device_id == device.id,
        )
    ).all()
    old_context = db.exec(
        select(SessionContext).where(SessionContext.session_id == old_session.id)
    ).first()

    new_session = Session(
        device_id=device.id,
        topic_title=old_session.topic_title,
        source_text=old_session.source_text,
        source_kind=old_session.source_kind,
        language=old_session.language,
        trait_ids=list(old_session.trait_ids),
    )
    db.add(new_session)
    db.flush()

    copied_materials: list[Material] = []
    for old_m in old_materials:
        copied = Material(
            id=uuid4(),
            device_id=device.id,
            session_id=new_session.id,
            filename=old_m.filename,
            kind=old_m.kind,
            mime=old_m.mime,
            extracted_text=old_m.extracted_text,
            char_count=old_m.char_count,
            status=old_m.status,
            used=old_m.used,
        )
        db.add(copied)
        copied_materials.append(copied)

    study_digest: dict | None = None
    if old_context is not None:
        study_digest = dict(old_context.digest)
        db.add(
            SessionContext(
                session_id=new_session.id,
                digest=study_digest,
                materials_relevant=old_context.materials_relevant,
            )
        )

    first_message = _generate_opening_with_fallback(
        topic_title=new_session.topic_title,
        source_text=new_session.source_text,
        trait_ids=new_session.trait_ids,
        language=new_session.language,
        study_digest=study_digest if (old_context and old_context.materials_relevant) else None,
    )
    db.add(Message(session_id=new_session.id, role="student", content=first_message))
    db.commit()
    db.refresh(new_session)

    materials_ignored = sum(1 for m in copied_materials if not m.used)
    return SessionCreateOut(
        id=new_session.id,
        device_id=new_session.device_id,
        topic_title=new_session.topic_title,
        source_text=new_session.source_text,
        source_kind=new_session.source_kind,
        language=new_session.language,
        trait_ids=new_session.trait_ids,
        status=new_session.status,
        turn_count=new_session.turn_count,
        created_at=new_session.created_at,
        finished_at=new_session.finished_at,
        first_message=first_message,
        materials=[
            SessionMaterialOut(id=m.id, filename=m.filename, kind=m.kind, used=m.used)
            for m in copied_materials
        ],
        materials_ignored=materials_ignored,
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

    ctx = db.exec(
        select(SessionContext).where(SessionContext.session_id == db_session.id)
    ).first()
    study_digest = ctx.digest if (ctx and ctx.materials_relevant) else None

    system_prompt = build_system_prompt(
        topic_title=db_session.topic_title,
        source_text=db_session.source_text,
        trait_ids=db_session.trait_ids,
        language=db_session.language,
        study_digest=study_digest,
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

    mat_counts_rows = db.exec(
        select(Material.session_id, func.count(Material.id))
        .where(Material.device_id == device.id, Material.session_id.is_not(None))
        .group_by(Material.session_id)
    ).all()
    mat_counts = {sess_id: count for sess_id, count in mat_counts_rows}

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
            materials_count=mat_counts.get(s.id, 0),
        )
        for s, score_total in rows
    ]


@router.get("/{session_id}", response_model=SessionDetailOut)
def get_session_detail(
    session_id: UUID,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> SessionDetailOut:
    """Return a single session with its messages, materials, and optional evaluation."""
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

    materials = db.exec(
        select(Material)
        .where(Material.session_id == db_session.id, Material.device_id == device.id)
        .order_by(Material.created_at.asc())
    ).all()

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
        materials=[
            SessionMaterialOut(id=m.id, filename=m.filename, kind=m.kind, used=m.used)
            for m in materials
        ],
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

    ctx = db.exec(
        select(SessionContext).where(SessionContext.session_id == db_session.id)
    ).first()
    study_digest = ctx.digest if (ctx and ctx.materials_relevant) else None

    system_instruction, evaluation_input = build_evaluation_prompt(
        topic_title=db_session.topic_title,
        source_text=db_session.source_text,
        trait_ids=db_session.trait_ids,
        transcript=transcript,
        language=db_session.language,
        study_digest=study_digest,
    )

    result, used_fallback = gemini_client.evaluate(system_instruction, evaluation_input)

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
        evaluated_with_fallback=used_fallback,
    )


@router.post("/{session_id}/evaluation/translate", response_model=EvaluationTranslationOut)
def translate_session_evaluation(
    session_id: UUID,
    lang: str = Query(description="Target language: en, es, or hi"),
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> EvaluationTranslationOut:
    """Return the session evaluation translated into `lang`, caching the result in Postgres."""
    if lang not in SUPPORTED_LANGUAGES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"lang must be one of: {', '.join(SUPPORTED_LANGUAGES)}",
        )

    db_session = db.exec(
        select(Session).where(Session.id == session_id, Session.device_id == device.id)
    ).first()
    if db_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found",
        )

    evaluation = db.exec(
        select(Evaluation).where(Evaluation.session_id == db_session.id)
    ).first()
    if evaluation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evaluation not found",
        )

    if lang == db_session.language:
        return EvaluationTranslationOut(
            language=lang,
            strengths=evaluation.strengths,
            gaps=evaluation.gaps,
            summary=evaluation.summary,
            suggested_next=evaluation.suggested_next,
        )

    cached = db.exec(
        select(EvaluationTranslation).where(
            EvaluationTranslation.evaluation_id == evaluation.id,
            EvaluationTranslation.language == lang,
        )
    ).first()
    if cached is not None:
        return EvaluationTranslationOut(
            language=cached.language,
            strengths=cached.strengths,
            gaps=cached.gaps,
            summary=cached.summary,
            suggested_next=cached.suggested_next,
        )

    # Batch all fields into one translation request to avoid rate limits.
    sep = "\n|||\n"
    texts: list[str] = [evaluation.summary, *evaluation.strengths, *evaluation.gaps]
    if evaluation.suggested_next:
        texts.append(evaluation.suggested_next)
    joined = sep.join(texts)

    _MYMEMORY_LANG = {"en": "en-US", "es": "es-ES", "hi": "hi-IN"}
    translated_joined: str | None = None
    try:
        translated_joined = GoogleTranslator(source=db_session.language, target=lang).translate(joined)
    except Exception as exc:
        logger.warning("GoogleTranslator failed: %s", type(exc).__name__)

    if not translated_joined:
        try:
            src_mm = _MYMEMORY_LANG.get(db_session.language, "en-US")
            tgt_mm = _MYMEMORY_LANG.get(lang, "en-US")
            mm = MyMemoryTranslator(source=src_mm, target=tgt_mm)
            mm_parts = [mm.translate(t[:480]) or t for t in texts]
            translated_joined = sep.join(mm_parts)
        except Exception as exc:
            logger.warning("MyMemoryTranslator failed: %s", type(exc).__name__)

    if not translated_joined:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Translation service is temporarily unavailable.",
        )

    parts = [p.strip() for p in translated_joined.split("|||")]
    if len(parts) != len(texts):
        parts = [p.strip() for p in translated_joined.splitlines() if p.strip()]

    def _pick(idx: int, fallback: str) -> str:
        return parts[idx] if idx < len(parts) and parts[idx] else fallback

    translated_summary = _pick(0, evaluation.summary)
    s_start = 1
    g_start = s_start + len(evaluation.strengths)
    translated_strengths = [
        _pick(s_start + i, item) for i, item in enumerate(evaluation.strengths)
    ]
    translated_gaps = [
        _pick(g_start + i, gap) for i, gap in enumerate(evaluation.gaps)
    ]
    n_idx = g_start + len(evaluation.gaps)
    translated_next = (
        _pick(n_idx, evaluation.suggested_next) if evaluation.suggested_next else None
    )

    row = EvaluationTranslation(
        evaluation_id=evaluation.id,
        language=lang,
        strengths=translated_strengths,
        gaps=translated_gaps,
        summary=translated_summary,
        suggested_next=translated_next,
    )
    db.add(row)
    db.commit()

    return EvaluationTranslationOut(
        language=lang,
        strengths=translated_strengths,
        gaps=translated_gaps,
        summary=translated_summary,
        suggested_next=translated_next,
    )
