import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { daysUntilLocalDate } from "../client/src/lib/localDate.js";
import { createApp } from "../server/app.js";
import { createGroqPriority } from "../server/prioritySuggestions.js";

test("counts local calendar days without shifting the due date", () => {
  assert.equal(daysUntilLocalDate("2028-02-29", "2028-02-28"), 1);
  assert.equal(daysUntilLocalDate("2028-02-29", "2028-02-29"), 0);
  assert.equal(daysUntilLocalDate("2028-02-29", "2028-03-01"), -1);
  assert.equal(daysUntilLocalDate("", "2028-03-01"), null);
});

test("priority advice validates input and output and never writes a workspace", async (t) => {
  const providerInputs = [];
  const suggestPriority = createGroqPriority({
    key: "fixture",
    async request(_url, options) {
      const { messages, response_format: format } = JSON.parse(options.body);
      assert.deepEqual(format.json_schema.schema.properties.priority.enum, ["Low", "Medium", "High"]);
      const task = JSON.parse(messages.at(-1).content);
      providerInputs.push(task);
      const output = { priority: task.title === "Invalid model value" ? "Urgent" : "High", reason: "The task is due today." };
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(output) } }] });
    },
  });
  const server = createApp({
    authenticate: async (token) => token,
    read: () => assert.fail("Priority advice read a workspace"),
    write: () => assert.fail("Priority advice saved a workspace"),
  }, { suggestPriority }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${server.address().port}/api/assistant/priority`;
  function ask(token, payload) {
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
    });
  }
  const input = { title: "Submit draft", daysUntilDue: 0 };
  assert.equal((await ask(null, input)).status, 401);
  assert.equal((await ask("alice", { ...input, privateNotes: "extra" })).status, 400);
  assert.equal((await ask("alice", { ...input, daysUntilDue: 0.5 })).status, 400);
  assert.deepEqual(providerInputs, []);
  const response = await ask("alice", input);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { priority: "High", reason: "The task is due today." });
  assert.deepEqual(providerInputs, [input]);
  assert.equal((await ask("bob", { title: "Invalid model value", daysUntilDue: null })).status, 502);
});
