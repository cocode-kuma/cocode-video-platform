from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import article, auth, export, generate, health, payment, projects, tts
from app.core.config import APP_NAME, APP_VERSION, CORS_ORIGINS, MEDIA_DIR
from app.core.database import Base, engine, ensure_columns
from app.models import Project, ProjectVersion, User  # noqa: F401  确保模型注册

app = FastAPI(title=APP_NAME, version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 媒体静态服务（TTS 音频 / 导出 MP4）
app.mount("/api/media", StaticFiles(directory=str(MEDIA_DIR)), name="media")

# 注册路由
app.include_router(health.router, prefix="/api", tags=["health"])
app.include_router(projects.router, prefix="/api", tags=["projects"])
app.include_router(generate.router, prefix="/api/generate", tags=["generate"])
app.include_router(tts.router, prefix="/api", tags=["tts"])
app.include_router(export.router, prefix="/api", tags=["export"])
app.include_router(article.router, prefix="/api", tags=["article"])
app.include_router(auth.router, prefix="/api", tags=["auth"])
app.include_router(payment.router, prefix="/api", tags=["payment"])


@app.on_event("startup")
def init_db():
    Base.metadata.create_all(bind=engine)
    # 旧库补列（create_all 不会给已存在的表加列）
    ensure_columns(
        "projects",
        {
            "status": "VARCHAR(32) DEFAULT 'idle'",
            "messages": "TEXT DEFAULT ''",
            "document": "TEXT DEFAULT ''",
            "user_id": "VARCHAR(64) DEFAULT ''",
            "plan": "VARCHAR(16) DEFAULT 'free'",
            "quota_used": "INTEGER DEFAULT 0",
        },
    )
