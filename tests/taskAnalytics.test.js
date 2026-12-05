import assert from "node:assert/strict";
import test from "node:test";
import { taskAnalytics } from "../client/src/features/tasks/taskAnalytics.js";
import { createTask, setTaskCompletion } from "../client/src/features/tasks/taskModel.js";
import { workspaceWrite } from "../server/workspaceSchema.js";

test("activity uses calendar periods and retains legacy tasks in overall totals", () => {
  const tasks = [
    { category: "Study", completed: true, completedOn: "2026-12-02" },
    { category: "Study", completed: true, completedOn: "2026-12-01" },
    { category: "Personal", completed: true, completedOn: "2026-11-30" },
    { category: "Personal", completed: true },
    { category: "Study", completed: false },
  ];
  const today = "2026-12-02";
  const week = taskAnalytics(tasks, "week", today);
  assert.deepEqual(week.activity, [
    { day: "2026-11-30", count: 1 },
    { day: "2026-12-01", count: 1 },
    { day: today, count: 1 },
  ]);
  assert.equal(week.inPeriod, 3);
  assert.equal(week.completed, 4);
  assert.equal(week.total, 5);
  assert.equal(week.undated, 1);
  assert.equal(week.streak, 3);
  assert.deepEqual(week.categories, [
    { name: "Study", inPeriod: 2, completed: 2, total: 3 },
    { name: "Personal", inPeriod: 1, completed: 2, total: 2 },
  ]);
  assert.equal(taskAnalytics(tasks, "month", today).inPeriod, 2);
  assert.equal(taskAnalytics(tasks, "today", today).inPeriod, 1);
  assert.equal(taskAnalytics(tasks, "today", "2026-12-03").streak, 3);
  assert.equal(taskAnalytics(tasks, "today", "2026-12-04").streak, 0);
});

test("completion dates round-trip without dating legacy tasks or new recurring occurrences", () => {
  const task = createTask("Test activity", "Study", { dueDate: "2026-12-02", repeat: "daily" });
  const [next, completed] = setTaskCompletion([task], task.id, true, "2026-12-02");
  assert.equal(next.completedOn, undefined);
  assert.equal(completed.completedOn, "2026-12-02");
  assert.equal(setTaskCompletion([completed], task.id, true, "2026-12-03")[0], completed);

  const [reopened] = setTaskCompletion([completed], task.id, false);
  assert.equal(Object.hasOwn(reopened, "completedOn"), false);
  assert.equal(taskAnalytics([reopened], "today", "2026-12-02").inPeriod, 0);
  const [recompleted] = setTaskCompletion([reopened], task.id, true, "2026-12-03");
  assert.equal(recompleted.completedOn, "2026-12-03");

  const legacy = { ...createTask("Legacy task"), completed: true };
  const payload = JSON.parse(JSON.stringify({ revision: 1, tasks: [next, recompleted, legacy], cards: [] }));
  assert.deepEqual(workspaceWrite.parse(payload), payload);
  assert.equal(workspaceWrite.safeParse({
    ...payload, tasks: [{ ...recompleted, completedOn: "2026-02-30" }],
  }).success, false);
});
