import assert from "node:assert/strict";
import test from "node:test";
import { createTask, filterTasks, sampleTasks } from "../client/src/features/tasks/taskModel.js";
import { loadTasks, saveTasks, TASK_STORAGE_KEY } from "../client/src/features/tasks/taskStorage.js";

function fakeStorage(initialValue) {
  const values = new Map([[TASK_STORAGE_KEY, initialValue]]);
  return () => ({
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  });
}

test("uses sample tasks for first run and keeps a deliberately empty list", () => {
  assert.deepEqual(loadTasks(fakeStorage(null)), { tasks: sampleTasks, warning: "" });
  assert.deepEqual(loadTasks(fakeStorage("[]")), { tasks: [], warning: "" });
});

test("loads legacy records and round-trips both numeric and string IDs", () => {
  const getStorage = fakeStorage(JSON.stringify(sampleTasks));
  assert.deepEqual(loadTasks(getStorage), { tasks: sampleTasks, warning: "" });
  const newTask = createTask("  Review notes  ");
  assert.equal(newTask.title, "Review notes");
  assert.notEqual(newTask.id, createTask("Review notes").id);
  saveTasks(getStorage, [newTask, ...sampleTasks]);
  assert.deepEqual(loadTasks(getStorage).tasks, [newTask, ...sampleTasks]);
});

test("retains valid records when saved data includes malformed entries", () => {
  const raw = JSON.stringify([sampleTasks[0], { id: 4, title: "Missing fields" }, null, sampleTasks[0]]);
  const getStorage = fakeStorage(raw);
  const loaded = loadTasks(getStorage);
  assert.deepEqual(loaded.tasks, [sampleTasks[0]]);
  assert.match(loaded.warning, /leaving that data in place/);
  assert.equal(getStorage().getItem(TASK_STORAGE_KEY), raw);
});

test("reports unreadable storage and surfaces write failures", () => {
  assert.match(loadTasks(fakeStorage("{")).warning, /leaving that data in place/);
  assert.match(loadTasks(fakeStorage("{}")).warning, /leaving that data in place/);

  const blockedStorage = () => { throw new Error("blocked"); };
  assert.match(loadTasks(blockedStorage).warning, /unavailable/);
  assert.throws(() => saveTasks(blockedStorage, []), /blocked/);
});

test("filters without changing the task list", () => {
  assert.equal(filterTasks(sampleTasks, "all").length, 3);
  assert.equal(filterTasks(sampleTasks, "pending").length, 2);
  assert.equal(filterTasks(sampleTasks, "completed").length, 1);
});
