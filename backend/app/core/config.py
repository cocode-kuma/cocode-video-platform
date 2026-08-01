from pathlib import Path

# 项目根目录（backend/）
BASE_DIR = Path(__file__).resolve().parent.parent

APP_NAME = "酷码视频工作室"
APP_VERSION = "0.1.0"

# 数据库：开发期使用 SQLite，V1.0 迁移到 PostgreSQL
# 迁移时仅需将 DATABASE_URL 改为 postgresql+psycopg://user:pass@host/db
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)
DATABASE_URL = f"sqlite:///{DATA_DIR / 'cocode.db'}"

# CORS：开发期允许 Vite dev server 跨域（也可通过 Vite proxy 避免跨域）
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
