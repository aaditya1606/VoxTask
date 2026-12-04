export const BOARD_STORAGE_KEY = "voxtask_board_cards";

export const boardHours = [
  ["08:00", "8 AM"], ["09:00", "9 AM"], ["10:00", "10 AM"],
  ["11:00", "11 AM"], ["12:00", "12 PM"], ["13:00", "1 PM"],
  ["14:00", "2 PM"], ["15:00", "3 PM"], ["16:00", "4 PM"],
];

export function localDateKey(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function boardDate(dateKey) {
  return new Date(`${dateKey}T12:00:00`);
}

export function boardDays(start) {
  return Array.from({ length: 11 }, (_, offset) => {
    const day = boardDate(start);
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
      (card.date !== "" && (!/^\d{4}-\d{2}-\d{2}$/.test(card.date) ||
        localDateKey(boardDate(card.date)) !== card.date)) ||
      (card.hour !== "" && !boardHours.some(([hour]) => hour === card.hour))
    ) return false;
    names.add(card.name);
    return true;
  })) throw new Error("Invalid saved board cards.");

  return cards;
}
