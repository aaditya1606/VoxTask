import { sampleTasks } from "./taskModel.js";

export const TASK_STORAGE_KEY = "voxtask_tasks";

const recoveryMessage =
  "Some saved task data could not be loaded. VoxTask is leaving that data in place. Changes in this session will not be saved.";
const readErrorMessage =
  "Browser task storage is unavailable. Changes in this session will not be saved.";

function isTask(task) {
  return (
    task &&
    (Number.isFinite(task.id) ||
      (typeof task.id === "string" && task.id.length > 0)) &&
    typeof task.title === "string" &&
    typeof task.category === "string" &&
    typeof task.priority === "string" &&
    typeof task.completed === "boolean"
  );
}

export function loadTasks(getStorage) {
  let raw;
  try {
    raw = getStorage().getItem(TASK_STORAGE_KEY);
  } catch {
    return { tasks: [], warning: readErrorMessage };
  }
  if (raw === null) return { tasks: sampleTasks, warning: "" };

  try {
    const saved = JSON.parse(raw);
    if (Array.isArray(saved)) {
      const seenIds = new Set();
      const tasks = saved.filter((task) => {
        if (!isTask(task) || seenIds.has(String(task.id))) return false;
        seenIds.add(String(task.id));
        return true;
      });
      return { tasks, warning: tasks.length === saved.length ? "" : recoveryMessage };
    }
  } catch {
    // Keep the original payload available for recovery.
  }
  return { tasks: [], warning: recoveryMessage };
}

export function saveTasks(getStorage, tasks) {
  getStorage().setItem(TASK_STORAGE_KEY, JSON.stringify(tasks));
}
