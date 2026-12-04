import assert from "node:assert/strict";
import test from "node:test";
import { adjacentMonth, agendaTasks, calendarMonth } from "../client/src/features/tasks/agendaModel.js";
import { createSubtask, createTask, setTaskCompletion, taskSubtasks } from "../client/src/features/tasks/taskModel.js";
import { nextRepeatDate } from "../client/src/features/tasks/taskRecurrence.js";
import { loadTasks } from "../client/src/features/tasks/taskStorage.js";

test("recurrence calendar math handles weeks, short months, and the final supported date", () => {
  assert.equal(nextRepeatDate("2026-12-31", "daily"), "2027-01-01");
  assert.equal(nextRepeatDate("2026-12-31", "weekly"), "2027-01-07");
  assert.equal(nextRepeatDate("2027-01-31", "monthly"), "2027-02-28");
  assert.equal(nextRepeatDate("2027-02-28", "monthly", 31), "2027-03-31");
  assert.equal(nextRepeatDate("9999-12-31", "weekly"), "");
  assert.equal(Object.hasOwn(createTask("No date", "Study", { repeat: "daily" }), "repeat"), false);
});

test("completing a recurring task keeps history and creates just one unchecked occurrence", () => {
  const task = createTask("Send update", "Study", { priority: "High", dueDate: "2027-01-31", repeat: "monthly" });
  task.subtasks = [{ ...createSubtask("Draft a message"), completed: true }];
  const [next, previous] = setTaskCompletion([task], task.id, true);
  assert.equal(previous.completed, true);
  assert.equal(next.dueDate, "2027-02-28");
  assert.equal(next.repeatDay, 31);
  assert.equal(next.category, "Study");
  assert.equal(next.priority, "High");
  assert.equal(next.seriesId, task.id);
  assert.notEqual(next.id, task.id);
  assert.deepEqual(taskSubtasks(next).map(({ title, completed }) => ({ title, completed })), [
    { title: "Draft a message", completed: false },
  ]);
  assert.equal(setTaskCompletion(setTaskCompletion([next, previous], task.id, false), task.id, true).length, 2);
  assert.equal(setTaskCompletion([next, previous], next.id, true)[0].dueDate, "2027-03-31");
  assert.deepEqual(loadTasks(() => ({ getItem: () => JSON.stringify([next, previous]) })).tasks, [next, previous]);
});

test("agenda separates selected dates, other overdue tasks, and upcoming tasks", () => {
  const tasks = [
    { id: 1, dueDate: "2026-12-04", completed: false },
    { id: 2, dueDate: "2026-12-01", completed: false },
    { id: 3, dueDate: "2026-12-01", completed: true },
    { id: 4, dueDate: "2026-12-06", completed: false },
    { id: 5, dueDate: "2026-12-05", completed: false },
    { id: 6, dueDate: "2026-12-07", completed: true },
  ];
  const groups = agendaTasks(tasks, "2026-12-04", "2026-12-04");
  assert.deepEqual(groups.selected.map((task) => task.id), [1]);
  assert.deepEqual(groups.overdue.map((task) => task.id), [2]);
  assert.deepEqual(groups.upcoming.map((task) => task.id), [5, 4]);
  assert.equal(calendarMonth("2024-02-10").filter(Boolean).length, 29);
  assert.equal(calendarMonth("2024-02-10").indexOf("2024-02-01"), 4);
  assert.equal(adjacentMonth("2026-12-31", 1), "2027-01-01");
  assert.equal(adjacentMonth("9999-12-31", 1), "");
});
