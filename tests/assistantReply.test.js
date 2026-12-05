import assert from "node:assert/strict";
import { test } from "node:test";
import { splitReplyEmphasis } from "../client/src/features/cloud/assistantReply.js";

test("recognizes bold reply headings and preserves line breaks for display and playback", () => {
  const reply = "**45-minute plan**\n1. **Algebra** — 25 min\n2. History — 20 min";
  assert.deepEqual(splitReplyEmphasis(reply), [
    "", "45-minute plan", "\n1. ", "Algebra", " — 25 min\n2. History — 20 min",
  ]);
  assert.equal(splitReplyEmphasis(reply).join(""), "45-minute plan\n1. Algebra — 25 min\n2. History — 20 min");
});

test("leaves unmatched markers and literal markup intact", () => {
  assert.deepEqual(splitReplyEmphasis("2 ** 3\n**unfinished"), ["2 ** 3\n**unfinished"]);
  assert.deepEqual(splitReplyEmphasis("**<script>**"), ["", "<script>", ""]);
});
