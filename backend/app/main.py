from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import health
from app.core.config import APP_NAME, APP_VERSION, CORS_ORIGINS
from app.core.database import Base, engine

app = FastAPI(title=APP_NAME, version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(health.router, prefix="/api", tags=["health"])


@app.on_event("startup")
def init_db():
    # 建表（当前无模型，模型加入后自动建表；正式项目改用 Alembic 迁移）
    Base.metadata.create_all(bind=engine)
