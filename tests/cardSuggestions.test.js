import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/app.js";
import { createGroqCardSuggestion } from "../server/cardSuggestions.js";

test("card suggestions use only the given options and reject inventing a card", async (t) => {
  const inputs = [];
  const suggestCard = createGroqCardSuggestion({
    key: "fixture",
    async request(_url, options) {
      const body = JSON.parse(options.body);
      const input = JSON.parse(body.messages.at(-1).content);
      inputs.push(input);
      const cardIndex = input.title === "No match" ? -1 : input.title === "Bad index" ? 12 : 1;
      return Response.json({
        choices: [{
          finish_reason: "stop",
          message: { content: JSON.stringify({ cardIndex, reason: "Fixture explanation." }) },
        }],
      });
    },
  });
  const server = createApp({
    authenticate: async (token) => token,
    read: () => assert.fail("Card advice read a workspace"),
    write: () => assert.fail("Card advice saved a workspace"),
  }, { suggestCard }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${server.address().port}/api/assistant/card`;
  function ask(token, input) {
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(input),
    });
  }
  const cards = ["General", "Study (A)"];
  const input = { title: "Revise algebra", cards };
  assert.equal((await ask(null, input)).status, 401);
  assert.equal((await ask("alice", { ...input, cards: ["Study", "Study"] })).status, 400);
  assert.equal((await ask("alice", { ...input, dueDate: "2026-12-05" })).status, 400);
  assert.deepEqual(inputs, []);
  const match = await ask("alice", input);
  assert.equal(match.status, 200);
  assert.deepEqual(await match.json(), { card: "Study (A)", reason: "Fixture explanation." });
  assert.deepEqual(inputs, [input]);
  const noMatch = await ask("bob", { title: "No match", cards });
  assert.equal(noMatch.status, 200);
  assert.deepEqual(await noMatch.json(), { card: null, reason: "Fixture explanation." });
  assert.equal((await ask("carol", { title: "Bad index", cards })).status, 502);
});
