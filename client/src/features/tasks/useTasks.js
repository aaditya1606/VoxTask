import { useRef, useState } from "react";
import { createTask } from "./taskModel.js";
import { loadTasks, saveTasks } from "./taskStorage.js";

const getStorage = () => window.localStorage;

export function useTasks() {
  const [initial] = useState(() => loadTasks(getStorage));
  const [tasks, setTasks] = useState(initial.tasks);
  const [writeError, setWriteError] = useState("");
  const latestTasks = useRef(initial.tasks);

  function getTasks() {
    return latestTasks.current;
  }

  function updateTasks(update) {
    const nextTasks = update(latestTasks.current);
    latestTasks.current = nextTasks;
    setTasks(nextTasks);

    if (initial.warning) return;
    try {
      saveTasks(getStorage, nextTasks);
      setWriteError("");
    } catch {
      setWriteError("Changes could not be saved in this browser. Keep this tab open to retain them.");
    }
  }

  function addTask(title, category, details) {
    const task = createTask(title, category, details);
    updateTasks((current) => [task, ...current]);
  }

  function editTask(id, update) {
    updateTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, ...update(task) } : task)),
    );
  }

  function deleteTask(id) {
    updateTasks((current) => current.filter((task) => task.id !== id));
  }

  return { tasks, storageWarning: initial.warning || writeError, getTasks, addTask, editTask, deleteTask };
}
