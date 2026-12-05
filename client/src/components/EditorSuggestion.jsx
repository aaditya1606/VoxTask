import { useEffect, useId, useRef, useState } from "react";

const TITLE_LIMIT = 300;

export default function EditorSuggestion({ kind, title, selected, request, disclosure, onUse }) {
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
      const result = await request(trimmedTitle, controller.signal);
      if (!controller.signal.aborted) setSuggestion(result);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      activeRequest.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="editor-suggestion">
      <button type="button" className="secondary-button" aria-describedby={descriptionId}
        onClick={generate} disabled={busy || !trimmedTitle || titleTooLong}>
        Suggest {kind}
      </button>
      <p id={descriptionId}>{disclosure}</p>
      {titleTooLong && <p>Suggestions support titles up to {TITLE_LIMIT} characters.</p>}
      {busy && <p role="status">Checking {kind}…</p>}
      {error && <p className="input-message" role="alert">{error}</p>}
      {suggestion && (
        <>
          <p role="status">
            <strong>{suggestion.value === null ? `No matching ${kind}.` : `Suggested ${kind}: ${suggestion.value}.`}</strong>{" "}
            {suggestion.reason}
          </p>
          {suggestion.value === selected && <p>This {kind} is selected in the editor.</p>}
          {suggestion.value !== null && suggestion.value !== selected && (
            <button type="button" className="secondary-button" onClick={() => onUse(suggestion.value)}>
              Use {suggestion.value} {kind}
            </button>
          )}
        </>
      )}
    </div>
  );
}
