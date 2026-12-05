import assert from "node:assert/strict";
import { test } from "node:test";
import { createTask, setTaskCompletion } from "../client/src/features/tasks/taskModel.js";
import { isReminderInstant, nextReminderAfter, parseReminderInput, reminderInputValue, taskReminderSchedule } from "../client/src/features/tasks/taskReminders.js";
import { workspaceWrite } from "../server/workspaceSchema.js";

test("round trips minute precision in local time and rejects malformed reminders", () => {
  const value = "2028-02-29T09:30";
  const utc = parseReminderInput(value);
  assert.equal(utc, new Date(value).toISOString());
  assert.equal(reminderInputValue(utc), value);
  assert.equal(parseReminderInput(value, utc), utc);
  assert.equal(parseReminderInput("2027-02-29T09:30"), null);
  assert.equal(parseReminderInput(""), "");
  assert.equal(isReminderInstant("2026-04-01T10:00:00.000+05:30"), false);
});

test("one-time reminders stay with the task and do not repeat with a generated occurrence", () => {
  const reminderAt = "2028-02-29T09:30:00.000Z";
  const task = createTask("Review notes", "Study", { dueDate: "2028-02-29", repeat: "weekly", reminderAt });
  const [next, completed] = setTaskCompletion([task], task.id, true);
  assert.equal(next.reminderAt, undefined);
  assert.equal(completed.reminderAt, reminderAt);
  assert.deepEqual(taskReminderSchedule([completed], Date.parse(reminderAt)).due, []);
  const [reopened] = setTaskCompletion([completed], task.id, false);
  assert.deepEqual(taskReminderSchedule([reopened], Date.parse(reminderAt)).due, [reopened]);
});

test("finds due reminders and the next wake-up time while accepting legacy cloud tasks", () => {
  const now = Date.parse("2028-02-29T10:00:00.000Z");
  const past = createTask("Past", "Study", { reminderAt: "2028-02-29T09:00:00.000Z" });
  const at = createTask("Now", "Study", { reminderAt: "2028-02-29T10:00:00.000Z" });
  const next = createTask("Next", "Study", { reminderAt: "2028-02-29T11:00:00.000Z" });
  const legacy = createTask("Legacy", "Study");
  assert.deepEqual(taskReminderSchedule([at, legacy, next, past], now), { due: [past, at], next: Date.parse(next.reminderAt) });
  assert.equal(workspaceWrite.safeParse({ revision: 0, tasks: [legacy, past], cards: [] }).success, true);
  assert.equal(workspaceWrite.safeParse({
    revision: 0, tasks: [{ ...legacy, reminderAt: "not a time" }], cards: [],
  }).success, false);
});

test("repeating reminders advance from the original schedule past missed intervals", () => {
  const start = "2028-02-29T09:30:00.000Z";
  assert.equal(nextReminderAfter(start, "daily", Date.parse(start)), "2028-03-01T09:30:00.000Z");
  assert.equal(nextReminderAfter(start, "daily", Date.parse("2028-03-03T09:30:00.000Z")), "2028-03-04T09:30:00.000Z");
  assert.equal(nextReminderAfter(start, "weekly", Date.parse("2028-03-01T12:00:00.000Z")), "2028-03-07T09:30:00.000Z");
  assert.equal(nextReminderAfter(start, "", Date.parse(start)), undefined);
  const repeat = createTask("Review notes", "Study", { dueDate: "2028-02-29", repeat: "weekly", reminderAt: start, reminderRepeat: "weekly" });
  assert.equal(repeat.reminderRepeat, "weekly");
  const [next] = setTaskCompletion([repeat], repeat.id, true);
  assert.equal(next.reminderRepeat, undefined);
  assert.equal(workspaceWrite.safeParse({ revision: 0, tasks: [repeat], cards: [] }).success, true);
  assert.equal(workspaceWrite.safeParse({ revision: 0, tasks: [{ ...repeat, reminderAt: undefined }], cards: [] }).success, false);
});
