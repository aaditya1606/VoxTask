import assert from "node:assert/strict";
import test from "node:test";
import { analyticsInput, createGroqAnalyticsInsights } from "../server/analyticsInsights.js";

test("analytics insights send only validated summary counts and validate the response", async () => {
  const counts = { total: 8, completed: 4, streak: 2, daily: [0, 1, 1] };
  let calls = 0;
  let status = 200;
  let output = { insight: "You completed tasks on two days. Set aside one short work block tomorrow." };
  const generate = createGroqAnalyticsInsights({
    key: "fixture",
    request: async (_url, options) => {
      calls++;
      const body = JSON.parse(options.body);
      assert.deepEqual(JSON.parse(body.messages[1].content), counts);
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(output) } }] }, { status });
    },
  });

  await assert.rejects(generate({ ...counts, titles: ["Private task"] }));
  assert.equal(calls, 0);
  assert.equal(analyticsInput.safeParse({ ...counts, daily: [5] }).success, false);
  assert.deepEqual(await generate(counts), output);
  output = { insight: "" };
  await assert.rejects(generate(counts));
  status = 429;
  assert.deepEqual(await generate(counts), { rateLimited: true });
});
