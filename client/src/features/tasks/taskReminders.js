import { localDateKey } from "../../lib/localDate.js";

const day = 24 * 60 * 60 * 1000;
export const reminderRepeatOptions = [
  ["daily", "Every 24 hours", day],
  ["weekly", "Every 7 days", 7 * day],
];

export function normalizeReminderRepeat(value) {
  return reminderRepeatOptions.some(([repeat]) => repeat === value) ? value : undefined;
}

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

export function nextReminderAfter(reminderAt, repeat, now) {
  const interval = reminderRepeatOptions.find(([value]) => value === repeat)?.[2];
  if (!interval || !isReminderInstant(reminderAt)) return undefined;
  const start = Date.parse(reminderAt);
  const steps = Math.max(0, Math.floor((now - start) / interval) + 1);
  const next = new Date(start + steps * interval).toISOString();
  return isReminderInstant(next) ? next : undefined;
}
