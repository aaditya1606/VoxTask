import { useState } from "react";
import { NavLink, Outlet, useMatch } from "react-router";
import { DateStrip, TimeRail } from "../components/BoardCalendar.jsx";
import TaskForm from "../components/TaskForm.jsx";
import TaskProgress from "../components/TaskProgress.jsx";
import VoiceControls from "../components/VoiceControls.jsx";
import { boardDate, boardRangeEnd, deleteCardKeepingTasks, localDateKey } from "../features/board/boardModel.js";
import { useBoardCards } from "../features/board/useBoardCards.js";
import { taskDetails } from "../features/tasks/taskModel.js";
import { useTasks } from "../features/tasks/useTasks.js";
import { useSpeechRecognition } from "../features/voice/useSpeechRecognition.js";
import { findMatchingTasks, getBestVoiceCommand } from "../features/voice/voiceCommands.js";

const displayDate = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

function BrandMark() {
  return <span className="brand-icon" aria-hidden="true"><span /><span /><span /><span /><span /></span>;
}

function readTaskDetails(data, fallbackPriority) {
  return taskDetails(data.get("priority"), data.get("dueDate"), fallbackPriority);
}

export default function WorkspacePage() {
  const { tasks, storageWarning, getTasks, addTask, editTask, deleteTask, saveTaskList } = useTasks();
  const boardCards = useBoardCards();
  const [newTask, setNewTask] = useState("");
  const [message, setMessage] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [taskFilters, setTaskFilters] = useState({ priority: "", due: "" });
  const [taskSort, setTaskSort] = useState("default");
  const [searchQuery, setSearchQuery] = useState("");
  const [taskMoveMessage, setTaskMoveMessage] = useState("");
  const [editingTask, setEditingTask] = useState(null);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [formCategory, setFormCategory] = useState(null);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [stripStart, setStripStart] = useState(date);
  const [hour, setHour] = useState("");
  const { status, voiceMessage, setVoiceMessage, toggleVoice } = useSpeechRecognition(handleVoiceCommand);
  const isBoard = Boolean(useMatch({ path: "/", end: true }));
  const cardNames = [...new Set([
    "General", ...boardCards.cards.map((card) => card.name), ...tasks.map((task) => task.category),
  ])];

  function selectDate(day) {
    if (!day) return;
    setDate(day);
    const lastDay = localDateKey(boardRangeEnd(stripStart));
    if (day < stripStart || day > lastDay) setStripStart(day);
  }

  function openTaskForm(category = "General") {
    setFormCategory(category);
    setMessage("");
    setTaskMoveMessage("");
    document.getElementById("task-entry-title")?.focus();
  }

  function closeTaskForm() {
    setFormCategory(null);
    setNewTask("");
    setMessage("");
    document.getElementById("workspace-add-task")?.focus();
  }

  function addToList(title, category, details) {
    addTask(title, category, details);
    setNewTask("");
    setMessage("");
    setActiveFilter("all");
  }

  function submitTask(event) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) {
      setMessage("Please enter a task first.");
      return;
    }
    addToList(title, formCategory, readTaskDetails(new FormData(event.currentTarget)));
    closeTaskForm();
    setVoiceMessage("");
  }

  function removeFromList(id) {
    deleteTask(id);
    setEditingTask((current) => current?.id === id ? null : current);
    setPendingDeletion((current) => current?.id === id ? null : current);
  }

  function deleteBoardCard(name) {
    const result = deleteCardKeepingTasks(name, getTasks(), {
      saveTaskList,
      removeCard: boardCards.removeCard,
    });
    if (result.status === "deleted" && formCategory === name) setFormCategory(result.destination);
    return result;
  }

  function handleMatchingCommand(command, transcript, currentTasks, report) {
    const matches = findMatchingTasks(command.taskTitle, currentTasks);
    if (matches.length === 0) {
      report(`I heard “${transcript}” but couldn't find that task. Try saying its full title.`);
      return;
    }
    if (matches.length > 1) {
      report(`More than one task matches "${command.taskTitle}". Please say the full, unique task title.`);
      return;
    }

    const task = matches[0];
    if (command.intent === "delete_task") {
      setPendingDeletion({ id: task.id, title: task.title });
      report("");
      return;
    }

    setActiveFilter("all");
    if (task.completed) {
      report(`"${task.title}" is already completed.`);
      return;
    }
    editTask(task.id, () => ({ completed: true }));
    report(`Successfully completed: ${task.title}`);
  }

  function handleVoiceCommand(result, report) {
    const currentTasks = getTasks();
    const { command, transcript } = getBestVoiceCommand(result, currentTasks);
    if (!transcript) {
      report("No clear speech detected. Please try again.");
      return;
    }
    setMessage("");
    setPendingDeletion(null);
    switch (command.intent) {
      case "add_task":
        addToList(command.taskTitle);
        report(`Task added successfully: ${command.taskTitle}`);
        break;
      case "complete_task":
      case "delete_task":
        handleMatchingCommand(command, transcript, currentTasks, report);
        break;
      case "show_tasks":
        setActiveFilter(command.filter);
        report(`Showing ${command.filter} tasks.`);
        break;
      case "add_task_missing_title":
        report("Please say the task title after the add-task command.");
        break;
      case "complete_task_missing_title":
        report(`I heard “${transcript}”. Try “Complete” followed by the full task title.`);
        break;
      case "delete_task_missing_title":
        report(`I heard “${transcript}”. Try “Delete” followed by the full task title.`);
        break;
      default:
        if (!formCategory) openTaskForm();
        setNewTask(transcript);
        report(`I heard “${transcript}”. You can use it as a task title or try “Complete [title]” or “Delete [title]”.`);
    }
  }

  function confirmVoiceDeletion() {
    if (!pendingDeletion) return;
    const target = getTasks().find((task) => task.id === pendingDeletion.id);
    if (!target || target.title !== pendingDeletion.title) {
      setPendingDeletion(null);
      setVoiceMessage("That task changed. Please say the delete command again.");
      return;
    }
    removeFromList(target.id);
    setActiveFilter("all");
    setMessage("");
    setVoiceMessage(`Successfully deleted: ${target.title}`);
  }

  function saveEdit(event) {
    event.preventDefault();
    const title = editingTask.title.trim();
    if (!title) return;
    const data = new FormData(event.currentTarget);
    const current = getTasks().find((task) => task.id === editingTask.id);
    if (current) {
      const requestedCard = data.get("category");
      const category = cardNames.includes(requestedCard) ? requestedCard : current.category;
      editTask(current.id, () => ({
        title,
        category,
        ...readTaskDetails(data, current.priority),
      }));
      if (category !== current.category) setTaskMoveMessage(`Moved “${title}” to ${category || "the unnamed card"}.`);
    }
    setEditingTask(null);
  }

  function toggleWorkspaceVoice() {
    if (status === "idle") setPendingDeletion(null);
    toggleVoice();
  }

  const taskListProps = {
    activeFilter,
    cardNames,
    editingTask,
    onToggle: (id) => editTask(id, (task) => ({ completed: !task.completed })),
    onEdit: (task) => {
      setTaskMoveMessage("");
      setEditingTask({ id: task.id, title: task.title });
    },
    onEditChange: (title) => setEditingTask((current) => ({ ...current, title })),
    onSave: saveEdit,
    onCancel: () => setEditingTask(null),
    onDelete: removeFromList,
  };

  return (
    <div className={`workspace ${isBoard ? "workspace--board" : "workspace--tasks"}`}>
      <aside className="workspace-navigation" aria-label="VoxTask">
        <NavLink to="/" className="workspace-brand" aria-label="VoxTask home">
          <BrandMark />
        </NavLink>
        <nav aria-label="Workspace">
          <NavLink to="/" end>Board</NavLink>
          <NavLink to="/tasks">Tasks</NavLink>
          <button
            type="button"
            aria-controls="voice-assistant"
            aria-pressed={status !== "idle"}
            disabled={status === "stopping"}
            onClick={() => {
              document.getElementById("voice-start")?.focus();
              toggleWorkspaceVoice();
            }}
          >
            Voice
          </button>
        </nav>
        <span className="workspace-monogram" aria-hidden="true">VT</span>
      </aside>
      {isBoard && <TimeRail hour={hour} onSelect={setHour} />}
      <main className="workspace-content">
        <header className="workspace-heading">
          <div>
            <div className="workspace-wordmark"><BrandMark /><span>VoxTask</span></div>
            <h1>{isBoard ? "My tasks" : "All tasks"}</h1>
            {isBoard && (
              <label className="workspace-date">
                <span aria-hidden="true">{displayDate.format(boardDate(date))}</span>
                <input
                  type="date"
                  aria-label="Board date"
                  max="9999-12-31"
                  value={date}
                  onChange={(event) => selectDate(event.target.value)}
                />
              </label>
            )}
          </div>
          <button id="workspace-add-task" type="button" className="add-button" onClick={() => openTaskForm()}>
            + Add task
          </button>
        </header>
        {isBoard && <DateStrip start={stripStart} selected={date} onSelect={selectDate} />}
        <div className="workspace-overview">
          <VoiceControls
            status={status}
            message={voiceMessage}
            onToggle={toggleWorkspaceVoice}
            pendingDeletion={pendingDeletion}
            onConfirm={confirmVoiceDeletion}
            onCancel={() => {
              setPendingDeletion(null);
              setVoiceMessage("Voice deletion canceled.");
            }}
          />
          <TaskProgress tasks={tasks} />
        </div>
        {storageWarning && <p className="input-message" role="alert">{storageWarning}</p>}
        {formCategory && (
          <TaskForm
            title={newTask}
            error={message}
            category={formCategory}
            onSubmit={submitTask}
            onCancel={closeTaskForm}
            onChange={(title) => {
              setNewTask(title);
              setMessage("");
              setVoiceMessage("");
            }}
          />
        )}
        <section className="task-search" role="search" aria-label="Task search">
          <label htmlFor="task-search">Search tasks</label>
          <input
            id="task-search"
            type="search"
            placeholder="Search by title or category"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
          {searchQuery && (
            <button type="button" className="secondary-button" onClick={() => {
              setSearchQuery("");
              document.getElementById("task-search")?.focus();
            }}>Clear search</button>
          )}
        </section>
        {taskMoveMessage && <p className="board-message" role="status">{taskMoveMessage}</p>}
        {isBoard && activeFilter !== "all" && (
          <button type="button" className="secondary-button clear-filter" onClick={() => setActiveFilter("all")}>
            Clear {activeFilter} filter
          </button>
        )}
        <Outlet context={{
          tasks, date, hour, boardCards, taskListProps, searchQuery, setActiveFilter, taskSort, setTaskSort,
          taskFilters, setTaskFilters, openTaskForm, deleteBoardCard,
          viewSchedule: (day, time) => {
            selectDate(day);
            setHour(time);
          },
        }} />
      </main>
    </div>
  );
}
