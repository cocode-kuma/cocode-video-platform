import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from sqlalchemy import create_engine

from app.core.database import Base, SessionLocal
from app.models import AgentEvent, AgentRun, AgentToolCall, Project, ProjectVersion, User  # noqa: F401
from app.services import agent_service, project_service
from app.services.asset_service import validate_remote_url
from app.ai import agent_loop
from app.ai.client import llm_chat_tools


def document(title="测试视频"):
    return {
        "version": 1,
        "meta": {"title": title, "topic": "测试", "aspect": "16:9", "fps": 30, "width": 1280, "height": 720},
        "pages": [{
            "id": "p1", "index": 1, "durationSec": 5,
            "background": {"background": "#111"},
            "elements": [{
                "id": "p1-e1", "type": "BigTitle", "props": {"text": "标题"},
                "style": {"color": "#fff"}, "animation": {"enter": "fadeIn", "delayFrames": 0},
                "layout": {"x": 10, "y": 10, "w": 80, "h": 30},
            }],
            "narration": "测试旁白", "subtitle": "测试字幕",
        }],
    }


class AgentCoreTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.engine = create_engine(f"sqlite:///{Path(cls.tmp.name) / 'test.db'}", connect_args={"check_same_thread": False})
        SessionLocal.configure(bind=cls.engine)
        Base.metadata.create_all(cls.engine)

    @classmethod
    def tearDownClass(cls):
        SessionLocal.remove() if hasattr(SessionLocal, "remove") else None
        cls.engine.dispose()
        cls.tmp.cleanup()

    def setUp(self):
        with self.engine.begin() as connection:
            for table in reversed(Base.metadata.sorted_tables):
                connection.execute(table.delete())

    def test_run_idempotency_and_event_replay(self):
        request_id = "request-1234"
        first = agent_service.create_run(user_id="u1", project_id="p1", message="做视频", client_request_id=request_id, context={"messages": []})
        second = agent_service.create_run(user_id="u1", project_id="p1", message="重复请求", client_request_id=request_id, context={})
        self.assertEqual(first.id, second.id)
        one = agent_service.append_event(first.id, "run_started", {})
        two = agent_service.append_event(first.id, "text_delta", {"content": "开始"})
        self.assertEqual((one["seq"], two["seq"]), (1, 2))
        replay = agent_service.list_events(first.id, after_seq=1)
        self.assertEqual([event["seq"] for event in replay], [2])

    def test_document_revision_and_conflict(self):
        project = project_service.create(topic="测试", user_id="u1")
        saved = project_service.save_agent_document(project.id, document(), expected_revision=0, label="首次生成")
        self.assertEqual(saved.revision, 1)
        self.assertEqual(len(project_service.list_versions(project.id)), 1)
        with self.assertRaisesRegex(ValueError, "revision=1"):
            project_service.save_agent_document(project.id, document("冲突"), expected_revision=0)

    def test_tool_call_is_updated_once(self):
        run = agent_service.create_run(user_id="u1", project_id="p1", message="测试", client_request_id=str(uuid.uuid4()), context={})
        call = agent_service.create_tool_call(run.id, f"{run.id}:call1", 1, "askUser", {"question": "主题？"})
        waiting = agent_service.update_tool_call(call.id, status="waiting", result={"question": "主题？"})
        self.assertEqual(waiting.status, "waiting")
        done = agent_service.update_tool_call(call.id, status="succeeded", response={"answer": "AI"})
        self.assertEqual(agent_service.tool_dict(done)["response"]["answer"], "AI")

    def test_private_image_urls_are_rejected(self):
        for url in ("http://127.0.0.1/a.png", "http://10.0.0.2/a.png", "http://[::1]/a.png"):
            with self.subTest(url=url), self.assertRaisesRegex(ValueError, "本机或私网"):
                validate_remote_url(url)

    def test_agent_loop_persists_waiting_tool(self):
        project = project_service.create(topic="产品介绍", user_id="u1")
        run = agent_service.create_run(
            user_id="u1", project_id=project.id, message="做产品视频",
            client_request_id=str(uuid.uuid4()),
            context={"messages": [{"role": "user", "content": "做产品视频"}], "tool_steps": 0},
        )
        response = {"content": "我需要先确认受众。", "tool_calls": [{
            "id": "call1", "name": "askUser", "arguments": {"question": "视频面向谁？", "options": ["消费者", "企业"]},
        }]}
        with patch("app.ai.agent_loop.llm_chat_tools", return_value=response):
            agent_loop._run(run.id)
        stored = agent_service.get_run(run.id)
        self.assertEqual(stored.status, "waiting")
        calls = agent_service.list_tool_calls(run.id)
        self.assertEqual((calls[0]["name"], calls[0]["status"]), ("askUser", "waiting"))

    def test_agent_loop_publishes_incremental_text_events(self):
        project = project_service.create(topic="流式输出", user_id="u1")
        run = agent_service.create_run(
            user_id="u1", project_id=project.id, message="解释流式输出",
            client_request_id=str(uuid.uuid4()),
            context={"messages": [{"role": "user", "content": "解释流式输出"}], "tool_steps": 0},
        )

        def fake_chat(*_args, on_text_delta=None, **_kwargs):
            on_text_delta("这是第一段，正在实时到达。")
            on_text_delta("这是第二段，也会继续显示。")
            return {"content": "这是第一段，正在实时到达。这是第二段，也会继续显示。", "tool_calls": []}

        with patch("app.ai.agent_loop.llm_chat_tools", side_effect=fake_chat):
            agent_loop._run(run.id)

        text_events = [event for event in agent_service.list_events(run.id) if event["type"] == "text_delta"]
        self.assertGreaterEqual(len(text_events), 1)
        self.assertEqual("".join(event["payload"]["content"] for event in text_events), "这是第一段，正在实时到达。这是第二段，也会继续显示。")
        self.assertTrue(all(event["payload"].get("message_id") for event in text_events))
        self.assertEqual(agent_service.get_run(run.id).status, "succeeded")

    def test_tool_client_reassembles_streamed_text_and_arguments(self):
        chunks = [
            'data: {"choices":[{"delta":{"content":"你好"}}]}',
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"generateOutline","arguments":"{\\"topic\\":"}}]}}]}',
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"AI\\"}"}}]}}]}',
            'data: [DONE]',
        ]

        class FakeResponse:
            status_code = 200
            def __enter__(self): return self
            def __exit__(self, *_args): return None
            def iter_lines(self): return iter(chunks)

        class FakeClient:
            def __enter__(self): return self
            def __exit__(self, *_args): return None
            def stream(self, *_args, **_kwargs): return FakeResponse()

        deltas = []
        with patch("app.ai.client.httpx.Client", return_value=FakeClient()):
            result = llm_chat_tools([], [], on_text_delta=deltas.append)

        self.assertEqual(deltas, ["你好"])
        self.assertEqual(result["content"], "你好")
        self.assertEqual(result["tool_calls"][0]["name"], "generateOutline")
        self.assertEqual(result["tool_calls"][0]["arguments"], {"topic": "AI"})

    def test_worker_marks_unhandled_model_error_as_failed(self):
        project = project_service.create(topic="Failure recovery", user_id="u1")
        run = agent_service.create_run(
            user_id="u1", project_id=project.id, message="Export the video",
            client_request_id=str(uuid.uuid4()), context={"messages": []},
        )
        agent_service.update_run(run.id, status="running")

        with patch("app.ai.agent_loop._run", side_effect=RuntimeError("upstream unavailable")):
            agent_loop._worker(run.id)

        stored = agent_service.get_run(run.id)
        self.assertEqual(stored.status, "failed")
        self.assertEqual(stored.error, "upstream unavailable")
        self.assertEqual(agent_service.list_events(run.id)[-1]["type"], "run_failed")

    def test_project_delete_cascades_agent_history(self):
        project = project_service.create(topic="Delete cascade", user_id="u1")
        project_service.save_agent_document(project.id, document(), expected_revision=0)
        run = agent_service.create_run(
            user_id="u1", project_id=project.id, message="Create",
            client_request_id=str(uuid.uuid4()), context={"messages": []},
        )
        call = agent_service.create_tool_call(run.id, f"{run.id}:tool", 1, "previewVideo", {})
        agent_service.append_event(run.id, "tool_started", {"tool_call_id": call.id})

        self.assertTrue(project_service.delete(project.id))

        self.assertIsNone(project_service.get(project.id))
        self.assertIsNone(agent_service.get_run(run.id))
        self.assertIsNone(agent_service.get_tool_call(call.id))
        self.assertEqual(agent_service.list_events(run.id), [])
        self.assertEqual(project_service.list_versions(project.id), [])


if __name__ == "__main__":
    unittest.main()
