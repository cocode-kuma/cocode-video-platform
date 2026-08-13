import tempfile
import unittest
import uuid
import copy
from pathlib import Path
from unittest.mock import patch
from urllib.parse import quote

from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from app.api.routes.auth import current_user
from app.core.database import Base, SessionLocal
from app.main import app
from app.models import AgentEvent, AgentRun, AgentToolCall, Project, ProjectVersion, User  # noqa: F401
from app.services import agent_service, project_service, user_service
from app.ai.v1_migration import migrate_v1_to_v2


class AgentApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.engine = create_engine(f"sqlite:///{Path(cls.tmp.name) / 'api.db'}", connect_args={"check_same_thread": False})
        SessionLocal.configure(bind=cls.engine)
        Base.metadata.create_all(cls.engine)

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        cls.engine.dispose()
        cls.tmp.cleanup()

    def setUp(self):
        with self.engine.begin() as connection:
            for table in reversed(Base.metadata.sorted_tables):
                connection.execute(table.delete())
        self.user = user_service.create(nickname="Agent 测试用户")
        app.dependency_overrides[current_user] = lambda: self.user

    def test_create_run_is_idempotent_and_listed(self):
        payload = {"message": "做一个产品介绍视频", "client_request_id": "browser-request-1", "aspect": "16:9", "theme": "科技"}
        with patch("app.api.routes.agent.agent_loop.start", return_value=True), TestClient(app) as client:
            first = client.post("/api/agent/runs", json=payload)
            second = client.post("/api/agent/runs", json=payload)
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json()["id"], second.json()["id"])
            project_id = first.json()["project_id"]
            agent_service.append_event(first.json()["id"], "text_delta", {"content": "历史正文"})
            listed = client.get(f"/api/agent/projects/{project_id}/runs")
            self.assertEqual(len(listed.json()), 1)
            self.assertEqual(listed.json()[0]["text_events"][0]["payload"]["content"], "历史正文")

    def test_waiting_tool_response_resumes_same_run(self):
        project = project_service.create(topic="测试", user_id=self.user.id)
        run = agent_service.create_run(
            user_id=self.user.id, project_id=project.id, message="做视频",
            client_request_id=str(uuid.uuid4()), context={"messages": []},
        )
        call_id = f"{run.id}:call_wait"
        agent_service.create_tool_call(run.id, call_id, 1, "askUser", {"question": "面向谁？"})
        agent_service.update_tool_call(call_id, status="waiting", result={"question": "面向谁？"})
        agent_service.update_run(run.id, status="waiting", context={
            "messages": [{"role": "assistant", "content": None, "tool_calls": [{"id": call_id, "type": "function", "function": {"name": "askUser", "arguments": "{}"}}]}],
        })
        with patch("app.ai.agent_loop.start", return_value=True), TestClient(app) as client:
            response = client.post(
                f"/api/agent/runs/{run.id}/tool-calls/{quote(call_id, safe='')}/response",
                json={"action": "submit", "value": "面向自媒体创作者"},
            )
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["status"], "queued")
            updated = agent_service.get_tool_call(call_id)
            self.assertEqual(updated.status, "succeeded")

    def test_outline_confirmation_persists_outline_and_resumes(self):
        project = project_service.create(topic="Agent outline", user_id=self.user.id)
        run = agent_service.create_run(
            user_id=self.user.id, project_id=project.id, message="Create a video",
            client_request_id=str(uuid.uuid4()), context={"messages": []},
        )
        call_id = f"{run.id}:outline"
        outline = {
            "title": "Agent outline",
            "topic": "Agent outline",
            "sections": [
                {"id": "s1", "title": "Intro", "purpose": "Open", "keyPoints": ["One"]},
                {"id": "s2", "title": "Body", "purpose": "Explain", "keyPoints": ["Two"]},
                {"id": "s3", "title": "Close", "purpose": "Act", "keyPoints": ["Three"]},
            ],
        }
        agent_service.create_tool_call(run.id, call_id, 1, "generateOutline", {"topic": "Agent outline"})
        agent_service.update_tool_call(call_id, status="waiting", result=outline)
        agent_service.update_run(run.id, status="waiting", context={"messages": []})

        with patch("app.ai.agent_loop.start", return_value=True), TestClient(app) as client:
            response = client.post(
                f"/api/agent/runs/{run.id}/tool-calls/{quote(call_id, safe='')}/response",
                json={"action": "confirm", "value": outline},
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["status"], "queued")
        self.assertEqual(response.json()["context"]["outline"], outline)
        self.assertEqual(agent_service.get_tool_call(call_id).status, "succeeded")

    def test_story_confirmation_persists_v2_story(self):
        project = project_service.create(topic="V2 story", user_id=self.user.id)
        run = agent_service.create_run(user_id=self.user.id, project_id=project.id, message="做导演视频", client_request_id=str(uuid.uuid4()), context={"messages": []})
        call_id = f"{run.id}:story"; story={"title":"V2","coreThesis":"镜头引导视线","hook":"不是翻页","arc":[{"id":"b1","kind":"hook"}]}
        agent_service.create_tool_call(run.id, call_id, 1, "generateStoryPlan", {"topic":"V2 story"})
        agent_service.update_tool_call(call_id, status="waiting", result=story);agent_service.update_run(run.id,status="waiting",context={"messages":[]})
        with patch("app.ai.agent_loop.start",return_value=True),TestClient(app) as client:
            response=client.post(f"/api/agent/runs/{run.id}/tool-calls/{quote(call_id,safe='')}/response",json={"action":"confirm","value":story})
        self.assertEqual(response.status_code,200);self.assertEqual(response.json()["context"]["story"],story)

    def test_sse_replays_only_events_after_cursor(self):
        project = project_service.create(topic="测试", user_id=self.user.id)
        run = agent_service.create_run(
            user_id=self.user.id, project_id=project.id, message="测试",
            client_request_id=str(uuid.uuid4()), context={},
        )
        agent_service.append_event(run.id, "run_started", {})
        agent_service.append_event(run.id, "text_delta", {"content": "完成"})
        agent_service.update_run(run.id, status="succeeded")
        with patch("app.api.routes.agent.agent_loop.start", return_value=True), TestClient(app) as client:
            response = client.get(f"/api/agent/runs/{run.id}/events?after_seq=1")
            self.assertEqual(response.status_code, 200)
            self.assertNotIn('"seq": 1', response.text)
            self.assertIn('"seq": 2', response.text)
            self.assertIn('"content": "完成"', response.text)


    def test_edit_and_compile_is_one_revisioned_transaction(self):
        document = migrate_v1_to_v2({
            "version": 1,
            "meta": {"title": "Camera", "topic": "AI", "aspect": "16:9", "fps": 30},
            "pages": [{"id": "p1", "index": 1, "durationSec": 4, "elements": [
                {"id": "focus", "type": "BigTitle", "props": {"text": "Focus"}},
            ], "narration": "Focus", "subtitle": "Focus"}],
        })
        project = project_service.create(topic="AI", user_id=self.user.id)
        project = project_service.save_document(project.id, document)
        scene_id = document["scenes"][0]["id"]
        changed = copy.deepcopy(document)
        changed["scenes"][0]["title"] = "AI rewritten"
        compiled = {"compilationHash": "hash-2", "changedScenes": ["p1"]}
        semantic = {"passed": True, "issues": [], "summary": {"errors": 0, "warnings": 0}}
        with (
            patch("app.api.routes.export.doc_edit.stream", return_value=iter(["{}"])),
            patch("app.api.routes.export.doc_edit.apply", return_value=changed),
            patch("app.api.routes.export.doc_edit.affected_scene_ids", return_value={scene_id}),
            patch("app.api.routes.export.compile_project", return_value=compiled) as compiler,
            patch("app.api.routes.export.hyperframes_tasks.quality_analysis", return_value=semantic),
            TestClient(app) as client,
        ):
            response = client.post(f"/api/hyperframes/{project.id}/edit-and-compile", json={
                "instruction": "rewrite copy", "scene_id": scene_id,
                "expected_revision": project.revision,
            })
        self.assertEqual(response.status_code, 200, response.text)
        payload = response.json()
        self.assertEqual(payload["revision"], project.revision + 1)
        self.assertEqual(payload["affectedSceneIds"], [scene_id])
        self.assertIn("hash=hash-2", payload["preview"]["url"])
        compiler.assert_called_once()
        self.assertEqual(compiler.call_args.kwargs["affected_scene_ids"], {scene_id})

    def test_edit_and_compile_rejects_stale_revision_before_ai_call(self):
        document = migrate_v1_to_v2({
            "version": 1, "meta": {"title": "V2", "topic": "AI", "aspect": "16:9", "fps": 30},
            "pages": [{"id": "p1", "index": 1, "durationSec": 3,
                       "elements": [{"id": "f", "type": "BigTitle", "props": {"text": "F"}}]}],
        })
        project = project_service.create(topic="AI", user_id=self.user.id)
        project_service.save_document(project.id, document)
        with patch("app.api.routes.export.doc_edit.stream") as ai, TestClient(app) as client:
            response = client.post(f"/api/hyperframes/{project.id}/edit-and-compile", json={
                "instruction": "change", "scene_id": "p1", "expected_revision": 0,
            })
        self.assertEqual(response.status_code, 409)
        ai.assert_not_called()


if __name__ == "__main__":
    unittest.main()
