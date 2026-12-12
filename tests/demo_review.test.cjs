// Smoke test the static demo's request and event contract, without a network or browser.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

test("demo replays the selected budget and records confirmation exactly once", async () => {
  const window = { addEventListener() {} };
  const source = readFileSync(join(__dirname, "../tools/demo/demo_mock.js"), "utf8");
  vm.runInNewContext(source, {
    window, Response, URLSearchParams, queueMicrotask,
    setTimeout(fn) { queueMicrotask(fn); return 1; },
    clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} },
  });
  const events = [];
  const socket = window.__demoSocket();
  socket.onmessage = (frame) => events.push(JSON.parse(frame.data).data);
  const post = (url, data) => window.__demoFetch(url, { method: "POST", body: JSON.stringify(data) });
  const path = "/api/agent/runs/run_demo_qa";
  await post("/api/agent/start", { run_id: "run_demo_qa", prompt: "demo", max_steps: 10 });
  await new Promise(setImmediate);
  const review = events.at(-1);
  assert.equal(events[0].max_steps, 10);
  assert.equal(review.status, "awaiting_review");
  const read = async () => (await window.__demoFetch(path)).json();
  assert.equal((await read()).events.at(-1).review_id, review.review_id);
  const token = { review_id: review.review_id };
  assert.equal((await post(path + "/confirm", token)).status, 200);
  assert.equal((await read()).status, "completed");
  assert.equal(events.at(-1).status, "completed");
  assert.equal((await post(path + "/confirm", token)).status, 409);
  socket.close();
});
