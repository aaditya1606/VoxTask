import { useRef, useState } from "react";
import { createTask, setTaskCompletion } from "./taskModel.js";
import { loadTasks, saveTasks } from "./taskStorage.js";

const getStorage = () => window.localStorage;

export function useTasks(storage) {
  const resolveStorage = storage ? () => storage : getStorage;
  const [initial] = useState(() => loadTasks(resolveStorage));
  const [tasks, setTasks] = useState(initial.tasks);
  const [writeError, setWriteError] = useState("");
  const latestTasks = useRef(initial.tasks);

  function getTasks() {
    return latestTasks.current;
  }

  function persistTasks(nextTasks) {
    if (initial.warning) return false;
    try {
      saveTasks(resolveStorage, nextTasks);
      setWriteError("");
      return true;
    } catch {
      setWriteError("Changes could not be saved in this browser. Keep this tab open to retain them.");
      return false;
    }
  }

  function applyTasks(nextTasks) {
    latestTasks.current = nextTasks;
    setTasks(nextTasks);
  }

  function updateTasks(update) {
    const nextTasks = update(latestTasks.current);
    applyTasks(nextTasks);
    persistTasks(nextTasks);
  }

  function saveTaskList(nextTasks) {
    if (!persistTasks(nextTasks)) return false;
    applyTasks(nextTasks);
    return true;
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

  function completeTask(id, completed) {
    updateTasks((current) => setTaskCompletion(current, id, completed));
  }

  function deleteTask(id) {
    const index = latestTasks.current.findIndex((task) => task.id === id);
    if (index === -1) return null;
    const task = latestTasks.current[index];
    updateTasks((current) => current.filter((item) => item.id !== id));
    return { task, index };
  }

  function restoreTask({ task, index }) {
    if (latestTasks.current.some((item) => item.id === task.id)) return false;
    updateTasks((current) => [...current.slice(0, index), task, ...current.slice(index)]);
    return true;
  }

  return {
    tasks, storageWarning: initial.warning || writeError, getTasks, addTask, editTask, completeTask,
    deleteTask, restoreTask, saveTaskList,
  };
}
