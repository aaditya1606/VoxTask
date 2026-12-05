import { useEffect, useState } from "react";
import { taskReminderSchedule } from "../features/tasks/taskReminders.js";

export default function TaskReminders({ tasks, onDismiss }) {
  const [now, setNow] = useState(() => Date.now());
  const { due, next } = taskReminderSchedule(tasks, now);

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = next === null ? undefined : window.setTimeout(refresh, Math.max(0, Math.min(next - Date.now(), 60_000)));
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [next, now]);

  return (
    <div aria-live="polite">
      {due.length > 0 && (
        <section className="task-reminders" aria-labelledby="task-reminders-heading">
          <h2 id="task-reminders-heading">Due reminders</h2>
          <ul>{due.map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              <button type="button" className="secondary-button" onClick={() => onDismiss(task)}
                aria-label={`Dismiss reminder for ${task.title}`}>Dismiss</button>
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
