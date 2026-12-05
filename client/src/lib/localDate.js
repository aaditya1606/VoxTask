export function localDateKey(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateKey) {
  return new Date(`${dateKey}T12:00:00`);
}

export function isLocalDateKey(value) {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDateKey(parseLocalDate(value)) === value;
}

export function daysUntilLocalDate(dueDate, today = localDateKey(new Date())) {
  if (!isLocalDateKey(dueDate)) return null;
  const utcMidnight = (key) => Date.parse(`${key}T00:00:00Z`);
  return (utcMidnight(dueDate) - utcMidnight(today)) / 86_400_000;
}
