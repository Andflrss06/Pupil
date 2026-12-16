import logging
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse
from sqlmodel import Session as DBSession
from sqlmodel import func, select

from app import gemini_client
from app.config import settings
from app.db import get_session
from app.deps import get_device
from app.materials_extractor import (
    MaterialValidationError,
    extract_material_text,
    sanitize_filename,
)
from app.models import Device, Material
from app.schemas import MaterialUploadOut

router = APIRouter(prefix="/api/materials", tags=["materials"])
logger = logging.getLogger(__name__)


@router.post("", response_model=MaterialUploadOut, status_code=status.HTTP_201_CREATED)
async def upload_material(
    file: UploadFile = File(...),
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> MaterialUploadOut | JSONResponse:
    """Validate, extract text from, and register a study material without storing raw bytes."""
    unattached_count = db.exec(
        select(func.count(Material.id)).where(
            Material.device_id == device.id,
            Material.session_id.is_(None),
        )
    ).one()
    if unattached_count >= settings.MAX_FILES_PER_SESSION:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "detail": f"At most {settings.MAX_FILES_PER_SESSION} files can be attached per session",
                "code": "too_many_files",
            },
        )

    max_bytes = settings.MAX_FILE_MB * 1024 * 1024
    # Read 1 byte past the limit so oversized uploads are rejected without buffering gigabytes.
    data = await file.read(max_bytes + 1)
    if len(data) > max_bytes:
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={
                "detail": f"File exceeds {settings.MAX_FILE_MB} MB limit",
                "code": "file_too_large",
            },
        )

    filename = sanitize_filename(file.filename)

    try:
        kind, mime, extracted_text = extract_material_text(data, filename)
    except MaterialValidationError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
        )
    except gemini_client.GeminiClientError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail, "code": exc.code},
        )
    except Exception as exc:
        logger.warning("Material extraction failed: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Could not extract text from this file",
                "code": "extraction_failed",
            },
        )

    material = Material(
        device_id=device.id,
        session_id=None,
        filename=filename,
        kind=kind,
        mime=mime,
        extracted_text=extracted_text,
        char_count=len(extracted_text),
        status="ready",
        used=False,
    )
    db.add(material)
    db.commit()
    db.refresh(material)

    return MaterialUploadOut(
        id=material.id,
        filename=material.filename,
        kind=material.kind,
        status=material.status,
        char_count=material.char_count,
        error_code=None,
    )


@router.delete("/{material_id}")
def delete_material(
    material_id: UUID,
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> dict[str, bool]:
    """Delete an uploaded material owned by the current device."""
    material = db.exec(
        select(Material).where(Material.id == material_id, Material.device_id == device.id)
    ).first()
    if material is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Material not found",
        )

    db.delete(material)
    db.commit()
    return {"deleted": True}
