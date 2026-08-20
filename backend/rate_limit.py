import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, status

from auth import get_current_user
from models import User

# In-process sliding-window rate limit. Good enough for a single-instance app; won't
# survive a restart and doesn't share state across multiple workers/instances — that's
# a known, deliberate scope limit (documented as a "next step at scale" item), not an
# oversight. Purpose here is protecting the real, finite Gemini API quota from an
# accidental frontend retry loop or a single user hammering the endpoint, not
# defending against a distributed abuse scenario.
_MAX_CALLS = 20
_WINDOW_SECONDS = 60

_call_log: dict[int, deque[float]] = defaultdict(deque)


def rate_limited_user(current_user: User = Depends(get_current_user)) -> User:
    now = time.monotonic()
    log = _call_log[current_user.id]

    while log and now - log[0] > _WINDOW_SECONDS:
        log.popleft()

    if len(log) >= _MAX_CALLS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded: max {_MAX_CALLS} AI requests per {_WINDOW_SECONDS} seconds. Try again shortly.",
        )

    log.append(now)
    return current_user
