import checkboxCenter from "../assets/task-checkbox-center.svg?no-inline";
import checkboxOutline from "../assets/task-checkbox-outline.svg?no-inline";
import { isTaskOverdue } from "../features/tasks/taskModel.js";
import { isLocalDateKey, parseLocalDate } from "../lib/localDate.js";
import TaskDetailsFields from "./TaskDetailsFields.jsx";
import TaskSubtasks from "./TaskSubtasks.jsx";
import { repeatOptions } from "../features/tasks/taskRecurrence.js";
import { isReminderInstant, reminderRepeatOptions } from "../features/tasks/taskReminders.js";

const dueDateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const reminderLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function TaskItem({
  task, compact, cardNames, editingTask, onToggle, onEdit, onEditChange, onSave, onCancel, onDelete,
  onSubtasksChange, taskAssistant,
}) {
  const editing = editingTask?.id === task.id;
  const dueDate = isLocalDateKey(task.dueDate) ? task.dueDate : "";
  const overdue = isTaskOverdue(task);
  const repeatLabel = repeatOptions.find(([value]) => value === task.repeat)?.[1];
  const reminderRepeat = reminderRepeatOptions.find(([value]) => value === task.reminderRepeat)?.[1];
  const actions = (
    <>
      <button type="button" className="edit-button" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>
        Edit
      </button>
      <button type="button" className="delete-button" onClick={() => onDelete(task.id)} aria-label={`Delete ${task.title}`}>
        Delete
      </button>
    </>
  );
  return (
    <div className={`task-item${compact ? " task-item--compact" : ""}${editing ? " task-item--editing" : ""}`}>
      <button
        type="button"
        className={`task-checkbox ${task.completed ? "checked" : ""}`}
        onClick={() => onToggle(task.id)}
        aria-label={task.completed ? `Mark ${task.title} as pending` : `Mark ${task.title} as completed`}
      >
        <img src={checkboxOutline} width="16" height="16" alt="" />
        <img className="checkbox-center" src={checkboxCenter} width="12" height="12" alt="" />
        {task.completed && <span aria-hidden="true">✓</span>}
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
            <TaskDetailsFields priority={task.priority} dueDate={dueDate} reminderAt={task.reminderAt} category={task.category} cardNames={cardNames}
              repeat={task.repeat} reminderRepeat={task.reminderRepeat} taskTitle={editingTask.title} taskAssistant={taskAssistant} />
            <button type="submit" className="save-edit-button">Save</button>
            <button type="button" className="cancel-edit-button" onClick={onCancel}>Cancel</button>
          </form>
        ) : (
          <>
            <p className={task.completed ? "completed-text" : ""}>{task.title}</p>
            {!compact && <span>{task.category}</span>}
            {dueDate && (
              <time dateTime={dueDate} className={`task-due${overdue ? " task-due--overdue" : ""}`}>
                {overdue ? "Overdue · " : "Due "}{dueDateLabel.format(parseLocalDate(dueDate))}
              </time>
            )}
            {repeatLabel && <span className="task-repeat">Repeats {repeatLabel.toLowerCase()}</span>}
            {!task.completed && isReminderInstant(task.reminderAt) && (
              <span className="task-due">
                <time dateTime={task.reminderAt}>Reminder · {reminderLabel.format(new Date(task.reminderAt))}</time>
                {reminderRepeat && ` · ${reminderRepeat}`}
              </span>
            )}
            <TaskSubtasks task={task} onUpdate={onSubtasksChange} assistant={taskAssistant} />
          </>
        )}
      </div>
      {!editing && <span className="priority" data-priority={task.priority}>{task.priority}</span>}
      {!editing && (compact ? (
        <details className="task-menu">
          <summary aria-label={`Options for ${task.title}`}>···</summary>
          <div className="task-actions">{actions}</div>
        </details>
      ) : <div className="task-actions">{actions}</div>)}
    </div>
  );
}
