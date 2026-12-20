from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

WINDOW_SECONDS = 3600
_hits: dict[str, deque[float]] = defaultdict(deque)
_lock = Lock()


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_rate_limit(
    request: Request,
    *,
    using_byok: bool,
    provider: str,
    deploy_mode: str,
) -> None:
    if using_byok or provider == "ollama":
        return

    client_ip = get_client_ip(request)
    if deploy_mode == "local" and client_ip in {"127.0.0.1", "::1", "localhost"}:
        return

    try:
        max_requests = max(1, int(os.getenv("RATE_LIMIT_PER_HOUR", "20")))
    except ValueError:
        max_requests = 20

    now = time.monotonic()
    with _lock:
        bucket = _hits[client_ip]
        while bucket and now - bucket[0] > WINDOW_SECONDS:
            bucket.popleft()

        if len(bucket) >= max_requests:
            retry_mins = max(1, int((WINDOW_SECONDS - (now - bucket[0])) // 60) + 1)
            raise HTTPException(
                status_code=429,
                detail=(
                    f"Free server limit ({max_requests} reviews/hour) poori ho gayi hai. "
                    f"~{retry_mins} minute baad try karein, ya Settings mein apni free Groq/Gemini API key daalein."
                ),
            )

        bucket.append(now)