import { createSubtask, taskSubtasks } from "../features/tasks/taskModel.js";
import SubtaskSuggestions from "./SubtaskSuggestions.jsx";

export default function TaskSubtasks({ task, onUpdate, assistant }) {
  const subtasks = taskSubtasks(task);
  const done = subtasks.filter((item) => item.completed).length;

  function addSubtask(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("subtask")).trim();
    if (!title) return;
    const subtask = createSubtask(title);
    onUpdate(task.id, (current) => [...current, subtask]);
    form.reset();
  }

  return (
    <details className="task-subtasks">
      <summary aria-label={`Subtasks for ${task.title}`}>
        Subtasks{subtasks.length ? ` · ${done}/${subtasks.length}` : ""}
      </summary>
      {subtasks.length > 0 && (
        <ul>
          {subtasks.map((subtask) => (
            <li key={subtask.id}>
              <label>
                <input
                  type="checkbox"
                  checked={subtask.completed}
                  onChange={(event) => {
                    const completed = event.target.checked;
                    onUpdate(task.id, (current) => current.map((item) =>
                      item.id === subtask.id ? { ...item, completed } : item,
                    ));
                  }}
                />
                {subtask.title}
              </label>
              <button
                type="button"
                className="remove-subtask"
                aria-label={`Remove subtask ${subtask.title}`}
                onClick={() => onUpdate(task.id, (current) => current.filter((item) => item.id !== subtask.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="add-subtask" onSubmit={addSubtask}>
        <input name="subtask" aria-label="New subtask" placeholder="New subtask" required />
        <button type="submit" className="secondary-button">Add</button>
      </form>
      {assistant?.suggest && (
        <SubtaskSuggestions key={task.title} task={task} request={assistant.suggest} onUpdate={onUpdate} />
      )}
      {assistant?.signIn && (
        <div className="subtask-suggestions">
          <button type="button" className="secondary-button" onClick={assistant.signIn}>
            Sign in for AI suggestions
          </button>
        </div>
      )}
    </details>
  );
}
