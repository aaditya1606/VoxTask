import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router";
import TaskList from "../components/TaskList.jsx";
import {
  boardGroups, boardHours, cardDeletionDestination, cardIsVisible,
} from "../features/board/boardModel.js";
import { filterTasks } from "../features/tasks/taskModel.js";

function CardSchedule({ card, onSave }) {
  const hourLabel = boardHours.find(([hour]) => hour === card.hour)?.[1];

  function submitSchedule(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    onSave({ name: card.name, date: values.get("date"), hour: values.get("hour") });
    form.closest("details").open = false;
  }

  return (
    <details className="card-schedule">
      <summary aria-label={`Schedule ${card.name}`}>
        {card.date ? `${card.date.slice(5).replace("-", "/")} ` : ""}{hourLabel || (card.date ? "" : "Schedule")}
      </summary>
      <form onSubmit={submitSchedule}>
        <label>Date <input name="date" type="date" max="9999-12-31" defaultValue={card.date} /></label>
        <label>
          Time
          <select name="hour" aria-label="Card time" defaultValue={card.hour}>
            <option value="">Any time</option>
            {boardHours.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button type="submit" className="add-button">Save schedule</button>
      </form>
    </details>
  );
}

function BoardCard({ card, taskListProps, onSchedule, onAddTask, onDelete, onRename }) {
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState("");

  function submitRename(event) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name) {
      setRenameError("Enter a card name.");
      return;
    }
    const result = onRename(card.name, name);
    if (result === "renamed") setRenaming(false);
    else if (result === "duplicate") setRenameError("A card with that name already exists.");
    else if (result === "tasks-renamed") setRenameError(`Tasks moved to ${name}. Please try renaming the remaining card again.`);
    else setRenameError("Couldn't save the card name. Please try again.");
  }

  return (
    <article className="board-card">
      <div className="board-card-content">
        <div className="board-card-heading">
          <h2>{card.name}</h2>
          <CardSchedule card={card} onSave={onSchedule} />
        </div>
        {renaming && (
          <form className="rename-card-form" onSubmit={submitRename}>
            <input name="name" aria-label="New card name" defaultValue={card.name} autoFocus required />
            <button type="submit" className="add-button">Save</button>
            <button type="button" className="secondary-button" onClick={() => setRenaming(false)}>Cancel</button>
            {renameError && <p className="input-message" role="alert">{renameError}</p>}
          </form>
        )}
        <TaskList
          {...taskListProps}
          tasks={card.visibleTasks}
          hasTasks={card.tasks.length > 0}
          compact
          emptyMessage={card.tasks.length ? undefined : "No tasks in this card."}
        />
      </div>
      <div className="board-card-footer">
        <button
          type="button"
          className="card-add-task"
          onClick={() => onAddTask(card.name)}
          aria-label={`Add task to ${card.name}`}
        >
          + Add task
        </button>
        <button
          type="button"
          className="card-secondary"
          aria-label={`Rename card ${card.name}`}
          onClick={() => {
            setRenameError("");
            setRenaming(true);
          }}
        >
          Rename
        </button>
        <button type="button" className="card-secondary" onClick={() => onDelete(card.name)} aria-label={`Delete card ${card.name}`}>
          Delete card
        </button>
      </div>
    </article>
  );
}

function DeleteCardDialog({ card, error, onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const count = card.tasks.length;
  const destination = cardDeletionDestination(card.name);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="card-delete-dialog"
      aria-labelledby="card-delete-title"
      aria-describedby="card-delete-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="card-delete-title">Delete {card.name}?</h2>
      <p id="card-delete-description">
        {count
          ? `Move ${count} ${count === 1 ? "task" : "tasks"} to ${destination} and remove this card and its schedule.`
          : "Remove this empty card and its schedule."}
      </p>
      {error && <p className="input-message" role="alert">{error}</p>}
      <div className="card-delete-actions">
        <button type="button" className="secondary-button" onClick={onCancel} autoFocus>Cancel</button>
        <button type="button" className="confirm-card-delete" onClick={onConfirm}>Delete card</button>
      </div>
    </dialog>
  );
}

