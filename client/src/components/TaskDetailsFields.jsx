import { useState } from "react";
import { taskPriorities } from "../features/tasks/taskModel.js";
import { repeatOptions } from "../features/tasks/taskRecurrence.js";
import { isLocalDateKey } from "../lib/localDate.js";
import PrioritySuggestion from "./PrioritySuggestion.jsx";

export default function TaskDetailsFields({
  priority = "Medium", dueDate, category, cardNames, repeat, taskTitle, suggestPriority,
}) {
  const [priorityValue, setPriorityValue] = useState(priority);
  const [dueDateValue, setDueDateValue] = useState(() => isLocalDateKey(dueDate) ? dueDate : "");
  const [repeatValue, setRepeatValue] = useState(
    repeatOptions.some(([value]) => value === repeat) ? repeat : "",
  );
  return (
    <div className="task-details-fields">
      {cardNames && (
        <label className="task-card-field">
          Card
          <select name="category" aria-label="Task card" defaultValue={category}>
            {cardNames.map((name) => <option key={name} value={name}>{name || "Unnamed card"}</option>)}
          </select>
        </label>
      )}
      <label>
        Priority
        <select name="priority" aria-label="Priority" value={priorityValue} onChange={(event) => setPriorityValue(event.target.value)}>
          {!taskPriorities.includes(priority) && <option value={priority}>{priority || "None"}</option>}
          {taskPriorities.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label>
        Due date
        <input
          type="date"
          name="dueDate"
          aria-label="Due date"
          max="9999-12-31"
          required={Boolean(repeatValue)}
          value={dueDateValue}
          onChange={(event) => setDueDateValue(event.target.value)}
        />
      </label>
      <label className="task-card-field">
        Repeat
        <select name="repeat" aria-label="Repeat task" value={repeatValue} onChange={(event) => setRepeatValue(event.target.value)}>
          <option value="">Does not repeat</option>
          {repeatOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {suggestPriority && <PrioritySuggestion
        key={JSON.stringify([taskTitle, dueDateValue])}
        title={taskTitle}
        dueDate={dueDateValue}
        priority={priorityValue}
        request={suggestPriority}
        onUse={setPriorityValue}
      />}
    </div>
  );
}
