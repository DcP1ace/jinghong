"""Offline regression tests with a real SQLite store and simulated model/tool calls."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock

from host.agent_orchestrator import AgentOrchestrator, DEFAULT_MAX_STEPS
from host.llm_gateway import NormalizedLLMResponse as Reply, NormalizedToolCall, UnifiedLLMGateway
from host.state_db import HostStateStore
from host.usage import normalize_usage, restore_usage


class RunTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name)
        self.restart()
        self.store.upsert_provider(name="offline", protocol="openai_chat",
                                   base_url="https://offline.invalid", model="fixture")

    def restart(self):
        self.store = HostStateStore(self.path)
        self.model = AsyncMock()
        self.model.complete.return_value = Reply()
        self.events = Mock()
        self.agent = AgentOrchestrator(
            store=self.store, docker_mgr=Mock(), mail_gw=Mock(),
            llm_gw=self.model, event_broadcaster=self.events,
        )
        self.agent._execute_tool = AsyncMock(return_value={"pending": True})

    async def run_turn(self, *replies, rid="run_example", **options):
        self.model.stream_complete.side_effect = replies
        await self.agent.start_or_continue_run(prompt="Read my draft", run_id=rid, **options)
        run = self.agent.active_runs[rid]
        await run.task
        if run.title_task:
            await run.title_task
        self.assertEqual(self.store.get_agent_run(rid)["status"], run.status)
        return run

    async def test_text_requires_confirmation_and_confirm_is_durable(self):
        run = await self.run_turn(Reply(content="I plan to review this later."))
        self.assertEqual(run.status, "awaiting_review")
        review_id = run.events[-1]["review_id"]
        with self.assertRaises(ValueError):
            self.agent.resume_from_human(run.run_id)
        self.agent.confirm_review(run.run_id, review_id)
        self.assertEqual(run.status, "completed")
        self.assertEqual(self.store.get_agent_run(run.run_id)["status"], "completed")
        self.assertEqual(self.events.call_args.args[1]["status"], "completed")
        with self.assertRaises(ValueError):
            self.agent.confirm_review(run.run_id, review_id)
        self.assertEqual((await self.agent.stop_run(run.run_id))["status"], "completed")

    async def test_stale_review_cannot_accept_a_different_turn(self):
        run = await self.run_turn(Reply(content="One"))
        old = run.events[-1]["review_id"]
        run = await self.run_turn(Reply(content="Two"))
        current = run.events[-1]["review_id"]
        self.assertNotEqual(old, current)
        self.restart()
        self.assertEqual(self.agent.recover_interrupted_runs(), 0)
        with self.assertRaises(ValueError):
            self.agent.confirm_review(run.run_id, old)
        self.agent.confirm_review(run.run_id, current)
        self.assertEqual(self.store.get_agent_run(run.run_id)["status"], "completed")

    async def test_step_budget_never_marks_pending_work_complete(self):
        call = NormalizedToolCall("c1", "mock_read", {})
        run = await self.run_turn(Reply(tool_calls=[call]), max_steps=1)
        self.assertEqual(run.status, "limit_reached")
        self.assertEqual(run.messages[-1]["role"], "tool")
        self.assertEqual(self.model.stream_complete.await_count, 1)
        self.assertEqual(run.events[0]["max_steps"], 1)
        with self.assertRaises(ValueError):
            self.agent.confirm_review(run.run_id, "f" * 32)
        self.assertEqual((await self.run_turn(Reply(content="Draft"))).status, "awaiting_review")

    async def test_legacy_zero_is_bounded_and_invalid_input_has_no_side_effect(self):
        for value in (-1, 101, True, 1.5):
            with self.assertRaises(ValueError):
                await self.agent.start_or_continue_run(prompt="bad", max_steps=value)
        self.assertFalse(self.agent.active_runs)
        run = await self.run_turn(Reply(content="Draft"), max_steps=0)
        self.assertEqual(run.events[0]["max_steps"], DEFAULT_MAX_STEPS)

    async def test_empty_and_truncated_messages_cannot_be_confirmed(self):
        for reply in (Reply(content="  "), Reply(content="partial", finish_reason="length")):
            run = await self.run_turn(reply)
            self.assertEqual(run.status, "stopped")
            self.assertNotIn("review_id", run.events[-1])

    async def test_restored_session_keeps_usage_even_without_fresh_provider_data(self):
        run = await self.run_turn(Reply(content="A", usage={"input_tokens": 1200, "output_tokens": 200}))
        self.restart()
        run = await self.run_turn(Reply(content="B", usage={"promptTokenCount": 34, "candidatesTokenCount": 6}))
        await self.run_turn(Reply(content="C"))
        expected = dict(prompt_tokens=1234, completion_tokens=206, cached_tokens=0, calls=3, unreported_calls=1)
        self.assertEqual(run.usage_totals, expected)
        self.assertEqual(self.store.get_agent_run(run.run_id)["usage"], expected)

    def test_restart_closes_all_pending_runs_without_changing_usage(self):
        saved = {"prompt_tokens": 1200, "completion_tokens": 200, "calls": 2}
        for i in range(103):
            self.store.save_agent_run(
                f"run_task{i}", title="old", provider_id="mock",
                status="running" if i % 2 else "waiting_for_human",
                messages=[{"role": "user", "content": "test"}], events=[], usage=saved,
            )
        self.restart()
        self.assertEqual(self.agent.recover_interrupted_runs(), 103)
        self.assertEqual(self.agent.recover_interrupted_runs(), 0)
        for i in (0, 1, 102):
            data = self.store.get_agent_run(f"run_task{i}")
            self.assertEqual(data["usage"], saved)
            self.assertEqual(data["status"], "stopped")
            self.assertEqual(data["messages"][0]["content"], "test")

    def test_status_only_save_does_not_wipe_counters(self):
        kwargs = dict(run_id="run_data", title="test", provider_id="mock", messages=[], events=[])
        self.store.save_agent_run(**kwargs, status="running", usage={"calls": 3})
        self.store.save_agent_run(**kwargs, status="stopped")
        self.assertEqual(self.store.get_agent_run("run_data")["usage"], {"calls": 3})

    async def test_partial_calls_are_not_dispatched(self):
        call = NormalizedToolCall("unfinished", "mock_read", {})
        run = await self.run_turn(Reply(tool_calls=[call], finish_reason="max_tokens"))
        self.assertEqual(run.status, "stopped")
        self.agent._execute_tool.assert_not_awaited()
        self.assertNotIn("tool_calls", run.messages[-1])

    async def test_incomplete_protocol_responses_do_not_reach_review(self):
        gateway = UnifiedLLMGateway()
        cases = (
            gateway._parse_openai_chat_json(
                {"choices": [{"finish_reason": "length", "message": {"content": "partial"}}]}, "test"),
            gateway._parse_openai_responses_json(
                {"status": "incomplete", "output_text": "partial"}, "test"),
            gateway._parse_anthropic_json(
                {"stop_reason": "max_tokens", "content": [{"type": "text", "text": "partial"}]}, "test"),
            gateway._parse_gemini_json(
                {"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": "partial"}]}}]}, "test"),
        )
        for reply in cases:
            self.assertEqual(reply.content, "partial")
            run = await self.run_turn(reply)
            self.assertEqual(run.status, "stopped")

    async def test_usage_is_durable_before_tool_finishes(self):
        async def read_checkpoint(run, name, args):
            self.checkpoint = self.store.get_agent_run(run.run_id)["usage"]
            return {}

        self.agent._execute_tool.side_effect = read_checkpoint
        reply = Reply(usage={"input_tokens": 71}, tool_calls=[NormalizedToolCall("c1", "mock_read", {})])
        await self.run_turn(reply, max_steps=1)
        self.assertEqual(self.checkpoint["prompt_tokens"], 71)

    def test_legacy_and_nested_usage(self):
        self.assertEqual(restore_usage(None)["calls"], 0)
        self.assertEqual(restore_usage({"calls": -1, "prompt_tokens": "bad"})["calls"], 0)
        for key in ("prompt_tokens_details", "input_tokens_details"):
            self.assertEqual(normalize_usage({key: {"cached_tokens": 45}})["cached_tokens"], 45)


if __name__ == "__main__":
    unittest.main()
