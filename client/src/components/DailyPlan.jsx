import { useEffect, useState, useRef } from "react";
import { DAILY_PLAN_MINUTES } from "../features/tasks/dailyPlanModel.js";

export default function DailyPlan({ candidates, request }) {
  const [minutes, setMinutes] = useState("60");
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeRequest = useRef(null);
  const used = steps.reduce((total, step) => total + step.minutes, 0);
  const hasTasks = candidates.tasks.length > 0;

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (activeRequest.current || !hasTasks) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    setError("");
    setSteps([]);
    try {
      const result = await request(Number(minutes), candidates.tasks, controller.signal);
      if (!controller.signal.aborted) setSteps(result);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      activeRequest.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <details className="agenda-daily-plan">
      <summary>Plan this day</summary>
      {!hasTasks ? <p>No pending tasks are due by this date.</p> : (
        <>
          <p>Groq receives the titles, priorities, and days until due for the tasks below.</p>
          {candidates.total > candidates.tasks.length && (
            <p>Showing {candidates.tasks.length} of {candidates.total} eligible tasks, earliest deadlines first.</p>
          )}
          <ul aria-label="Tasks included in planning">
            {candidates.tasks.map(({ title, priority }, index) => <li key={index}>{title} · {priority}</li>)}
          </ul>
          <form className="typed-command" onSubmit={submit}>
            <label htmlFor="daily-plan-minutes">Minutes available</label>
            <div className="typed-command-controls">
              <input id="daily-plan-minutes" type="number" value={minutes} required
                min={DAILY_PLAN_MINUTES.min} max={DAILY_PLAN_MINUTES.max} disabled={busy}
                onChange={(event) => {
                  setMinutes(event.target.value);
                  setSteps([]);
                  setError("");
                }} />
              <button type="submit" className="secondary-button" disabled={busy}>Generate plan</button>
            </div>
          </form>
          {busy && <p role="status">Building your plan…</p>}
          {error && <p className="input-message" role="alert">{error}</p>}
          {steps.length > 0 && (
            <section aria-labelledby="daily-plan-result">
              <h3 id="daily-plan-result" aria-live="polite">{used} of {minutes} minutes planned</h3>
              <ol>{steps.map(({ taskIndex, minutes: duration, focus }) => (
                <li key={taskIndex}><strong>{duration} min · {candidates.tasks[taskIndex].title}</strong><p>{focus}</p></li>
              ))}</ol>
            </section>
          )}
        </>
      )}
    </details>
  );
}
