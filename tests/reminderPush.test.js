import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { dispatchReminder } from "../supabase/functions/deliver-reminders/dispatch.js";

test("push delivery settles successful and rejected sends, removes expired subscriptions, and retries temporary failures", async () => {
  const delivery = { subscription_id: "browser", endpoint: "https://fcm.googleapis.com/fcm/send/fixture" };
  for (const [status, expected, settled] of [
    [201, "sent", "finish"], [403, "failed", "finish"], [410, "expired", "remove"],
    [429, "retry", null], [503, "retry", null], [null, "retry", null],
  ]) {
    const actions = [];
    const outcome = await dispatchReminder(delivery, {
      send: async (endpoint) => {
        assert.equal(endpoint, delivery.endpoint);
        if (status === null) throw new Error("Timeout");
        return status;
      },
      finish: async (value) => actions.push(["finish", value]),
      remove: async (id) => actions.push(["remove", id]),
    });
    assert.equal(outcome, expected);
    assert.deepEqual(actions, settled ? [[settled, settled === "finish" ? delivery : delivery.subscription_id]] : []);
  }
});

test("push delivery accepts only supported HTTPS provider endpoints", async () => {
  for (const endpoint of [
    "http://fcm.googleapis.com/fcm/send/id",
    "https://fcm.googleapis.com.example.invalid/fcm/send/id",
    "https://fcm.googleapis.com@localhost/fcm/send/id",
    "https://localhost/fcm/send/id",
  ]) {
    const delivery = { endpoint };
    let finished = false;
    assert.equal(await dispatchReminder(delivery, {
      send: () => assert.fail("Unsupported endpoint was contacted"),
      finish: (value) => { finished = value === delivery; },
    }), "failed");
    assert.equal(finished, true);
  }
});

test("service worker displays a generic alert and opens My Tasks without a running tab", async () => {
  const worker = await readFile(new URL("../client/public/reminder-push-worker.js", import.meta.url), "utf8");
  const handlers = new Map();
  const displayed = [];
  const opened = [];
  const origin = "https://voxtask.example.invalid";
  vm.runInNewContext(worker, { URL, self: {
    location: { origin },
    addEventListener: (name, handler) => handlers.set(name, handler),
    registration: { showNotification: async (title, options) => displayed.push([title, options.body]) },
    clients: { matchAll: async () => [], openWindow: async (url) => opened.push(url) },
  } });
  let pending;
  const waitUntil = (promise) => { pending = promise; };
  handlers.get("push")({ waitUntil });
  await pending;
  assert.deepEqual(displayed, [["VoxTask reminder", "A task reminder is due. Open VoxTask to review it."]]);
  handlers.get("notificationclick")({ waitUntil, notification: { close() {} } });
  await pending;
  assert.deepEqual(opened, [`${origin}/tasks`]);
});
