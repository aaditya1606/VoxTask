import { useState } from "react";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskForm from "../components/TaskForm.jsx";
import TaskList from "../components/TaskList.jsx";
import VoiceControls from "../components/VoiceControls.jsx";
import { filterTasks } from "../features/tasks/taskModel.js";
import { useTasks } from "../features/tasks/useTasks.js";
import { useSpeechRecognition } from "../features/voice/useSpeechRecognition.js";
import { findMatchingTasks, getBestVoiceCommand } from "../features/voice/voiceCommands.js";

export default function WorkspacePage() {
  const { tasks, storageWarning, getTasks, addTask, editTask, deleteTask } = useTasks();
  const [newTask, setNewTask] = useState("");
  const [message, setMessage] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [editingTask, setEditingTask] = useState(null);
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const { status, voiceMessage, setVoiceMessage, toggleVoice } = useSpeechRecognition(handleVoiceCommand);
  const visibleTasks = filterTasks(tasks, activeFilter);

  function addToList(title) {
    addTask(title);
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
    addToList(title);
    setVoiceMessage("");
  }

  function removeFromList(id) {
    deleteTask(id);
    setEditingTask((current) => current?.id === id ? null : current);
    setPendingDeletion((current) => current?.id === id ? null : current);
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
    editTask(editingTask.id, () => ({ title }));
    setEditingTask(null);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true"><span /><span /><span /><span /><span /></div>
          <h2>VoxTask</h2>
        </div>
        <div className="profile">
          <span className="profile-dot" />
          <span>My Workspace</span>
        </div>
      </header>

      <main className="container">
        <section className="welcome">
          <div>
            <p className="eyebrow">YOUR PERSONAL TASK SPACE</p>
            <h1>Make space for what matters.</h1>
            <p className="subtitle">Organize your day, one task at a time.</p>
          </div>
          <div className="date-label"><span>✦</span> A fresh start</div>
        </section>

        <VoiceControls
          status={status}
          message={voiceMessage}
          onToggle={() => {
            if (status === "idle") setPendingDeletion(null);
            toggleVoice();
          }}
          pendingDeletion={pendingDeletion}
          onConfirm={confirmVoiceDeletion}
          onCancel={() => {
            setPendingDeletion(null);
            setVoiceMessage("Voice deletion canceled.");
          }}
        />

        {storageWarning && <p className="voice-message" role="alert">{storageWarning}</p>}
        <TaskForm
          title={newTask}
          error={message}
          onSubmit={submitTask}
          onChange={(title) => {
            setNewTask(title);
            setMessage("");
            setVoiceMessage("");
          }}
        />

        <section className="tasks-section">
          <div className="section-heading">
            <div>
              <h2>Your tasks</h2>
              <p>Keep track of the things that matter.</p>
            </div>
            <span className="task-count">
              {visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}
            </span>
          </div>
          <TaskFilters activeFilter={activeFilter} onChange={setActiveFilter} />
          <TaskList
            tasks={visibleTasks}
            hasTasks={tasks.length > 0}
            activeFilter={activeFilter}
            editingTask={editingTask}
            onToggle={(id) => editTask(id, (task) => ({ completed: !task.completed }))}
            onEdit={(task) => setEditingTask({ id: task.id, title: task.title })}
            onEditChange={(title) => setEditingTask((current) => ({ ...current, title }))}
            onSave={saveEdit}
            onCancel={() => setEditingTask(null)}
            onDelete={removeFromList}
          />
        </section>

        <footer className="footer">
          <p>A little progress every day adds up.</p>
          <span>Made with focus by VoxTask</span>
        </footer>
      </main>
    </div>
  );
}