export default function BoardView() {
  const {
    tasks, taskListProps, date, hour, boardCards, searchQuery, openTaskForm, viewSchedule, deleteBoardCard, renameCard,
  } = useOutletContext();
  const { cards, saveCard, warning } = boardCards;
  const [addingCard, setAddingCard] = useState(false);
  const [cardError, setCardError] = useState("");
  const [pendingCardName, setPendingCardName] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [cardMessage, setCardMessage] = useState("");
  const groups = boardGroups(tasks, cards);
  const pendingCard = groups.find((card) => card.name === pendingCardName);
  const searching = Boolean(searchQuery.trim());
  const visibleCards = groups
    .filter((card) => cardIsVisible(card, date, hour))
    .map((card) => ({
      ...card,
      visibleTasks: filterTasks(card.tasks, taskListProps.activeFilter, searchQuery),
    }))
    .filter((card) => !searching || card.visibleTasks.length);
  const columns = [[], [], []];
  visibleCards.forEach((card, index) => columns[index % columns.length].push(card));

  function submitCard(event) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (!name || groups.some((card) => card.name.toLowerCase() === name.toLowerCase())) {
      setCardError(name ? "A card with that name already exists." : "Enter a card name.");
      return;
    }
    saveCard({ name, date: "", hour: "" });
    setAddingCard(false);
  }

  function scheduleCard(card) {
    saveCard(card);
    viewSchedule(card.date || date, card.hour);
  }

  function confirmCardDeletion() {
    const { status, destination, taskCount } = deleteBoardCard(pendingCardName);
    if (status === "deleted") {
      const moved = taskCount ? ` Moved ${taskCount} ${taskCount === 1 ? "task" : "tasks"} to ${destination}.` : "";
      setCardMessage(`Deleted ${pendingCardName}.${moved}`);
      setPendingCardName(null);
      requestAnimationFrame(() => document.getElementById("task-board")?.focus());
      return;
    }
    if (status === "move-failed") setDeleteError("Couldn't save the task move. Please try again.");
    else if (status === "tasks-moved") setDeleteError(`Tasks moved to ${destination}. Try deleting the remaining card again.`);
    else setDeleteError("Couldn't save the card deletion. Please try again.");
  }

  return (
    <section id="task-board" className="board-section" aria-label="Task board" tabIndex={-1}>
      {warning && <p className="input-message" role="alert">{warning}</p>}
      {cardMessage && <p className="board-message" role="status">{cardMessage}</p>}
      {visibleCards.length === 0 && (
        <p className="empty-state" role="status">
          {searching ? "No tasks match your search in this board view." : "No cards for this date and time."}
          {searching && filterTasks(tasks, taskListProps.activeFilter, searchQuery).length > 0 && (
            <> <Link to="/tasks">Search all tasks</Link></>
          )}
        </p>
      )}
      <div className="board-cards">
        {columns.map((column, index) => (
          <div className="board-column" key={index}>
            {column.map((card) => (
              <BoardCard
                key={card.name}
                card={card}
                taskListProps={taskListProps}
                onSchedule={scheduleCard}
                onAddTask={openTaskForm}
                onRename={renameCard}
                onDelete={(name) => {
                  setPendingCardName(name);
                  setDeleteError("");
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {addingCard ? (
        <form className="add-card-form" onSubmit={submitCard}>
          <input
            name="name"
            aria-label="Card name"
            placeholder="Card name"
            required
            autoFocus
            onChange={() => setCardError("")}
          />
          <button type="submit" className="add-button">Create card</button>
          <button type="button" className="secondary-button" onClick={() => setAddingCard(false)}>Cancel</button>
          {cardError && <p role="alert" className="input-message">{cardError}</p>}
        </form>
      ) : (
        <button type="button" className="secondary-button add-card-button" onClick={() => {
          setCardError("");
          setAddingCard(true);
        }}>+ Add card</button>
      )}
      {pendingCard && (
        <DeleteCardDialog
          card={pendingCard}
          error={deleteError}
          onCancel={() => setPendingCardName(null)}
          onConfirm={confirmCardDeletion}
        />
      )}
    </section>
  );
}
