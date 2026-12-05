import { useEffect, useId, useRef, useState } from "react";
import { daysUntilLocalDate } from "../lib/localDate.js";

const TITLE_LIMIT = 300;

export default function PrioritySuggestion({ title, dueDate, priority, request, onUse }) {
  const descriptionId = useId();
  const activeRequest = useRef(null);
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [error, setError] = useState("");
  const trimmedTitle = title.trim();
  const titleTooLong = trimmedTitle.length > TITLE_LIMIT;

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function generate() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    setError("");
    setSuggestion(null);
    try {
      const result = await request(trimmedTitle, daysUntilLocalDate(dueDate), controller.signal);
      if (!controller.signal.aborted) setSuggestion(result);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      activeRequest.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="priority-suggestion">
      <button type="button" className="secondary-button" aria-describedby={descriptionId}
        onClick={generate} disabled={busy || !trimmedTitle || titleTooLong}>
        Suggest priority
      </button>
      <p id={descriptionId}>Sends the task title and days until its due date to Groq.</p>
      {titleTooLong && <p>Priority suggestions support titles up to {TITLE_LIMIT} characters.</p>}
      {busy && <p role="status">Checking priority…</p>}
      {error && <p className="input-message" role="alert">{error}</p>}
      {suggestion && (
        <>
          <p role="status"><strong>Suggested priority: {suggestion.priority}.</strong> {suggestion.reason}</p>
          {suggestion.priority === priority ? <p>This priority is selected in the editor.</p> : (
            <button type="button" className="secondary-button" onClick={() => onUse(suggestion.priority)}>
              Use {suggestion.priority} priority
            </button>
          )}
        </>
      )}
    </div>
  );
}
