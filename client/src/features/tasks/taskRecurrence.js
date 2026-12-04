import { isLocalDateKey, localDateKey, parseLocalDate } from "../../lib/localDate.js";

export const repeatOptions = [
  ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"],
];

export function normalizeRepeat(repeat, dueDate) {
  return isLocalDateKey(dueDate) && repeatOptions.some(([value]) => value === repeat) ? repeat : "";
}

export function nextRepeatDate(dueDate, repeat, repeatDay) {
  if (!normalizeRepeat(repeat, dueDate)) return "";
  const next = parseLocalDate(dueDate);
  if (repeat === "monthly") {
    const day = Number.isInteger(repeatDay) && repeatDay >= 1 && repeatDay <= 31
      ? repeatDay
      : next.getDate();
    next.setMonth(next.getMonth() + 1, day);
    if (next.getDate() !== day) next.setDate(0);
  } else {
    next.setDate(next.getDate() + (repeat === "daily" ? 1 : 7));
  }
  return next.getFullYear() <= 9999 ? localDateKey(next) : "";
}
