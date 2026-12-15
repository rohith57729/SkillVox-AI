from collections import defaultdict, deque
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes.advanced import router as advanced_router
from app.api.routes.analysis import router as analysis_router
from app.api.routes.interview import router as interview_router
from app.api.routes.lab import router as lab_router
from app.api.routes.live_recording import router as live_recording_router
from app.api.routes.platform import router as platform_router
from app.api.routes.speech import router as speech_router
from app.api.routes.system import router as system_router
from app.api.routes.user import router as user_router
from app.core.config import settings

_is_production = settings.app_env.strip().lower() == "production"

app = FastAPI(
    title="AI Communication Skill Improvement API",
    version="0.1.0",
    description="Speech-to-text, grammar, pronunciation, and mock interview analysis service.",
    docs_url=None if _is_production else "/docs",
    redoc_url=None if _is_production else "/redoc",
    openapi_url=None if _is_production else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

_WRITE_RATE_WINDOW_SEC = 60.0
_WRITE_RATE_MAX_REQUESTS = 120
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    """Apply per-client write rate limiting and baseline HTTP security response headers."""
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path.startswith("/api/v1/"):
        client_host = request.client.host if request.client else "unknown"
        bucket_key = f"{client_host}:{request.url.path}"
        now = time.monotonic()
        dq = _rate_buckets[bucket_key]
        while dq and now - dq[0] > _WRITE_RATE_WINDOW_SEC:
            dq.popleft()
        if len(dq) >= _WRITE_RATE_MAX_REQUESTS:
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please retry shortly."},
            )
        dq.append(now)

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Cache-Control", "no-store")
    return response

app.include_router(system_router)
app.include_router(speech_router)
app.include_router(analysis_router)
app.include_router(interview_router)
app.include_router(user_router)
app.include_router(advanced_router)
app.include_router(platform_router)
app.include_router(lab_router)
app.include_router(live_recording_router)
