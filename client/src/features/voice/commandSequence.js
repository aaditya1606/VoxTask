import { createTask, setTaskCompletion } from "../tasks/taskModel.js";
import { findCommandTasks } from "./voiceCommands.js";

export function planCommandSequence(commands, originalTasks, editingId) {
  let tasks = originalTasks;
  let filter = "all";
  let lastDeletion;
  const descriptions = [];
  const deletions = [];
  const renamedIds = new Set();
  const originalIds = new Set(originalTasks.map(({ id }) => id));

  for (const [index, command] of commands.entries()) {
    const fail = (reason) => ({ error: `Step ${index + 1}: ${reason} No steps were applied.` });
    if (command.intent === "show_tasks") {
      filter = command.filter;
      descriptions.push(`Show ${filter} tasks`);
      continue;
    }
    filter = "all";
    if (command.intent === "add_task") {
      tasks = [createTask(command.taskTitle), ...tasks];
      descriptions.push(`Add “${command.taskTitle}”`);
      continue;
    }
    if (!["complete_task", "reopen_task", "rename_task", "delete_task"].includes(command.intent)) {
      return fail("Use a complete task command after each “then”.");
    }

    const matches = findCommandTasks(command, tasks);
    if (matches.length !== 1) {
      return fail(matches.length
        ? `More than one task matches “${command.taskTitle}”.`
        : `Couldn’t find “${command.taskTitle}”.`);
    }
    const task = matches[0];
    switch (command.intent) {
      case "complete_task":
      case "reopen_task": {
        const complete = command.intent === "complete_task";
        tasks = setTaskCompletion(tasks, task.id, complete);
        descriptions.push(`${complete ? "Complete" : "Reopen"} “${task.title}”`);
        break;
      }
      case "rename_task":
        if (task.id === editingId) return fail("Save or cancel the open edit before renaming that task.");
        tasks = tasks.map((item) => item.id === task.id ? { ...item, title: command.newTitle } : item);
        renamedIds.add(task.id);
        descriptions.push(`Rename “${task.title}” to “${command.newTitle}”`);
        break;
      case "delete_task": {
        if (originalIds.has(task.id)) lastDeletion = { task, index: tasks.indexOf(task) };
        tasks = tasks.filter((item) => item.id !== task.id);
        deletions.push(task.id);
        descriptions.push(`Delete “${task.title}”`);
        break;
      }
    }
  }
  return { originalTasks, tasks, filter, descriptions, deletions, lastDeletion, renamedIds };
}
