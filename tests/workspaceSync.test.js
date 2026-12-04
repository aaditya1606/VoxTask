import assert from "node:assert/strict";
import { test } from "node:test";
import { createWorkspaceSync, readGuestWorkspace } from "../client/src/features/cloud/workspaceSync.js";
import { TASK_STORAGE_KEY } from "../client/src/features/tasks/taskStorage.js";
import { BOARD_STORAGE_KEY } from "../client/src/features/board/boardModel.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const task = { id: 12, title: "Example", completed: false, category: "Study", priority: "High" };
const card = { name: "Study", date: "2026-12-04", hour: "20:00" };
const empty = { revision: 0, tasks: [], cards: [] };

test("guest import copies saved data only and keeps the browser keys intact", async (t) => {
  const guest = memoryStorage();
  const draftStorage = memoryStorage();
  assert.deepEqual(readGuestWorkspace(guest), { tasks: [], cards: [] });
  const taskData = JSON.stringify([task]);
  guest.setItem(TASK_STORAGE_KEY, taskData);
  guest.setItem(BOARD_STORAGE_KEY, JSON.stringify([card]));
  const remote = { ...empty, revision: 2 };
  const request = async ({ snapshot }) => ({ ...snapshot, revision: snapshot.revision + 1 });
  const controller = createWorkspaceSync({ remote, draftStorage, key: "alice", request, delay: 60_000 });
  t.after(controller.dispose);
  assert.equal(controller.canImportGuest(), true);
  assert.equal(controller.importGuest(readGuestWorkspace(guest)), true);
  assert.equal(controller.getStatus(), "pending");
  assert.equal(guest.getItem(TASK_STORAGE_KEY), taskData);
  await controller.flush();
  assert.deepEqual(controller.current(), { revision: 3, tasks: [task], cards: [card] });
  assert.equal(controller.getStatus(), "synced");
  assert.equal(draftStorage.getItem("alice"), null);
  assert.equal(controller.canImportGuest(), false);
  assert.equal(controller.importGuest(readGuestWorkspace(guest)), false);
  guest.setItem(TASK_STORAGE_KEY, "{");
  assert.throws(() => readGuestWorkspace(guest), /browser tasks/);
  assert.equal(guest.getItem(TASK_STORAGE_KEY), "{");
});

test("a write in flight preserves a newer edit and saves it at the next revision", async (t) => {
  const draftStorage = memoryStorage();
  const requests = [];
  let confirmFirst;
  const first = new Promise((resolve) => { confirmFirst = resolve; });
  const request = async ({ snapshot }) => {
    requests.push(snapshot);
    if (requests.length === 1) await first;
    return { ...snapshot, revision: snapshot.revision + 1 };
  };
  const controller = createWorkspaceSync({ remote: empty, draftStorage, key: "alice", request, delay: 60_000 });
  t.after(controller.dispose);
  controller.storage.setItem(TASK_STORAGE_KEY, JSON.stringify([task]));
  const saving = controller.flush();
  controller.storage.setItem(BOARD_STORAGE_KEY, JSON.stringify([card]));
  confirmFirst();
  await saving;
  assert.deepEqual(JSON.parse(draftStorage.getItem("alice")), { revision: 1, tasks: [task], cards: [card] });
  await controller.flush();
  assert.deepEqual(requests.map(({ revision }) => revision), [0, 1]);
  assert.deepEqual(controller.current(), { revision: 2, tasks: [task], cards: [card] });
});

test("a retry recognizes an acknowledged write and keeps a conflicting draft for recovery", async (t) => {
  const draftStorage = memoryStorage();
  const submitted = { ...empty, tasks: [task] };
  let remote = { ...submitted, revision: 1, tasks: [Object.fromEntries(Object.entries(task).reverse())] };
  const request = async ({ snapshot }) => {
    if (snapshot) throw Object.assign(new Error("conflict"), { status: 409 });
    return remote;
  };
  const controller = createWorkspaceSync({ remote: empty, draftStorage, key: "alice", request, delay: 60_000 });
  t.after(controller.dispose);
  controller.storage.setItem(TASK_STORAGE_KEY, JSON.stringify([task]));
  await controller.flush();
  assert.equal(controller.getStatus(), "synced");
  assert.equal(draftStorage.getItem("alice"), null);

  controller.storage.setItem(BOARD_STORAGE_KEY, JSON.stringify([card]));
  remote = { ...empty, revision: 2 };
  await controller.flush();
  assert.equal(controller.getStatus(), "conflict");
  assert.deepEqual(JSON.parse(draftStorage.getItem("alice")).cards, [card]);

  const reopened = createWorkspaceSync({ remote, draftStorage, key: "alice", request });
  const otherAccount = createWorkspaceSync({ remote, draftStorage, key: "bob", request });
  t.after(reopened.dispose);
  t.after(otherAccount.dispose);
  assert.equal(reopened.getStatus(), "conflict");
  assert.deepEqual(reopened.current().cards, [card]);
  assert.equal(otherAccount.getStatus(), "synced");
  assert.deepEqual(otherAccount.current().cards, []);
});
