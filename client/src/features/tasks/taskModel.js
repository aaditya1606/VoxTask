import { isLocalDateKey, localDateKey, parseLocalDate } from "../../lib/localDate.js";
import { nextRepeatDate, normalizeRepeat } from "./taskRecurrence.js";
import { isReminderInstant, normalizeReminderRepeat } from "./taskReminders.js";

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

function createId() {
  const random = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function createTask(title, category = "General", details = {}) {
  const { priority, dueDate } = taskDetails(details.priority, details.dueDate);
  const repeat = normalizeRepeat(details.repeat, dueDate);
  const reminderAt = isReminderInstant(details.reminderAt) ? details.reminderAt : undefined;
  const reminderRepeat = reminderAt ? normalizeReminderRepeat(details.reminderRepeat) : undefined;
  return {
    id: createId(),
    title: title.trim(),
    category,
    priority,
    completed: false,
    ...(dueDate ? { dueDate } : {}),
    ...(repeat ? { repeat } : {}),
    ...(reminderAt ? { reminderAt } : {}),
    ...(reminderRepeat ? { reminderRepeat } : {}),
  };
}

export function taskSubtasks(task) {
  return Array.isArray(task.subtasks) ? task.subtasks.filter((item) =>
    typeof item?.id === "string" && typeof item.title === "string" && typeof item.completed === "boolean",
  ) : [];
}

export function createSubtask(title) {
  return { id: createId(), title: title.trim(), completed: false };
}

export function setTaskCompletion(tasks, id, completed, today = localDateKey(new Date())) {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.completed === completed) return tasks;
  const updated = { ...task, completed };
  if (completed) updated.completedOn = today;
  else delete updated.completedOn;
  const dueDate = completed && !task.generatedNext
    ? nextRepeatDate(task.dueDate, task.repeat, task.repeatDay)
    : "";
  if (!dueDate) return tasks.map((item) => item.id === id ? updated : item);

  const seriesId = task.seriesId ?? task.id;
  const next = {
    ...createTask(task.title, task.category, { ...task, dueDate, reminderAt: undefined }),
    priority: task.priority,
    seriesId,
  };
  if (task.repeat === "monthly") next.repeatDay = task.repeatDay || parseLocalDate(task.dueDate).getDate();
  const subtasks = taskSubtasks(task);
  if (subtasks.length) next.subtasks = subtasks.map(({ title }) => createSubtask(title));
  return [next, ...tasks.map((item) =>
    item.id === id ? { ...updated, seriesId, generatedNext: true } : item,
  )];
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

export function filterTaskDetails(tasks, { priority, due }, today = localDateKey(new Date())) {
  const byPriority = priority
    ? tasks.filter((task) => task.priority.toLowerCase() === priority.toLowerCase())
    : tasks;

  switch (due) {
    case "overdue":
      return byPriority.filter((task) => isTaskOverdue(task, today));
    case "today":
      return byPriority.filter((task) => task.dueDate === today);
    case "next-week": {
      const lastDate = parseLocalDate(today);
      lastDate.setDate(lastDate.getDate() + 7);
      const end = localDateKey(lastDate);
      return byPriority.filter((task) =>
        isLocalDateKey(task.dueDate) && task.dueDate > today && task.dueDate <= end,
      );
    }
    case "undated":
      return byPriority.filter((task) => !isLocalDateKey(task.dueDate));
    default:
      return byPriority;
  }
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
