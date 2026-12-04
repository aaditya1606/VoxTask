import { useState } from "react";
import { Link, useOutletContext } from "react-router";
import TaskList from "../components/TaskList.jsx";
import {
  boardGroups, boardHours, cardIsVisible,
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
        <label>Date <input name="date" type="date" max="9999-12-21" defaultValue={card.date} /></label>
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

function BoardCard({ card, taskListProps, onSchedule, onAddTask }) {
  return (
    <article className="board-card">
      <div className="board-card-content">
        <div className="board-card-heading">
          <h2>{card.name}</h2>
          <CardSchedule card={card} onSave={onSchedule} />
        </div>
        <TaskList
          {...taskListProps}
          tasks={card.visibleTasks}
          hasTasks={card.tasks.length > 0}
          compact
          emptyMessage={card.tasks.length ? undefined : "No tasks in this card."}
        />
      </div>
      <button
        type="button"
        className="card-add-task"
        onClick={() => onAddTask(card.name)}
        aria-label={`Add task to ${card.name}`}
      >
        + Add task
      </button>
    </article>
  );
}

export default function BoardView() {
  const {
    tasks, taskListProps, date, hour, boardCards, searchQuery, openTaskForm, viewSchedule,
  } = useOutletContext();
  const { cards, saveCard, warning } = boardCards;
  const [addingCard, setAddingCard] = useState(false);
  const [cardError, setCardError] = useState("");
  const groups = boardGroups(tasks, cards);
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

  return (
    <section className="board-section" aria-label="Task board">
      {warning && <p className="input-message" role="alert">{warning}</p>}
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
    </section>
  );
}
