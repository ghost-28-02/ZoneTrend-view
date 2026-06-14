from __future__ import annotations

from ..config import get_settings
from .alpha_vantage import AlphaVantageProvider
from .base import OHLCVProvider, ProviderError
from .custom import CustomProvider
from .polygon import PolygonProvider
from .twelve_data import TwelveDataProvider
from .yahoo import YahooProvider

_PROVIDERS: dict[str, type[OHLCVProvider]] = {
    "polygon": PolygonProvider,
    "alphavantage": AlphaVantageProvider,
    "twelvedata": TwelveDataProvider,
    "yahoo": YahooProvider,
    "custom": CustomProvider,
}


def list_providers() -> list[str]:
    return sorted(_PROVIDERS)


def get_provider(name: str | None = None) -> OHLCVProvider:
    settings = get_settings()
    name = (name or settings.provider).lower().strip()
    if not name:
        raise ProviderError("No provider configured. Set PROVIDER in the backend .env (or use CSV mode).")
    cls = _PROVIDERS.get(name)
    if cls is None:
        raise ProviderError(f"Unknown provider '{name}'. Available: {', '.join(list_providers())}")
    return cls(api_key=settings.provider_api_key, base_url=settings.provider_base_url)
