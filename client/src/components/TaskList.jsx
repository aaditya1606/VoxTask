import TaskItem from "./TaskItem.jsx";

export default function TaskList({
  tasks, hasTasks, activeFilter, editingTask, onToggle, onEdit, onEditChange, onSave, onCancel, onDelete,
  compact = false, emptyMessage, cardNames, onSubtasksChange, subtaskAssistant,
}) {
  if (tasks.length === 0) {
    const message = emptyMessage || (hasTasks
      ? `No ${activeFilter} tasks available!`
      : "No tasks available. Add a new task to get started!");
    return <div className="task-list"><p className="empty-state">{message}</p></div>;
  }

  return (
    <div className="task-list">
      {tasks.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          compact={compact}
          cardNames={cardNames}
          editingTask={editingTask}
          onToggle={onToggle}
          onEdit={onEdit}
          onEditChange={onEditChange}
          onSave={onSave}
          onCancel={onCancel}
          onDelete={onDelete}
          onSubtasksChange={onSubtasksChange}
          subtaskAssistant={subtaskAssistant}
        />
      ))}
    </div>
  );
}
