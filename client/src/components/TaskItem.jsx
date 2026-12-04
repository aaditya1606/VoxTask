export default function TaskItem({ task, editingTask, onToggle, onEdit, onEditChange, onSave, onCancel, onDelete }) {
  const editing = editingTask?.id === task.id;
  return (
    <div className="task-item">
      <button
        type="button"
        className={`task-checkbox ${task.completed ? "checked" : ""}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? `Mark ${task.title} as pending` : `Mark ${task.title} as completed`}
      >
        {task.completed ? "✓" : ""}
      </button>
      <div className="task-details">
        {editing ? (
          <form className="edit-task-form" onSubmit={onSave}>
            <input
              type="text"
              name="title"
              className="edit-task-input"
              aria-label={`Edit title for ${task.title}`}
              value={editingTask.title}
              onChange={(event) => onEditChange(event.target.value)}
              autoFocus
              required
            />
            <button type="submit" className="save-edit-button">Save</button>
            <button type="button" className="cancel-edit-button" onClick={onCancel}>Cancel</button>
          </form>
        ) : (
          <>
            <p className={task.completed ? "completed-text" : ""}>{task.title}</p>
            <span>{task.category}</span>
          </>
        )}
      </div>
      <span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span>
      {!editing && (
        <div className="task-actions">
          <button
            type="button"
            className="edit-button"
            onClick={() => onEdit(task)}
            aria-label={`Edit ${task.title}`}
          >
            Edit
          </button>
          <button
            type="button"
            className="delete-button"
            onClick={() => onDelete(task.id)}
            aria-label={`Delete ${task.title}`}
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
