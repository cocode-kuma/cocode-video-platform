"""Project 服务：V2 文档持久化、版本与 V1 显式迁移兼容。"""

import copy
import json
import uuid
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.project import Project, ProjectVersion


# ---------- 基础 CRUD ----------
def create(
    title: str = "未命名视频",
    topic: str = "",
    theme: str = "商务",
    user_id: str = "",
) -> Project:
    db = SessionLocal()
    try:
        proj = Project(
            id=str(uuid.uuid4()),
            title=title or "未命名视频",
            topic=topic,
            theme=theme,
            user_id=user_id,
            subtitle_style=json.dumps(
                {
                    "enabled": True,
                    "font": "sans-serif",
                    "color": "#FFFFFF",
                    "size": 28,
                    "position": "bottom",
                    "background": "rgba(0,0,0,0.45)",
                },
                ensure_ascii=False,
            ),
        )
        db.add(proj)
        db.commit()
        db.refresh(proj)
        return proj
    finally:
        db.close()


def get(project_id: str, db: Session | None = None) -> Project | None:
    if db:
        return db.get(Project, project_id)
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        db.expunge_all()
        return proj
    finally:
        db.close()


def list_all(db: Session | None = None) -> list[Project]:
    if db:
        return (
            db.query(Project).order_by(Project.updated_at.desc()).limit(200).all()
        )
    db = SessionLocal()
    try:
        items = (
            db.query(Project).order_by(Project.updated_at.desc()).limit(200).all()
        )
        db.expunge_all()
        return items
    finally:
        db.close()


def update(project_id: str, **fields) -> Project | None:
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            return None
        document_changed = "document" in fields and fields.get("document") is not None
        for k, v in fields.items():
            if v is None:
                continue
            if k == "script" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            if k == "document" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            if k == "subtitle_style" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            if k == "messages" and not isinstance(v, str):
                v = json.dumps(v, ensure_ascii=False)
            setattr(proj, k, v)
        if document_changed:
            proj.revision = int(proj.revision or 0) + 1
        proj.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(proj)
        return proj
    finally:
        db.close()


def delete(project_id: str) -> bool:
    from app.models.agent import AgentEvent, AgentRun, AgentToolCall

    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            return False
        run_ids = [item[0] for item in db.query(AgentRun.id).filter(AgentRun.project_id == project_id).all()]
        if run_ids:
            db.query(AgentEvent).filter(AgentEvent.run_id.in_(run_ids)).delete(synchronize_session=False)
            db.query(AgentToolCall).filter(AgentToolCall.run_id.in_(run_ids)).delete(synchronize_session=False)
            db.query(AgentRun).filter(AgentRun.id.in_(run_ids)).delete(synchronize_session=False)
        db.query(ProjectVersion).filter(ProjectVersion.project_id == project_id).delete(synchronize_session=False)
        db.delete(proj)
        db.commit()
        return True
    finally:
        db.close()


def duplicate(project_id: str, user_id: str = "") -> Project | None:
    """复制项目（文档/样式，不复制 TTS 音频文件）。"""
    src = get(project_id)
    if not src:
        return None
    db = SessionLocal()
    try:
        clone = Project(
            id=str(uuid.uuid4()),
            title=(src.title or "未命名视频") + " 副本",
            topic=src.topic,
            theme=src.theme,
            script=src.script,
            html=src.html,
            document=src.document,
            voice=src.voice,
            speed=src.speed,
            has_tts=False,
            subtitle_style=src.subtitle_style,
            status="idle",
            messages="[]",
            user_id=user_id or src.user_id,
            plan=src.plan,
            revision=src.revision,
        )
        db.add(clone)
        db.commit()
        db.refresh(clone)
        return clone
    finally:
        db.close()


# ---------- 序列化 ----------
def to_dict(proj: Project) -> dict:
    def loads(s, default):
        if not s:
            return default
        try:
            return json.loads(s)
        except (json.JSONDecodeError, TypeError):
            return default

    document = loads(proj.document, {}) if proj.document else None
    migration = None
    if isinstance(document, dict) and document and document.get("version") != 2:
        from app.ai.director_schema import validate_director_document
        document = validate_director_document(document)
        migration = document.get("migration") or {"sourceVersion": 1, "strategy": "page-to-continuous-scene", "warnings": []}
    return {
        "id": proj.id,
        "title": proj.title,
        "topic": proj.topic,
        "theme": proj.theme,
        "script": loads(proj.script, {}),
        "html": proj.html or "",
        "document": document,
        "schema_version": 2 if document else None,
        "migration": migration,
        "voice": proj.voice,
        "speed": proj.speed,
        "has_tts": proj.has_tts,
        "subtitle_style": loads(proj.subtitle_style, {}),
        "status": proj.status or "idle",
        "messages": loads(proj.messages, []),
        "user_id": proj.user_id or "",
        "plan": proj.plan or "free",
        "quota_used": proj.quota_used or 0,
        "revision": proj.revision or 0,
        "created_at": proj.created_at,
        "updated_at": proj.updated_at,
    }


def save_script(project_id: str, script: dict) -> Project | None:
    title = script.get("title") or "未命名视频"
    return update(project_id, script=script, title=title)


def save_html(project_id: str, html: str) -> Project | None:
    return update(project_id, html=html)


