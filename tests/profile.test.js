import assert from "node:assert/strict";
import { test } from "node:test";
import { DISPLAY_NAME_LIMIT, displayNameFor, saveDisplayName } from "../client/src/features/cloud/profile.js";

test("profile editing validates the display name and scopes the write to the active account", async () => {
  const updates = [];
  const auth = {
    getSession: async () => ({ data: { session: { user: { id: "owner" } } } }),
    updateUser: async (update) => { updates.push(update); return { error: null }; },
  };

  await assert.rejects(saveDisplayName(auth, "other-user", "Ada"), /session expired/);
  await assert.rejects(saveDisplayName(auth, "owner", "x".repeat(DISPLAY_NAME_LIMIT + 1)), /one line/);
  await assert.rejects(saveDisplayName(auth, "owner", "Ada\nLovelace"), /one line/);
  assert.deepEqual(updates, []);

  await saveDisplayName(auth, "owner", "  Ada  ");
  await saveDisplayName(auth, "owner", "");
  assert.deepEqual(updates, [{ data: { display_name: "Ada" } }, { data: { display_name: null } }]);
  assert.equal(displayNameFor({ user_metadata: updates[0].data }), "Ada");
  assert.equal(displayNameFor({ user_metadata: { display_name: { title: "Ada" } } }), "");
});
