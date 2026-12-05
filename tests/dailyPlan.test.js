import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { dailyPlanCandidates } from "../client/src/features/tasks/dailyPlanModel.js";
import { createApp } from "../server/app.js";
import { createGroqDailyPlan } from "../server/dailyPlan.js";

test("daily plan candidates include pending due tasks, ordered by deadline and priority", () => {
  const candidate = (title, dueDate, priority = "Medium", completed = false) => ({ title, dueDate, priority, completed });
  const result = dailyPlanCandidates([
    candidate("Tomorrow", "2026-12-06"),
    candidate("Due today", "2026-12-05"),
    candidate("Due today high", "2026-12-05", "High"),
    candidate("Overdue", "2026-12-01", "Low"),
    candidate("Undated", ""),
    candidate("Completed", "2026-12-01", "High", true),
  ], "2026-12-05");
  assert.deepEqual(result, {
    total: 3,
    tasks: [
      { title: "Overdue", priority: "Low", daysUntilDue: -4 },
      { title: "Due today high", priority: "High", daysUntilDue: 0 },
      { title: "Due today", priority: "Medium", daysUntilDue: 0 },
    ],
  });
  const many = dailyPlanCandidates(Array.from({ length: 10 }, () => candidate("x".repeat(400), "2026-12-05")), "2026-12-05");
  assert.equal(many.total, 10);
  assert.equal(many.tasks.length, 8);
  assert.equal(many.tasks[0].title.length, 300);
});

test("daily planning rejects invented or repeated tasks and plans over budget", async (t) => {
  const sent = [];
  const generateDailyPlan = createGroqDailyPlan({
    key: "fixture",
    async request(_url, options) {
      const body = JSON.parse(options.body);
      const input = JSON.parse(body.messages.at(-1).content);
      sent.push(input);
      let steps = [{ taskIndex: 0, minutes: 20, focus: "Finish the draft" }];
      if (input.minutes === 10) steps[0].minutes = 30;
      if (input.minutes === 15) steps[0].taskIndex = 3;
      if (input.minutes === 50) steps = [...steps, ...steps];
      return Response.json({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ steps }) } }],
      });
    },
  });
  const server = createApp({
    authenticate: async (token) => token,
    read: () => assert.fail("Daily planning read a workspace"),
    write: () => assert.fail("Daily planning wrote a workspace"),
  }, { generateDailyPlan }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${server.address().port}/api/assistant/day-plan`;
  function plan(token, input) {
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(input),
    });
  }
  const input = { minutes: 30, tasks: [{ title: "Finish the draft", priority: "High", daysUntilDue: 0 }] };
  assert.equal((await plan(null, input)).status, 401);
  assert.equal((await plan("valid", { ...input, minutes: 500 })).status, 400);
  assert.equal((await plan("valid", { ...input, tasks: [{ ...input.tasks[0], daysUntilDue: 1 }] })).status, 400);
  assert.deepEqual(sent, []);
  const valid = await plan("valid", input);
  assert.equal(valid.status, 200);
  assert.deepEqual(await valid.json(), { steps: [{ taskIndex: 0, minutes: 20, focus: "Finish the draft" }] });
  assert.deepEqual(sent, [input]);
  for (const minutes of [10, 15, 50]) {
    assert.equal((await plan(`user-${minutes}`, { ...input, minutes })).status, 502);
  }
});
