import assert from "node:assert/strict";
import test from "node:test";
import {
  createTask, filterTaskDetails, filterTasks, isTaskOverdue, sampleTasks, sortTasks, taskDetails,
} from "../client/src/features/tasks/taskModel.js";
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

test("search ignores case and extra spaces and combines with task status", () => {
  assert.deepEqual(filterTasks(sampleTasks, "all", "  STUDY  c++ "), [sampleTasks[0]]);
  assert.deepEqual(filterTasks(sampleTasks, "completed", " github "), [sampleTasks[2]]);
  assert.deepEqual(filterTasks(sampleTasks, "pending", "github"), []);
  assert.deepEqual(filterTasks(sampleTasks, "all", "   "), sampleTasks);
});

test("priority and optional due date round trip alongside legacy tasks", () => {
  const legacy = sampleTasks[0];
  const task = createTask("Review draft", "Design", { priority: "High", dueDate: "2026-12-08" });
  const storage = fakeStorage(JSON.stringify([legacy]));
  saveTasks(storage, [task, legacy]);
  assert.deepEqual(loadTasks(storage), { tasks: [task, legacy], warning: "" });
  assert.equal(task.priority, "High");
  assert.equal(task.dueDate, "2026-12-08");
  assert.equal(Object.hasOwn(createTask("No deadline"), "dueDate"), false);
  assert.deepEqual(taskDetails("Urgent", "2026-02-30", "Urgent"), { priority: "Urgent", dueDate: "" });
  assert.deepEqual(taskDetails("Low", ""), { priority: "Low", dueDate: "" });
});

test("only incomplete tasks with a due date before today are overdue", () => {
  const task = { completed: false, dueDate: "2026-12-03" };
  assert.equal(isTaskOverdue(task, "2026-12-04"), true);
  assert.equal(isTaskOverdue(task, "2026-12-03"), false);
  assert.equal(isTaskOverdue({ ...task, completed: true }, "2026-12-04"), false);
  assert.equal(isTaskOverdue({ completed: false }, "2026-12-04"), false);
});

test("sorts by due date, priority, and title without changing stored order", () => {
  const tasks = [
    { id: 1, title: "Task 10", priority: "High", dueDate: "2026-12-09" },
    { id: 2, title: "Task 2", priority: "Medium" },
    { id: 3, title: "Task 3", priority: "Low", dueDate: "2026-12-01" },
    { id: 4, title: "Task 4", priority: "Legacy", dueDate: "invalid" },
  ];
  const ids = (order) => sortTasks(tasks, order).map((task) => task.id);
  assert.deepEqual(ids("due"), [3, 1, 2, 4]);
  assert.deepEqual(ids("priority"), [1, 2, 3, 4]);
  assert.deepEqual(ids("title"), [2, 3, 4, 1]);
  assert.deepEqual(ids("default"), [1, 2, 3, 4]);
});

test("priority and overdue filters compose with task status and title search", () => {
  const tasks = [
    { id: 1, title: "Review draft", category: "Study", priority: "High", dueDate: "2026-12-30", completed: false },
    { id: 2, title: "Review notes", category: "Study", priority: "high", dueDate: "2026-12-30", completed: false },
    { id: 3, title: "Review outline", category: "Study", priority: "High", dueDate: "2026-12-30", completed: true },
    { id: 4, title: "Review report", category: "Study", priority: "Low", dueDate: "2026-12-30", completed: false },
  ];
  const filtered = filterTaskDetails(filterTasks(tasks, "pending", "review"), { priority: "High", due: "overdue" }, "2026-12-31");
  assert.deepEqual(filtered.map((task) => task.id), [1, 2]);
  assert.deepEqual(
    filterTaskDetails(tasks, { priority: "High", due: "overdue" }, "2026-12-31").map((task) => task.id),
    [1, 2],
  );
});

test("due date filters distinguish today, the next seven days, and undated tasks across years", () => {
  const tasks = [
    { id: 1, dueDate: "2026-12-31" },
    { id: 2, dueDate: "2027-01-01" },
    { id: 3, dueDate: "2027-01-07" },
    { id: 4, dueDate: "2027-01-08" },
    { id: 5, dueDate: "" },
    { id: 6, dueDate: "invalid" },
    { id: 7 },
  ];
  const ids = (due) => filterTaskDetails(tasks, { due }, "2026-12-31").map((task) => task.id);
  assert.deepEqual(ids("today"), [1]);
  assert.deepEqual(ids("next-week"), [2, 3]);
  assert.deepEqual(ids("undated"), [5, 6, 7]);
  assert.deepEqual(ids(""), [1, 2, 3, 4, 5, 6, 7]);
});
