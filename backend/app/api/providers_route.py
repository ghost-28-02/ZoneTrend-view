from fastapi import APIRouter

from ..config import get_settings
from ..providers import list_providers

router = APIRouter(prefix="/api/providers", tags=["providers"])


@router.get("")
def providers():
    settings = get_settings()
    return {
        "available": list_providers(),
        "configured": settings.provider or None,
        "api_mode": bool(settings.provider),
    }
