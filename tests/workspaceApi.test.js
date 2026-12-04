import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../server/app.js";
import { createSupabaseWorkspace } from "../server/supabaseWorkspace.js";

test("workspace API validates data, scopes writes to the signed-in user, and rejects stale revisions", async (t) => {
  const rows = new Map();
  const users = new Map([["alice-token", "alice"], ["bob-token", "bob"]]);
  const upstream = async (url, options) => {
    const { Authorization, apikey } = options.headers;
    assert.equal(apikey, "test-key");
    const user = users.get(Authorization.split(" ")[1]);
    if (url.pathname === "/auth/v1/user") {
      return user ? Response.json({ id: user }) : new Response(null, { status: 401 });
    }
    assert.equal(url.pathname, "/rest/v1/workspace_state");
    const current = rows.get(user);
    if (options.method === "POST") {
      assert.equal(url.searchParams.get("on_conflict"), "user_id");
      assert.match(options.headers.Prefer, /resolution=ignore-duplicates/);
      const { user_id: owner, ...snapshot } = JSON.parse(options.body);
      assert.equal(owner, user);
      if (current) return Response.json([]);
      rows.set(user, snapshot);
      return Response.json([snapshot]);
    }
    assert.equal(url.searchParams.get("user_id"), `eq.${user}`);
    if (options.method === "PATCH") {
      if (url.searchParams.get("revision") !== `eq.${current?.revision}`) return Response.json([]);
      const snapshot = JSON.parse(options.body);
      rows.set(user, snapshot);
      return Response.json([snapshot]);
    }
    return Response.json(current ? [current] : []);
  };
  const repo = createSupabaseWorkspace({ url: "https://example.invalid", key: "test-key", request: upstream });
  const server = createApp(repo).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const endpoint = `http://127.0.0.1:${server.address().port}/api/workspace`;
  function call(token, data) {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    if (data === undefined) return fetch(endpoint, { headers });
    headers["Content-Type"] = "application/json";
    return fetch(endpoint, { method: "PUT", headers, body: JSON.stringify(data) });
  }

  const empty = { revision: 0, tasks: [], cards: [] };
  const task = {
    id: 12, title: "Local task", category: "Study", priority: "High", completed: false,
    dueDate: "2028-02-29", repeat: "monthly",
    subtasks: [{ id: "first", title: "Prepare", completed: false }],
  };
  const draft = { ...empty, tasks: [task], cards: [{ name: "Study", date: "2028-02-29", hour: "23:00" }] };
  assert.equal((await call()).status, 401);
  assert.equal((await call("expired-token")).status, 401);
  assert.equal((await call("alice-token", { ...draft, user_id: "bob" })).status, 400);
  assert.equal((await call("alice-token", { ...draft, tasks: [task, { ...task, id: "12" }] })).status, 400);
  assert.equal((await call("alice-token", { ...draft, tasks: [{ ...task, dueDate: "2027-02-29" }] })).status, 400);
  const firstRead = await call("alice-token");
  assert.equal(firstRead.headers.get("cache-control"), "no-store");
  assert.deepEqual(await firstRead.json(), empty);
  const saved = { ...draft, revision: 1 };
  assert.deepEqual(await (await call("alice-token", draft)).json(), saved);
  assert.equal((await call("alice-token", draft)).status, 409);
  assert.deepEqual(await (await call("bob-token")).json(), empty);
  const updated = { ...saved, tasks: [{ ...task, completed: true }] };
  assert.deepEqual(await (await call("alice-token", updated)).json(), { ...updated, revision: 2 });
  assert.equal((await call("alice-token", saved)).status, 409);
  assert.deepEqual(await (await call("alice-token")).json(), { ...updated, revision: 2 });
});
