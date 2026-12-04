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

export function createTask(title, category = "General") {
  const random = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return {
    id: Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join(""),
    title: title.trim(),
    category,
    priority: "Medium",
    completed: false,
  };
}

export function filterTasks(tasks, filter) {
  if (filter === "pending") return tasks.filter((task) => !task.completed);
  if (filter === "completed") return tasks.filter((task) => task.completed);
  return tasks;
}
