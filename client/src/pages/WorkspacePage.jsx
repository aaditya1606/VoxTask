import { useState } from "react";
import { NavLink, Outlet, useMatch } from "react-router";
import { DateStrip, TimeRail } from "../components/BoardCalendar.jsx";
import TaskForm from "../components/TaskForm.jsx";
import TaskProgress from "../components/TaskProgress.jsx";
import TaskReminders from "../components/TaskReminders.jsx";
import VoiceControls from "../components/VoiceControls.jsx";
import {
  boardDate, boardRangeEnd, deleteCardKeepingTasks, localDateKey, renameBoardCard,
} from "../features/board/boardModel.js";
import { useBoardCards } from "../features/board/useBoardCards.js";
import { taskDetails, taskSubtasks } from "../features/tasks/taskModel.js";
import { normalizeRepeat } from "../features/tasks/taskRecurrence.js";
import { nextReminderAfter, normalizeReminderRepeat, parseReminderInput } from "../features/tasks/taskReminders.js";
import { useTasks } from "../features/tasks/useTasks.js";
import { useSpeechRecognition } from "../features/voice/useSpeechRecognition.js";
import { planCommandSequence } from "../features/voice/commandSequence.js";
import { detectVoiceCommand, findCommandTasks, getBestVoiceCommand } from "../features/voice/voiceCommands.js";
import { isLocalDateKey } from "../lib/localDate.js";

const displayDate = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

function BrandMark() {
  return <span className="brand-icon" aria-hidden="true"><span /><span /><span /><span /><span /></span>;
}

function readTaskDetails(data, fallbackPriority, previousReminder) {
  const details = taskDetails(data.get("priority"), data.get("dueDate"), fallbackPriority);
  const reminder = parseReminderInput(data.get("reminderAt"), previousReminder);
  if (reminder === null) return null;
  return {
    ...details,
    repeat: normalizeRepeat(data.get("repeat"), details.dueDate),
    reminderAt: reminder || undefined,
    reminderRepeat: reminder ? normalizeReminderRepeat(data.get("reminderRepeat")) : undefined,
  };
}

const invalidReminderMessage = "Choose a valid reminder date and time in your local time zone.";

