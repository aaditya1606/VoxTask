import { isLocalDateKey, parseLocalDate } from "../../lib/localDate.js";

export { localDateKey, parseLocalDate as boardDate } from "../../lib/localDate.js";

export const BOARD_STORAGE_KEY = "voxtask_board_cards";

export const boardHours = Array.from({ length: 24 }, (_, hour) => [
  `${String(hour).padStart(2, "0")}:00`,
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`,
]);

export function boardRangeEnd(start) {
  const end = parseLocalDate(start);
  const day = end.getDate();
  end.setMonth(end.getMonth() + 1);
  if (end.getDate() !== day) end.setDate(0);
  return end.getFullYear() > 9999 ? parseLocalDate("9999-12-31") : end;
}

export function boardDays(start) {
  const end = boardRangeEnd(start);
  const dates = [];
  for (const day = parseLocalDate(start); day <= end; day.setDate(day.getDate() + 1)) {
    dates.push(new Date(day));
  }
  return dates;
}

export function boardGroups(tasks, cards) {
  const groups = new Map(cards.map((card) => [card.name, { ...card, tasks: [] }]));
  for (const task of tasks) {
    if (!groups.has(task.category)) {
      groups.set(task.category, { name: task.category, date: "", hour: "", tasks: [] });
    }
    groups.get(task.category).tasks.push(task);
  }
  return [...groups.values()];
}

export function cardIsVisible(card, date, hour) {
  return (!card.date || card.date === date) && (!hour || !card.hour || card.hour === hour);
}

export function cardDeletionDestination(name) {
  return name.toLowerCase() === "general" ? "Unsorted" : "General";
}

export function deleteCardKeepingTasks(name, tasks, { saveTaskList, removeCard }) {
  const destination = cardDeletionDestination(name);
  const taskCount = tasks.filter((task) => task.category === name).length;
  if (taskCount) {
    const movedTasks = tasks.map((task) =>
      task.category === name ? { ...task, category: destination } : task,
    );
    if (!saveTaskList(movedTasks)) return { status: "move-failed" };
  }

  if (removeCard(name)) return { status: "deleted", destination, taskCount };
  if (taskCount && !saveTaskList(tasks)) return { status: "tasks-moved", destination };
  return { status: "delete-failed" };
}

export function renameBoardCard(name, newName, tasks, cards, { saveTaskList, saveCardList }) {
  if (!newName.trim()) return "invalid";
  const hasTasks = tasks.some((task) => task.category === name);
  const hasSettings = cards.some((card) => card.name === name);
  if (!hasTasks && !hasSettings) return "missing";
  if (newName !== name && boardGroups(tasks, cards).some((card) =>
    card.name !== name && card.name.toLowerCase() === newName.toLowerCase(),
  )) return "duplicate";
  if (newName === name) return "renamed";

  if (hasTasks && !saveTaskList(tasks.map((task) =>
    task.category === name ? { ...task, category: newName } : task,
  ))) return "task-write-failed";

  if (!hasSettings || saveCardList(cards.map((card) =>
    card.name === name ? { ...card, name: newName } : card,
  ))) return "renamed";

  return hasTasks && !saveTaskList(tasks) ? "tasks-renamed" : "card-write-failed";
}

export function loadBoardCards(storage) {
  const raw = storage.getItem(BOARD_STORAGE_KEY);
  if (raw === null) return [];

  const cards = JSON.parse(raw);
  const names = new Set();
  if (!Array.isArray(cards) || !cards.every((card) => {
    if (
      typeof card?.name !== "string" ||
      names.has(card.name) ||
      typeof card.date !== "string" ||
      (card.date !== "" && !isLocalDateKey(card.date)) ||
      (card.hour !== "" && !boardHours.some(([hour]) => hour === card.hour))
    ) return false;
    names.add(card.name);
    return true;
  })) throw new Error("Invalid saved board cards.");

  return cards;
}
