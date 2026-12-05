"""Request limits per minute: per client address for the public API, per account for the authenticated API.

A sliding window kept in memory. The counts belong to this process: with several workers, each one counts its
own requests, so the effective limit is the configured one multiplied by the number of workers.
Limits and the on/off switch are set by administrators (Settings > Rate limits).
"""

from __future__ import annotations

import threading
import time
from collections import deque

WINDOW = 60.0
# Keys kept at most (an IP address per visitor): beyond it, the idle keys are dropped
_MAX_KEYS = 200_000


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()
        self._calls = 0

    def check(self, key: str, limit: int, now: float | None = None) -> float | None:
        """Count one request for `key`. None when it is allowed, else the seconds to wait before retrying."""
        now = time.monotonic() if now is None else now
        with self._lock:
            self._calls += 1
            if self._calls % 1000 == 0 or len(self._hits) > _MAX_KEYS:
                self._sweep(now)
            window = self._hits.setdefault(key, deque())
            while window and window[0] <= now - WINDOW:
                window.popleft()
            if len(window) >= limit:
                return max(window[0] + WINDOW - now, 0.0)
            window.append(now)
            return None

    def _sweep(self, now: float) -> None:
        for key in [k for k, w in self._hits.items() if not w or w[-1] <= now - WINDOW]:
            del self._hits[key]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
