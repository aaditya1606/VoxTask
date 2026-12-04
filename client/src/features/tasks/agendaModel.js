import { isLocalDateKey, localDateKey, parseLocalDate } from "../../lib/localDate.js";
import { isTaskOverdue, sortTasks } from "./taskModel.js";

export function calendarMonth(date) {
  const first = parseLocalDate(date);
  first.setDate(1);
  const month = first.getMonth();
  const days = Array.from({ length: first.getDay() }, () => null);
  for (const day = new Date(first); day.getMonth() === month; day.setDate(day.getDate() + 1)) {
    days.push(localDateKey(day));
  }
  return days;
}

export function adjacentMonth(date, offset) {
  const month = parseLocalDate(date);
  month.setMonth(month.getMonth() + offset, 1);
  return month.getFullYear() >= 1 && month.getFullYear() <= 9999 ? localDateKey(month) : "";
}

export function agendaTasks(tasks, date, today = localDateKey(new Date())) {
  const dated = sortTasks(tasks.filter((task) => isLocalDateKey(task.dueDate)), "due");
  return {
    selected: dated.filter((task) => task.dueDate === date),
    overdue: dated.filter((task) => task.dueDate !== date && isTaskOverdue(task, today)),
    upcoming: dated.filter((task) => !task.completed && task.dueDate > date && task.dueDate >= today),
  };
}
