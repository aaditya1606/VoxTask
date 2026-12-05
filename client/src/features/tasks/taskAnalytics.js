import { isLocalDateKey, localDateKey, parseLocalDate } from "../../lib/localDate.js";

export const analyticsPeriods = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
];

function shiftDate(key, days) {
  const date = parseLocalDate(key);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function activityStart(today, period) {
  if (period === "month") return `${today.slice(0, 7)}-01`;
  if (period === "week") return shiftDate(today, -((parseLocalDate(today).getDay() + 6) % 7));
  return today;
}

export function taskAnalytics(tasks, period, today = localDateKey(new Date())) {
  const start = activityStart(today, period);
  const completions = new Map();
  const categories = new Map();
  let completed = 0;
  let undated = 0;
  for (const task of tasks) {
    const name = task.category || "General";
    const category = categories.get(name) ?? { name, total: 0, completed: 0, inPeriod: 0 };
    categories.set(name, category);
    category.total++;
    if (!task.completed) continue;
    completed++;
    category.completed++;
    const day = task.completedOn;
    if (!isLocalDateKey(day)) {
      undated++;
      continue;
    }
    if (day > today) continue;
    completions.set(day, (completions.get(day) ?? 0) + 1);
    if (day >= start) category.inPeriod++;
  }

  const activity = [];
  let inPeriod = 0;
  for (let day = start; day <= today; day = shiftDate(day, 1)) {
    const count = completions.get(day) ?? 0;
    activity.push({ day, count });
    inPeriod += count;
    if (day === today) break;
  }
  const yesterday = shiftDate(today, -1);
  let streak = 0;
  for (let day = completions.has(today) ? today : yesterday; completions.has(day); day = shiftDate(day, -1)) {
    streak++;
  }

  return {
    completed, total: tasks.length, undated, inPeriod, streak, activity,
    categories: [...categories.values()].sort((left, right) =>
      right.inPeriod - left.inPeriod || left.name.localeCompare(right.name)),
  };
}
