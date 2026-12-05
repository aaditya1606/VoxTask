import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/app.js";
import { createGroqSuggestions } from "../server/subtaskSuggestions.js";

test("assistant suggestions validate requests and provider output without writing tasks", async (t) => {
  const calls = [];
  const suggestSubtasks = createGroqSuggestions({
    key: "server-only-test-key",
    async request(url, options) {
      assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
      assert.equal(options.headers.Authorization, "Bearer server-only-test-key");
      const body = JSON.parse(options.body);
      assert.equal(body.model, "openai/gpt-oss-20b");
      assert.equal(body.response_format.json_schema.strict, true);
      const task = JSON.parse(body.messages[1].content);
      assert.deepEqual(Object.keys(task), ["taskTitle"]);
      calls.push(task.taskTitle);
      if (task.taskTitle === "Rate limit fixture") return Response.json({}, { status: 429 });
      const subtasks = task.taskTitle === "Invalid output fixture" ? [42] : ["  Draft outline  "];
      return Response.json({
        choices: [{
          finish_reason: "stop",
          message: { content: JSON.stringify({ subtasks }) },
        }],
      });
    },
  });
  const users = new Set(["user-1", "user-2", "user-3"]);
  const server = createApp({
    authenticate: async (token) => users.has(token) ? token : null,
    read: () => assert.fail("Suggestions must not read the cloud workspace"),
    write: () => assert.fail("Suggestions must not save tasks"),
  }, { suggestSubtasks }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;

  function suggest(token, data) {
    return fetch(`${base}/api/assistant/subtasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(data),
    });
  }

  assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), {
    status: "ok", assistantEnabled: true, chatEnabled: false, priorityEnabled: false,
    cardSuggestionsEnabled: false, dailyPlanEnabled: false, analyticsInsightsEnabled: false,
  });
  assert.equal((await suggest(null, { title: "Study" })).status, 401);
  assert.equal((await suggest("user-1", { title: "Study", category: "Private" })).status, 400);
  assert.equal((await suggest("user-1", { title: "x".repeat(301) })).status, 400);
  const oversized = await suggest("user-1", { title: "x".repeat(5000) });
  assert.equal(oversized.status, 413);
  assert.match((await oversized.json()).error, /suggestion request/);
  assert.deepEqual(calls, []);

  const success = await suggest("user-1", { title: "  Write a paper  " });
  assert.equal(success.status, 200);
  assert.deepEqual(await success.json(), { subtasks: ["Draft outline"] });
  assert.equal((await suggest("user-1", { title: "Write a paper" })).status, 429);
  assert.equal((await suggest("user-2", { title: "Rate limit fixture" })).status, 429);
  const invalid = await suggest("user-3", { title: "Invalid output fixture" });
  assert.equal(invalid.status, 502);
  assert.match((await invalid.json()).error, /add them manually/);
  assert.deepEqual(calls, ["Write a paper", "Rate limit fixture", "Invalid output fixture"]);
});
