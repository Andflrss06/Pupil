from uuid import UUID

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlmodel import Session, select

from app.db import get_session
from app.models import Device, utc_now


def get_device(
    x_device_id: str | None = Header(default=None, alias="X-Device-Id"),
    session: Session = Depends(get_session),
) -> Device:
    """Validate the X-Device-Id UUID header and upsert the Device row."""
    if not x_device_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing X-Device-Id header",
        )

    try:
        device_uuid = UUID(x_device_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid X-Device-Id header: must be a valid UUID",
        ) from exc

    # Atomic upsert so concurrent first-time requests from the same device never collide.
    stmt = (
        pg_insert(Device)
        .values(id=device_uuid, preferred_language="en", created_at=utc_now())
        .on_conflict_do_nothing(index_elements=["id"])
    )
    session.exec(stmt)
    session.commit()

    device = session.exec(select(Device).where(Device.id == device_uuid)).one()
    return device
