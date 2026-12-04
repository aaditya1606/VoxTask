import { isLocalDateKey, localDateKey } from "../../lib/localDate.js";

export const taskPriorities = ["Low", "Medium", "High"];
const taskTitleOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export const sampleTasks = [
  {
    id: 1,
    title: "Complete C++ assignment",
    category: "Study",
    priority: "High",
    completed: false,
  },
  {
    id: 2,
    title: "Revise Engineering Mathematics",
    category: "Study",
    priority: "Medium",
    completed: false,
  },
  {
    id: 3,
    title: "Update GitHub README",
    category: "Personal",
    priority: "Low",
    completed: true,
  },
];

export function taskDetails(priority, dueDate, fallbackPriority = "Medium") {
  return {
    priority: taskPriorities.includes(priority) ? priority : fallbackPriority,
    dueDate: isLocalDateKey(dueDate) ? dueDate : "",
  };
}

export function createTask(title, category = "General", details = {}) {
  const random = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const { priority, dueDate } = taskDetails(details.priority, details.dueDate);
  return {
    id: Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join(""),
    title: title.trim(),
    category,
    priority,
    completed: false,
    ...(dueDate ? { dueDate } : {}),
  };
}

export function isTaskOverdue(task, today = localDateKey(new Date())) {
  return !task.completed && isLocalDateKey(task.dueDate) && task.dueDate < today;
}

export function filterTasks(tasks, filter, query = "") {
  const terms = query.trim().normalize("NFKC").toLowerCase().match(/\S+/g);
  const byStatus = filter === "pending" || filter === "completed"
    ? tasks.filter((task) => task.completed === (filter === "completed"))
    : tasks;
  if (!terms) return byStatus;
  return byStatus.filter((task) => {
    const text = `${task.title} ${task.category}`.normalize("NFKC").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

export function sortTasks(tasks, order) {
  switch (order) {
    case "due":
      return [...tasks].sort((left, right) => {
        const leftDate = isLocalDateKey(left.dueDate) ? left.dueDate : "";
        const rightDate = isLocalDateKey(right.dueDate) ? right.dueDate : "";
        if (!leftDate || !rightDate) return Number(Boolean(rightDate)) - Number(Boolean(leftDate));
        return leftDate.localeCompare(rightDate);
      });
    case "priority":
      return [...tasks].sort((left, right) =>
        taskPriorities.indexOf(right.priority) - taskPriorities.indexOf(left.priority),
      );
    case "title":
      return [...tasks].sort((left, right) => taskTitleOrder.compare(left.title, right.title));
    default:
      return tasks;
  }
}
