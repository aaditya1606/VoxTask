import { daysUntilLocalDate, isLocalDateKey } from "../../lib/localDate.js";
import { taskPriorities } from "./taskModel.js";

export const DAILY_PLAN_TASK_LIMIT = 8;
export const DAILY_PLAN_TITLE_LIMIT = 300;
export const DAILY_PLAN_MINUTES = { min: 5, max: 480 };

export function dailyPlanCandidates(tasks, date) {
  const eligible = tasks
    .filter((task) => !task.completed && task.title.trim() && isLocalDateKey(task.dueDate) && task.dueDate <= date)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) ||
      taskPriorities.indexOf(b.priority) - taskPriorities.indexOf(a.priority));
  return {
    total: eligible.length,
    tasks: eligible.slice(0, DAILY_PLAN_TASK_LIMIT).map((task) => ({
      title: task.title.trim().slice(0, DAILY_PLAN_TITLE_LIMIT),
      priority: taskPriorities.includes(task.priority) ? task.priority : "Medium",
      daysUntilDue: daysUntilLocalDate(task.dueDate, date),
    })),
  };
}

export function isDailyPlanWithinBudget(steps, count, minutes) {
  const indices = new Set();
  let used = 0;
  for (const { taskIndex, minutes: duration } of steps) {
    if (!Number.isInteger(taskIndex) || taskIndex < 0 || taskIndex >= count ||
      indices.has(taskIndex) || !Number.isInteger(duration) || duration < 1) return false;
    indices.add(taskIndex);
    used += duration;
  }
  return steps.length > 0 && used <= minutes;
}
