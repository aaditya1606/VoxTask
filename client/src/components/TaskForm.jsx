export default function TaskForm({ title, error, onChange, onSubmit }) {
  return (
    <div className="task-entry">
      <form className="add-task" onSubmit={onSubmit}>
        <div className="input-icon" aria-hidden="true">+</div>
        <input
          type="text"
          className="task-input"
          aria-label="New task title"
          aria-describedby={error ? "task-entry-error" : undefined}
          placeholder="Add a task manually..."
          value={title}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="submit" className="add-button">Add task</button>
      </form>
      {error && <p id="task-entry-error" className="input-message" role="alert">{error}</p>}
    </div>
  );
}