def save_document(project_id: str, document: dict) -> Project | None:
    from app.ai.director_schema import validate_director_document
    document = validate_director_document(document)
    title = (document.get("meta") or {}).get("title") or "未命名视频"
    return update(project_id, document=document, title=title)


def save_agent_document(
    project_id: str,
    document: dict,
    *,
    expected_revision: int | None = None,
    label: str = "Agent 修改",
) -> Project:
    """校验 revision 后原子保存文档并创建版本快照。"""
    from app.ai.director_schema import validate_director_document

    checked = validate_director_document(copy.deepcopy(document))
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            raise ValueError("项目不存在")
        current = int(proj.revision or 0)
        if expected_revision is not None and current != expected_revision:
            raise ValueError(f"项目已更新（当前 revision={current}），请刷新后重试")
        proj.document = json.dumps(checked, ensure_ascii=False)
        proj.title = (checked.get("meta") or {}).get("title") or proj.title
        proj.revision = current + 1
        proj.updated_at = datetime.utcnow()
        version = ProjectVersion(
            id=str(uuid.uuid4()),
            project_id=project_id,
            document=proj.document,
            messages=proj.messages or "[]",
            label=label[:100],
        )
        db.add(version)
        db.commit()
        db.refresh(proj)
        db.expunge(proj)
        return proj
    finally:
        db.close()


def is_owned_by(project: Project | None, user_id: str) -> bool:
    """兼容旧的无 owner 项目；新项目必须属于当前用户。"""
    return bool(project and (not project.user_id or project.user_id == user_id))


def set_status(project_id: str, status: str) -> Project | None:
    return update(project_id, status=status)


# ---------- V1 迁移兼容：仅处理尚未迁移的 document.pages ----------
def apply_page_action(
    project_id: str, action: str, index: int, target: int | None = None
) -> Project | None:
    """对 document.pages 执行删页/调序/复制（不走 AI，毫秒级）。"""
    proj = get(project_id)
    if not proj or not proj.document:
        return None
    data = to_dict(proj)
    document = data.get("document") or {}
    pages = document.get("pages") or []
    if not pages or index < 1 or index > len(pages):
        return None
    i = index - 1

    pages = copy.deepcopy(pages)

    if action == "delete":
        del pages[i]
    elif action == "move":
        t = max(0, min((target or 1) - 1, len(pages) - 1))
        page = pages.pop(i)
        pages.insert(t, page)
    elif action == "duplicate":
        clone = copy.deepcopy(pages[i])
        clone["id"] = f"p{uuid.uuid4().hex[:6]}"
        pages.insert(i + 1, clone)
    else:
        return None

    for n, p in enumerate(pages, 1):
        p["index"] = n
    document["pages"] = pages
    return update(project_id, document=document)


def list_by_user(user_id: str) -> list[Project]:
    """某用户的视频列表（P11 用户系统用）。"""
    db = SessionLocal()
    try:
        q = db.query(Project)
        if user_id:
            q = q.filter(Project.user_id == user_id)
        else:
            q = q.filter((Project.user_id == "") | (Project.user_id is None))
        items = q.order_by(Project.updated_at.desc()).limit(200).all()
        db.expunge_all()
        return items
    finally:
        db.close()


# ---------- 版本历史 + 撤销 ----------
def save_version(project_id: str, document: dict, messages=None, label: str = "") -> dict | None:
    """保存一份版本快照（生成/修改后调用）。messages 不传则用项目当前聊天记录。"""
    db = SessionLocal()
    try:
        proj = db.get(Project, project_id)
        if not proj:
            return None
        if messages is None:
            messages = proj.messages or "[]"
        v = ProjectVersion(
            id=str(uuid.uuid4()),
            project_id=project_id,
            document=json.dumps(document, ensure_ascii=False) if not isinstance(document, str) else document,
            messages=json.dumps(messages, ensure_ascii=False) if not isinstance(messages, str) else (messages or "[]"),
            label=label or "版本",
        )
        db.add(v)
        db.commit()
        db.refresh(v)
        return {"id": v.id, "label": v.label, "created_at": v.created_at}
    finally:
        db.close()


def list_versions(project_id: str) -> list[dict]:
    """版本列表（最新在前，不含 document 全文）。"""
    db = SessionLocal()
    try:
        items = (
            db.query(ProjectVersion)
            .filter(ProjectVersion.project_id == project_id)
            .order_by(ProjectVersion.created_at.desc())
            .limit(100)
            .all()
        )
        db.expunge_all()
        return [{"id": v.id, "label": v.label, "created_at": v.created_at} for v in items]
    finally:
        db.close()


def get_version(version_id: str) -> ProjectVersion | None:
    db = SessionLocal()
    try:
        v = db.get(ProjectVersion, version_id)
        db.expunge_all()
        return v
    finally:
        db.close()


def restore_version(project_id: str, version_id: str) -> Project | None:
    """回溯到指定版本：把该版本的 document+messages 写回项目。"""
    v = get_version(version_id)
    if not v or v.project_id != project_id:
        return None
    return update(project_id, document=v.document, messages=v.messages)


def undo(project_id: str) -> Project | None:
    """撤销：回退到倒数第二个版本（最新版本即当前状态）。"""
    versions = list_versions(project_id)
    if len(versions) < 2:
        return None
    return restore_version(project_id, versions[1]["id"])
