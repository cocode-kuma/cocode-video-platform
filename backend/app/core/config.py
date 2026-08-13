import os
from pathlib import Path

from dotenv import load_dotenv

# 项目根目录（backend/）：config.py 在 backend/app/core/，需上溯三层
BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

APP_NAME = "酷码视频工作室"
APP_VERSION = "2.0.0"

# 数据库：开发期与 V1.0 均使用 SQLite（轻量、零配置，满足演示规模）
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

# TTS 可用声音（9 个真实 voice id + 6 个别名映射，共 15 个可选）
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
    # —— 别名（映射到真实 voice id，丰富可选风格）——
    {"id": "旁白", "name": "旁白", "desc": "沉稳叙事（白桦）"},
    {"id": "知性", "name": "知性", "desc": "温柔知性（茉莉）"},
    {"id": "播报", "name": "播报", "desc": "清爽播报（苏打）"},
    {"id": "少女", "name": "少女", "desc": "活泼清亮（冰糖）"},
    {"id": "少年", "name": "少年", "desc": "少年感（Milo）"},
    {"id": "邻家", "name": "邻家", "desc": "亲切自然（Chloe）"},
]

# 别名 -> 真实 voice id（TTS API 仅识别真实 id）
VOICE_ALIASES = {
    "旁白": "白桦",
    "知性": "茉莉",
    "播报": "苏打",
    "少女": "冰糖",
    "少年": "Milo",
    "邻家": "Chloe",
}
