import logging
import re

from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import JSONResponse

from app import gemini_client
from app.config import settings
from app.deps import get_device
from app.materials_extractor import MaterialValidationError, detect_file_type, sanitize_filename
from app.models import Device
from app.schemas import TranscribeOut

router = APIRouter(prefix="/api", tags=["transcribe"])
logger = logging.getLogger(__name__)

_UNCLEAR_MARKER = "[UNCLEAR]"
_TIMESTAMP_ONLY_RE = re.compile(r"^[\d:\s.\-\[\]()]+$")


@router.post("/transcribe", response_model=TranscribeOut)
async def transcribe_audio(
    file: UploadFile = File(...),
    _device: Device = Depends(get_device),
) -> TranscribeOut | JSONResponse:
    """
    Transcribe a short voice recording in any language via Gemini.
    Audio bytes are processed in memory and never stored.
    """
    max_bytes = settings.MAX_FILE_MB * 1024 * 1024
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={
                "detail": f"Audio exceeds {settings.MAX_FILE_MB} MB limit",
                "code": "file_too_large",
            },
        )

    filename = sanitize_filename(file.filename or "recording.webm")
    try:
        kind, mime, _ = detect_file_type(data, filename)
    except MaterialValidationError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
        )

    if kind != "audio":
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "detail": "Uploaded file is not a supported audio format",
                "code": "unsupported_file_type",
            },
        )

    try:
        transcript = gemini_client.extract_from_bytes(
            data=data,
            mime_type=mime,
            instruction=(
                "Listen to this audio and transcribe the spoken words verbatim in whatever language "
                "the speaker is using (do not translate). Do not include timestamps or sound labels. "
                "If there is no intelligible human speech, only silence/noise, or you cannot understand it, "
                f"reply with exactly {_UNCLEAR_MARKER} and nothing else. "
                "Return only the spoken transcript text."
            ),
            timeout_ms=45_000,
        )
    except gemini_client.GeminiClientError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
        )
    except Exception as exc:
        logger.warning("Audio transcription failed: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Could not transcribe audio",
                "code": "transcription_unclear",
            },
        )

    cleaned = transcript.strip()
    if not cleaned or _UNCLEAR_MARKER in cleaned or _TIMESTAMP_ONLY_RE.match(cleaned):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Could not understand the audio",
                "code": "transcription_unclear",
            },
        )

    return TranscribeOut(text=cleaned[: settings.MAX_USER_MESSAGE_CHARS])
