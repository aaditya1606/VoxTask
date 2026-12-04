import { taskPriorities } from "../features/tasks/taskModel.js";
import { isLocalDateKey } from "../lib/localDate.js";

export default function TaskDetailsFields({ priority = "Medium", dueDate }) {
  return (
    <div className="task-details-fields">
      <label>
        Priority
        <select name="priority" aria-label="Priority" defaultValue={priority}>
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
          defaultValue={isLocalDateKey(dueDate) ? dueDate : ""}
        />
      </label>
    </div>
  );
}
