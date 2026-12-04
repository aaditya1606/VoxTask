import TaskDetailsFields from "./TaskDetailsFields.jsx";

export default function TaskForm({ title, error, category, onChange, onSubmit, onCancel }) {
  return (
    <div className="task-entry">
      {category !== "General" && <p className="form-card-name">Add task to {category}</p>}
      <form className="add-task" onSubmit={onSubmit}>
        <input
          id="task-entry-title"
          type="text"
          className="task-input"
          aria-label="New task title"
          aria-describedby={error ? "task-entry-error" : undefined}
          placeholder="Task title"
          value={title}
          autoFocus
          onChange={(event) => onChange(event.target.value)}
        />
        <TaskDetailsFields />
        <button type="submit" className="add-button">Add task</button>
        <button type="button" className="secondary-button" onClick={onCancel}>Cancel</button>
      </form>
      {error && <p id="task-entry-error" className="input-message" role="alert">{error}</p>}
    </div>
  );
}