export default function WorkspacePage({ storage, accountPanel, taskAssistant, chatAssistant, agendaAssistant, analyticsAssistant }) {
  const {
    tasks, storageWarning, getTasks, addTask, editTask, completeTask, deleteTask, restoreTask, saveTaskList,
  } = useTasks(storage);
  const boardCards = useBoardCards(storage);
  const [newTask, setNewTask] = useState("");
  const [message, setMessage] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [taskFilters, setTaskFilters] = useState({ priority: "", due: "" });
  const [taskSort, setTaskSort] = useState("default");
  const [searchQuery, setSearchQuery] = useState("");
  const [taskMoveMessage, setTaskMoveMessage] = useState("");
  const [editingTask, setEditingTask] = useState(null);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [pendingSequence, setPendingSequence] = useState(null);
  const [question, setQuestion] = useState("");
  const [deletedTask, setDeletedTask] = useState(null);
  const [formCategory, setFormCategory] = useState(null);
  const [date, setDate] = useState(() => localDateKey(new Date()));
  const [stripStart, setStripStart] = useState(date);
  const [hour, setHour] = useState("");
  const {
    status, captureTarget, voiceMessage, setVoiceMessage, questionVoiceMessage, setQuestionVoiceMessage, toggleVoice,
  } = useSpeechRecognition(handleSpeechResult);
  const isBoard = Boolean(useMatch({ path: "/", end: true }));
  const isAgenda = Boolean(useMatch("/agenda"));
  const isAnalytics = Boolean(useMatch("/analytics"));
  const showCalendar = isBoard || isAgenda;
  const cardNames = [...new Set([
    "General", ...boardCards.cards.map((card) => card.name), ...tasks.map((task) => task.category),
  ])];

  function selectDate(day) {
    if (!isLocalDateKey(day)) return;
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
    const details = readTaskDetails(new FormData(event.currentTarget));
    if (!details) {
      setMessage(invalidReminderMessage);
      return;
    }
    addToList(title, formCategory, details);
    closeTaskForm();
    setVoiceMessage("");
  }

  function removeFromList(id) {
    const removed = deleteTask(id);
    if (removed) setDeletedTask(removed);
    setEditingTask((current) => current?.id === id ? null : current);
    setPendingDeletion((current) => current?.id === id ? null : current);
  }

  function undoTaskDeletion() {
    if (restoreTask(deletedTask)) {
      setTaskMoveMessage(`Restored “${deletedTask.task.title}”.`);
    }
    setDeletedTask(null);
  }

  function deleteBoardCard(name) {
    const result = deleteCardKeepingTasks(name, getTasks(), {
      saveTaskList,
      removeCard: boardCards.removeCard,
    });
    if (result.status === "deleted" && formCategory === name) setFormCategory(result.destination);
    if (result.status === "deleted" && deletedTask?.task.category === name) {
      setDeletedTask({ ...deletedTask, task: { ...deletedTask.task, category: result.destination } });
    }
    return result;
  }

  function renameCard(name, newName) {
    const result = renameBoardCard(name, newName, getTasks(), boardCards.cards, {
      saveTaskList,
      saveCardList: boardCards.saveCardList,
    });
    if (result === "renamed" && formCategory === name) setFormCategory(newName);
    if (result === "renamed" && deletedTask?.task.category === name) {
      setDeletedTask({ ...deletedTask, task: { ...deletedTask.task, category: newName } });
    }
    return result;
  }

  function handleMatchingCommand(command, transcript, currentTasks, report, source) {
    const matches = findCommandTasks(command, currentTasks);
    if (matches.length === 0) {
      report(source === "voice"
        ? `I heard “${transcript}” but couldn't find that task. Try saying its full title.`
        : `Couldn't find “${command.taskTitle}”. Try typing its full task title.`);
      return false;
    }
    if (matches.length > 1) {
      const verb = source === "voice" ? "say" : "type";
      report(`More than one task matches "${command.taskTitle}". Please ${verb} the full, unique task title.`);
      return false;
    }

    const task = matches[0];
    if (command.intent === "delete_task") {
      setPendingDeletion({ id: task.id, title: task.title, source });
      report("");
      return true;
    }

    if (command.intent === "rename_task") {
      if (editingTask?.id === task.id) {
        report("Save or cancel the open task edit before renaming it by command.");
        return false;
      }
      editTask(task.id, () => ({ title: command.newTitle }));
      setActiveFilter("all");
      report(`Renamed “${task.title}” to “${command.newTitle}”.`);
      return true;
    }

    setActiveFilter("all");
    const completed = command.intent === "complete_task";
    if (task.completed === completed) {
      report(`"${task.title}" is already ${completed ? "completed" : "pending"}.`);
      return true;
    }
    completeTask(task.id, completed);
    report(`Successfully ${completed ? "completed" : "reopened"}: ${task.title}`);
    return true;
  }

  function applyCommandSequence(plan, report) {
    if (getTasks() !== plan.originalTasks || plan.renamedIds.has(editingTask?.id)) {
      report("The workspace changed. Run the sequence again to review the current tasks.");
      return false;
    }
    if (plan.tasks !== plan.originalTasks && !saveTaskList(plan.tasks)) {
      report("Couldn’t save the sequence. No steps were applied.");
      return false;
    }
    if (plan.lastDeletion) setDeletedTask(plan.lastDeletion);
    if (plan.deletions.includes(editingTask?.id)) setEditingTask(null);
    setActiveFilter(plan.filter);
    report(`Applied ${plan.descriptions.length} steps.`);
    return true;
  }

  function handleCommandSequence(commands, currentTasks, report) {
    const plan = planCommandSequence(commands, currentTasks, editingTask?.id);
    if (plan.error) {
      report(plan.error);
      return false;
    }
    if (plan.deletions.length) {
      setPendingSequence(plan);
      report("");
      return true;
    }
    return applyCommandSequence(plan, report);
  }

  function handleSpeechResult(result, report, target) {
    if (target === "question") {
      const text = Array.from(result || []).find((option) => option?.transcript?.trim())?.transcript.trim();
      if (!text) {
        report("No clear speech detected. Try again or type your question.");
        return;
      }
      setQuestion(text);
      report("Question captured. Review it before sending.");
      return;
    }
    const currentTasks = getTasks();
    const { command, transcript } = getBestVoiceCommand(result, currentTasks);
    if (!transcript) {
      report("No clear speech detected. Please try again.");
      return;
    }
    runCommand(command, transcript, currentTasks, report, "voice");
  }

  function handleTypedCommand(text) {
    return runCommand(detectVoiceCommand(text), text, getTasks(), setVoiceMessage, "typed");
  }

  function runCommand(command, transcript, currentTasks, report, source) {
    const isVoice = source === "voice";
    setMessage("");
    setPendingDeletion(null);
    setPendingSequence(null);
    switch (command.intent) {
      case "sequence":
        return handleCommandSequence(command.steps, currentTasks, report);
      case "add_task":
        addToList(command.taskTitle);
        report(`Task added successfully: ${command.taskTitle}`);
        return true;
      case "complete_task":
      case "delete_task":
      case "reopen_task":
      case "rename_task":
        return handleMatchingCommand(command, transcript, currentTasks, report, source);
      case "show_tasks":
        setActiveFilter(command.filter);
        report(`Showing ${command.filter} tasks.`);
        return true;
      case "add_task_missing_title":
        report(isVoice ? "Please say the task title after the add-task command." : "Type a title after “Add task”.");
        return false;
      case "complete_task_missing_title":
        report(isVoice ? `I heard “${transcript}”. Try “Complete” followed by the full task title.`
          : "Type the full task title after “Complete”.");
        return false;
      case "delete_task_missing_title":
        report(isVoice ? `I heard “${transcript}”. Try “Delete” followed by the full task title.`
          : "Type the full task title after “Delete”.");
        return false;
      case "reopen_task_missing_title":
        report(isVoice ? "Say the full task title after “Reopen”." : "Type the full task title after “Reopen”.");
        return false;
      case "rename_task_missing_title":
        report(isVoice ? "Say “Rename [old title] to [new title]”."
          : 'Try Rename "old title" to "new title".');
        return false;
      default:
        if (!isVoice) {
          report("Try “Add task [title]”, “Complete [title]”, “Reopen [title]”, or “Rename [old title] to [new title]”.");
          return false;
        }
        if (!formCategory) openTaskForm();
        setNewTask(transcript);
        report(`I heard “${transcript}”. You can use it as a task title or try “Complete [title]” or “Delete [title]”.`);
        return false;
    }
  }

  function confirmCommandDeletion() {
    if (!pendingDeletion) return;
    const target = getTasks().find((task) => task.id === pendingDeletion.id);
    if (!target || target.title !== pendingDeletion.title) {
      setPendingDeletion(null);
      const verb = pendingDeletion.source === "voice" ? "say" : "type";
      setVoiceMessage(`That task changed. Please ${verb} the delete command again.`);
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
      const details = readTaskDetails(data, current.priority, current.reminderAt);
      if (!details) {
        setTaskMoveMessage(invalidReminderMessage);
        return;
      }
      editTask(current.id, () => ({
        title,
        category,
        ...details,
        repeatDay: details.repeat === current.repeat && details.dueDate === current.dueDate
          ? current.repeatDay : undefined,
      }));
      if (category !== current.category) setTaskMoveMessage(`Moved “${title}” to ${category || "the unnamed card"}.`);
    }
    setEditingTask(null);
  }

  function dismissReminder({ id, reminderAt }) {
    const currentTasks = getTasks();
    const target = currentTasks.find((task) => task.id === id && task.reminderAt === reminderAt);
    if (!target) return;
    const now = Date.now();
    if (Date.parse(reminderAt) > now) return;
    const next = nextReminderAfter(reminderAt, target.reminderRepeat, now);
    const saved = saveTaskList(currentTasks.map((task) => task === target
      ? { ...task, reminderAt: next, reminderRepeat: next ? target.reminderRepeat : undefined }
      : task,
    ));
    if (!saved) {
      setTaskMoveMessage("Couldn’t dismiss the reminder. Try again.");
      return;
    }
    setTaskMoveMessage(next ? "Reminder dismissed. The next reminder is scheduled." : "Reminder dismissed.");
  }

  function toggleWorkspaceVoice() {
    if (captureTarget === "question") return;
    if (status === "idle") {
      setPendingDeletion(null);
      setPendingSequence(null);
    }
    toggleVoice();
  }

  const taskListProps = {
    activeFilter,
    taskAssistant,
    cardNames,
    editingTask,
    onToggle: (id) => {
      const task = getTasks().find((item) => item.id === id);
      if (task) completeTask(id, !task.completed);
    },
    onEdit: (task) => {
      setTaskMoveMessage("");
      setEditingTask({ id: task.id, title: task.title });
    },
    onEditChange: (title) => setEditingTask((current) => ({ ...current, title })),
    onSave: saveEdit,
    onCancel: () => setEditingTask(null),
    onDelete: removeFromList,
    onSubtasksChange: (id, update) => editTask(id, (task) => ({ subtasks: update(taskSubtasks(task)) })),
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
          <NavLink to="/agenda">Agenda</NavLink>
          <NavLink to="/analytics">Analytics</NavLink>
          <button
            type="button"
            aria-controls="voice-assistant"
            aria-pressed={captureTarget === "command"}
            disabled={status === "stopping" || captureTarget === "question"}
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
            <h1>{isBoard ? "My tasks" : isAgenda ? "Agenda" : isAnalytics ? "Analytics" : "All tasks"}</h1>
            {showCalendar && (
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
        {accountPanel}
        {isAnalytics && <Outlet context={{ tasks, analyticsAssistant }} />}
        {isBoard && <DateStrip start={stripStart} selected={date} onSelect={selectDate} />}
        <div className="workspace-overview">
          <VoiceControls
            chatAssistant={chatAssistant}
            chatQuestion={question}
            onChatQuestionChange={(value) => {
              setQuestion(value);
              setQuestionVoiceMessage("");
            }}
            captureTarget={captureTarget}
            questionVoiceMessage={questionVoiceMessage}
            onToggleQuestionVoice={() => toggleVoice("question")}
            status={status}
            message={voiceMessage}
            onToggle={toggleWorkspaceVoice}
            onCommand={handleTypedCommand}
            pendingDeletion={pendingDeletion}
            pendingSequence={pendingSequence}
            onConfirmSequence={() => {
              applyCommandSequence(pendingSequence, setVoiceMessage);
              setPendingSequence(null);
            }}
            onCancelSequence={() => {
              setPendingSequence(null);
              setVoiceMessage("Sequence canceled. No steps were applied.");
            }}
            onConfirm={confirmCommandDeletion}
            onCancel={() => {
              setPendingDeletion(null);
              setVoiceMessage(pendingDeletion.source === "voice" ? "Voice deletion canceled." : "Deletion canceled.");
            }}
          />
          <TaskProgress tasks={tasks} />
        </div>
        <TaskReminders tasks={tasks} onDismiss={dismissReminder} />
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
        {!isAnalytics && <section className="task-search" role="search" aria-label="Task search">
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
        </section>}
        {taskMoveMessage && <p className="board-message" role="status">{taskMoveMessage}</p>}
        {deletedTask && (
          <div className="task-undo">
            <span role="status">Deleted “{deletedTask.task.title}”.</span>
            <button type="button" className="secondary-button" onClick={undoTaskDeletion}>Undo</button>
            <button type="button" className="secondary-button" onClick={() => setDeletedTask(null)}>Dismiss</button>
          </div>
        )}
        {isBoard && activeFilter !== "all" && (
          <button type="button" className="secondary-button clear-filter" onClick={() => setActiveFilter("all")}>
            Clear {activeFilter} filter
          </button>
        )}
        {!isAnalytics && <Outlet context={{
          agendaAssistant,
          tasks, date, hour, boardCards, taskListProps, searchQuery, setActiveFilter, taskSort, setTaskSort,
          taskFilters, setTaskFilters, openTaskForm, deleteBoardCard, renameCard, selectDate,
          viewSchedule: (day, time) => {
            selectDate(day);
            setHour(time);
          },
        }} />}
      </main>
    </div>
  );
}
