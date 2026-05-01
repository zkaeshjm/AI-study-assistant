from __future__ import annotations

import json
import logging
from threading import RLock
from typing import Any

from cachetools import TTLCache
from redis import Redis

from app.core.config import Settings

logger = logging.getLogger(__name__)


class CacheService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._redis: Redis[str] | None = None
        self._local = TTLCache(maxsize=2048, ttl=settings.request_cache_ttl_seconds)
        self._lock = RLock()

        if settings.redis_url:
            try:
                self._redis = Redis.from_url(settings.redis_url, decode_responses=True)
                self._redis.ping()
            except Exception as exc:  # pragma: no cover - startup resilience
                logger.warning("Redis unavailable, using in-memory cache: %s", exc)
                self._redis = None

    def get(self, key: str) -> Any | None:
        if self._redis is not None:
            raw = self._redis.get(key)
            return json.loads(raw) if raw else None
        with self._lock:
            return self._local.get(key)

    def set(self, key: str, value: Any, ttl: int | None = None) -> None:
        if self._redis is not None:
            self._redis.setex(key, ttl or self.settings.request_cache_ttl_seconds, json.dumps(value, default=str))
            return
        with self._lock:
            self._local[key] = value

    def delete(self, key: str) -> None:
        if self._redis is not None:
            self._redis.delete(key)
            return
        with self._lock:
            self._local.pop(key, None)
