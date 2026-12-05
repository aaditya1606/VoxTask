import { localDateKey } from "../../lib/localDate.js";

export function isReminderInstant(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const instant = new Date(value);
  return Number.isFinite(instant.getTime()) && instant.toISOString() === value;
}

export function reminderInputValue(value) {
  if (!isReminderInstant(value)) return "";
  const instant = new Date(value);
  const hours = String(instant.getHours()).padStart(2, "0");
  const minutes = String(instant.getMinutes()).padStart(2, "0");
  return `${localDateKey(instant)}T${hours}:${minutes}`;
}

export function parseReminderInput(value, previous) {
  if (value === "" || value === null) return "";
  if (isReminderInstant(previous) && reminderInputValue(previous) === value) return previous;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return null;
  const utc = instant.toISOString();
  return reminderInputValue(utc) === value ? utc : null;
}

export function taskReminderSchedule(tasks, now) {
  const scheduled = tasks.filter((task) => !task.completed && isReminderInstant(task.reminderAt));
  const due = [];
  let next = null;
  for (const task of scheduled) {
    const time = Date.parse(task.reminderAt);
    if (time <= now) due.push(task);
    else if (next === null || time < next) next = time;
  }
  return { due: due.sort((a, b) => a.reminderAt.localeCompare(b.reminderAt)), next };
}
