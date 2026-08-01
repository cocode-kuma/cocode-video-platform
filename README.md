# 酷码视频工作室

一个让"想法"直接变成"视频"的 AI 创作平台——你只需要说话，AI 帮你生成一个完整的 HTML 视频文件，可以继续对话修改，也可以直接导出 MP4 发布。

## 项目结构

```
cocode-ai-vidio-platform/
├── frontend/          # 前端：Vite + React + TypeScript
├── backend/           # 后端：Python FastAPI
│   └── data/          # SQLite 数据文件（运行时生成）
└── docs/              # 产品文档（需求文档、开发计划书）
```

## 技术栈

| 层 | 技术 | 说明 |
| --- | --- | --- |
| 前端 | Vite + React + TypeScript | 对话创作界面、HTML 视频实时预览 |
| 后端 | Python FastAPI | 项目、会话、导出等 API |
| 数据库 | SQLite | 开发期存储，V1.0 换 PostgreSQL |
| AI | 待接入 | MiMo-V2.5 基础版（计划） |
| 部署 | 单机裸跑 | 单体部署 |

## 快速开始

### 前端

```bash
cd frontend
npm install
npm run dev
```

### 后端

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## API 文档

后端启动后访问 `http://localhost:8000/docs` 查看 Swagger 文档。

## 产品文档

- [产品需求文档](docs/产品需求文档.md)
- [完整产品开发计划书](docs/开发计划书.md)
