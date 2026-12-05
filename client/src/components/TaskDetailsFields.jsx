import { useState } from "react";
import { taskPriorities } from "../features/tasks/taskModel.js";
import { repeatOptions } from "../features/tasks/taskRecurrence.js";
import { normalizeReminderRepeat, reminderInputValue, reminderRepeatOptions } from "../features/tasks/taskReminders.js";
import { daysUntilLocalDate, isLocalDateKey } from "../lib/localDate.js";
import EditorSuggestion from "./EditorSuggestion.jsx";

export default function TaskDetailsFields({
  priority = "Medium", dueDate, reminderAt, reminderRepeat, category, cardNames, repeat, taskTitle, taskAssistant,
}) {
  const [priorityValue, setPriorityValue] = useState(priority);
  const [cardValue, setCardValue] = useState(category);
  const [dueDateValue, setDueDateValue] = useState(() => isLocalDateKey(dueDate) ? dueDate : "");
  const [reminderDraft, setReminderDraft] = useState(null);
  const [reminderRepeatDraft, setReminderRepeatDraft] = useState(null);
  const reminderValue = reminderDraft ?? reminderInputValue(reminderAt);
  const reminderRepeatValue = reminderRepeatDraft ?? normalizeReminderRepeat(reminderRepeat) ?? "";
  const selectedCard = cardNames?.includes(cardValue) ? cardValue : category;
  const namedCards = cardNames?.filter((name) => name.trim()) ?? [];
  const [repeatValue, setRepeatValue] = useState(
    repeatOptions.some(([value]) => value === repeat) ? repeat : "",
  );
  return (
    <div className="task-details-fields">
      {cardNames && (
        <label className="task-card-field">
          Card
          <select name="category" aria-label="Task card" value={selectedCard} onChange={(event) => setCardValue(event.target.value)}>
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
      <label className="task-card-field">
        Reminder
        <input name="reminderAt" type="datetime-local" aria-label="Reminder" max="9999-12-31T23:59"
          value={reminderValue}
          onChange={(event) => setReminderDraft(event.target.value)} />
      </label>
      <label className="task-card-field">
        Reminder repeat
        <select name="reminderRepeat" value={reminderRepeatValue} disabled={!reminderValue}
          onChange={(event) => setReminderRepeatDraft(event.target.value)}>
          <option value="">Once</option>
          {reminderRepeatOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {taskAssistant?.categorize && namedCards.length > 0 && <EditorSuggestion
        key={JSON.stringify(["card", taskTitle, namedCards])}
        kind="card"
        title={taskTitle}
        selected={selectedCard}
        disclosure="Sends the task title and available card names to Groq."
        request={(title, signal) => taskAssistant.categorize(title, namedCards, signal)}
        onUse={setCardValue}
      />}
      {taskAssistant?.prioritize && <EditorSuggestion
        key={JSON.stringify(["priority", taskTitle, dueDateValue])}
        kind="priority"
        title={taskTitle}
        selected={priorityValue}
        disclosure="Sends the task title and days until its due date to Groq."
        request={(title, signal) => taskAssistant.prioritize(title, daysUntilLocalDate(dueDateValue), signal)}
        onUse={setPriorityValue}
      />}
    </div>
  );
}
