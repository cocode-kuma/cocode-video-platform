import os
from pathlib import Path

from dotenv import load_dotenv

# 项目根目录（backend/）：config.py 在 backend/app/core/，需上溯三层
BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

APP_NAME = "酷码视频工作室"
APP_VERSION = "0.1.0"

# 数据库：开发期使用 SQLite，V1.0 迁移到 PostgreSQL
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
DATABASE_URL = f"sqlite:///{DATA_DIR / 'cocode.db'}"

# 媒体目录：存放 TTS 音频与导出的 MP4
MEDIA_DIR = BASE_DIR / "media"
MEDIA_DIR.mkdir(exist_ok=True)

# CORS：开发期允许 Vite dev server 跨域
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# ===== LLM =====
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "http://154.94.237.114:3001/v1")
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "mimo-v2.5")
LLM_MODEL_PRO = os.getenv("LLM_MODEL_PRO", "mimo-v2.5-pro")
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "180"))

# ===== TTS =====
TTS_BASE_URL = os.getenv("TTS_BASE_URL", "https://token-plan-cn.xiaomimimo.com/v1")
TTS_API_KEY = os.getenv("TTS_API_KEY", "")
TTS_MODEL = os.getenv("TTS_MODEL", "mimo-v2.5-tts")
TTS_TIMEOUT = float(os.getenv("TTS_TIMEOUT", "120"))

# ===== 导出 =====
EXPORT_FPS = int(os.getenv("EXPORT_FPS", "30"))
EXPORT_WIDTH = int(os.getenv("EXPORT_WIDTH", "1280"))
EXPORT_HEIGHT = int(os.getenv("EXPORT_HEIGHT", "720"))

# TTS 可用声音（实测，勿改）
TTS_VOICES = [
    {"id": "mimo_default", "name": "默认", "desc": "标准中性"},
    {"id": "冰糖", "name": "冰糖", "desc": "清亮女声"},
    {"id": "茉莉", "name": "茉莉", "desc": "温柔女声"},
    {"id": "苏打", "name": "苏打", "desc": "清爽男声"},
    {"id": "白桦", "name": "白桦", "desc": "沉稳男声"},
    {"id": "Mia", "name": "Mia", "desc": "英文女声"},
    {"id": "Chloe", "name": "Chloe", "desc": "英文女声"},
    {"id": "Milo", "name": "Milo", "desc": "英文男声"},
    {"id": "Dean", "name": "Dean", "desc": "英文男声"},
]
