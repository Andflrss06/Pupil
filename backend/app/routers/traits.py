from fastapi import APIRouter, Depends, Query

from app.deps import get_device
from app.models import Device
from app.schemas import TraitsResponse
from app.traits import build_traits_response

router = APIRouter(prefix="/api", tags=["traits"])


@router.get("/traits", response_model=TraitsResponse)
def get_traits(
    lang: str = Query(default="en", description="Language code: en, es, or hi"),
    _device: Device = Depends(get_device),
) -> TraitsResponse:
    """Return trait categories and options with translated labels (no prompt fragments)."""
    return build_traits_response(lang)
