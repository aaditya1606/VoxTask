import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/app.js";
import { createGroqChat } from "../server/assistantChat.js";

test("chat forwards recent turns to Groq and never accesses task data", async (t) => {
  const requests = [];
  const replyToQuestion = createGroqChat({
    key: "test-key",
    async request(_url, options) {
      const { messages, response_format: format } = JSON.parse(options.body);
      assert.equal(format.json_schema.strict, true);
      const input = JSON.parse(messages.at(-1).content);
      requests.push(input);
      const output = input.question === "Invalid output"
        ? { reply: "", action: "delete_task" }
        : { reply: "  Start with ten minutes of practice.  " };
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(output) } }] });
    },
  });
  const server = createApp({
    authenticate: async (token) => token,
    read: () => assert.fail("Chat accessed a workspace"),
    write: () => assert.fail("Chat wrote a workspace"),
  }, { replyToQuestion }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const history = [{ question: "Help me study algebra", reply: "How much time do you have?" }];
  function ask(token, data) {
    return fetch(`${base}/api/assistant/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(data),
    });
  }

  assert.equal((await ask(null, { question: "Help me plan", history: [] })).status, 401);
  assert.equal((await ask("alice", { question: "Help me plan", history: Array(4).fill(history[0]) })).status, 400);
  assert.equal((await ask("alice", { question: "Help me plan", history: [], tasks: [] })).status, 400);
  assert.equal(requests.length, 0);
  const response = await ask("alice", { question: "I have ten minutes", history });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: "Start with ten minutes of practice." });
  assert.deepEqual(requests[0], { question: "I have ten minutes", history });
  assert.equal((await ask("bob", { question: "Invalid output", history: [] })).status, 502);
});
