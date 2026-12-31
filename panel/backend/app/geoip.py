from __future__ import annotations

import ipaddress
import json
import logging
import threading
import time
import urllib.error
import urllib.request
from typing import Callable

logger = logging.getLogger("bf3panel.geoip")

_CACHE_HIT_TTL_SEC = 86400.0  # 24 hours
_CACHE_MISS_TTL_SEC = 300.0   # 5 minutes
_HTTP_TIMEOUT_SEC = 3.0


def extract_ip(raw_ip: str) -> str:
    """Strip optional port suffix (e.g. '1.2.3.4:3659') and validate IP syntax."""
    text = (raw_ip or "").strip()
    if not text:
        return ""
    if text.startswith("[") and "]" in text:
        text = text[1 : text.index("]")]
    elif text.count(":") == 1:
        host, maybe_port = text.rsplit(":", 1)
        if maybe_port.isdigit():
            text = host
    try:
        addr = ipaddress.ip_address(text)
        if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
            return str(addr.ipv4_mapped)
        return str(addr)
    except ValueError:
        return ""


def is_private_or_local_ip(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return bool(
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_reserved
        or addr.is_multicast
        or addr.is_unspecified
    )


def _http_fetch_country(ip_str: str | None = None, timeout: float = _HTTP_TIMEOUT_SEC) -> str:
    """Resolve ISO 3166-1 alpha-2 country code via ip-api.com (no API key required)."""
    url = (
        f"http://ip-api.com/json/{ip_str}?fields=status,countryCode"
        if ip_str
        else "http://ip-api.com/json/?fields=status,countryCode"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "bf3-vu-battlepanel/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            payload = json.loads(resp.read().decode("utf-8", errors="replace"))
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        logger.warning("GeoIP lookup failed for %s: %s", ip_str or "self", exc)
        return ""

    if not isinstance(payload, dict) or payload.get("status") != "success":
        return ""
    code = str(payload.get("countryCode") or "").strip().upper()
    return code if len(code) == 2 and code.isalpha() else ""


class GeoIpResolver:
    """Non-blocking IP -> ISO country code resolver with in-memory TTL cache."""

    def __init__(
        self,
        *,
        fetcher: Callable[[str | None], str] | None = None,
        enabled: bool = True,
    ) -> None:
        self._fetcher = fetcher or _http_fetch_country
        self._enabled = enabled
        self._lock = threading.Lock()
        self._cache: dict[str, tuple[str, float]] = {}
        self._inflight: set[str] = set()
        self._server_country: tuple[str, float] | None = None

    def get_cached(self, raw_ip: str) -> str | None:
        """Return cached country code if fresh, or None if not yet cached."""
        ip_str = extract_ip(raw_ip)
        if not ip_str:
            return ""
        now = time.monotonic()
        with self._lock:
            if is_private_or_local_ip(ip_str):
                if self._server_country and self._server_country[1] > now:
                    return self._server_country[0]
                return None
            entry = self._cache.get(ip_str)
            if entry and entry[1] > now:
                return entry[0]
        return None

    def resolve_sync(self, raw_ip: str) -> str:
        """Synchronously resolve and cache country code for an IP (or server country for LAN IPs)."""
        if not self._enabled:
            return ""
        ip_str = extract_ip(raw_ip)
        if not ip_str:
            return ""
        cached = self.get_cached(ip_str)
        if cached is not None:
            return cached

        is_local = is_private_or_local_ip(ip_str)
        code = self._fetcher(None if is_local else ip_str)
        ttl = _CACHE_HIT_TTL_SEC if code else _CACHE_MISS_TTL_SEC
        expires = time.monotonic() + ttl
        with self._lock:
            if is_local:
                self._server_country = (code, expires)
            else:
                self._cache[ip_str] = (code, expires)
        return code

    def lookup_async(
        self,
        player_name: str,
        raw_ip: str,
        on_resolved: Callable[[str, str], None] | None = None,
    ) -> str:
        """Return cached country immediately if available; otherwise resolve in background."""
        if not self._enabled:
            return ""
        ip_str = extract_ip(raw_ip)
        if not ip_str:
            return ""

        cached = self.get_cached(ip_str)
        if cached is not None:
            if cached and on_resolved:
                on_resolved(player_name, cached)
            return cached

        cache_key = "__self__" if is_private_or_local_ip(ip_str) else ip_str
        with self._lock:
            if cache_key in self._inflight:
                return ""
            self._inflight.add(cache_key)

        def _worker() -> None:
            try:
                code = self.resolve_sync(ip_str)
                if code and on_resolved:
                    on_resolved(player_name, code)
            except Exception as exc:  # pragma: no cover - defensive thread guard
                logger.debug("Async GeoIP worker error: %s", exc)
            finally:
                with self._lock:
                    self._inflight.discard(cache_key)

        threading.Thread(target=_worker, name=f"geoip-{cache_key}", daemon=True).start()
        return ""
