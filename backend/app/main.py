from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

app = FastAPI(
    title="AI Communication Skill Improvement API",
    version="0.1.0",
    description="Speech-to-text, grammar, pronunciation, and mock interview analysis service.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(system_router)
app.include_router(speech_router)
app.include_router(analysis_router)
app.include_router(interview_router)
app.include_router(user_router)
app.include_router(advanced_router)
app.include_router(platform_router)
app.include_router(lab_router)
app.include_router(live_recording_router)
