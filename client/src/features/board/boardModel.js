import { isLocalDateKey, parseLocalDate } from "../../lib/localDate.js";

export { localDateKey, parseLocalDate as boardDate } from "../../lib/localDate.js";

export const BOARD_STORAGE_KEY = "voxtask_board_cards";

export const boardHours = Array.from({ length: 24 }, (_, hour) => [
  `${String(hour).padStart(2, "0")}:00`,
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`,
]);

export function boardDays(start) {
  return Array.from({ length: 11 }, (_, offset) => {
    const day = parseLocalDate(start);
    day.setDate(day.getDate() + offset);
    return day;
  });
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
