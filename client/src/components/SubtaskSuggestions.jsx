import { useEffect, useId, useRef, useState } from "react";
import { createSubtask, taskSubtasks } from "../features/tasks/taskModel.js";

function normalizeTitle(title) {
  return title.trim().normalize("NFKC").toLowerCase();
}

function removeDuplicates(titles, subtasks) {
  const seen = new Set(subtasks.map(({ title }) => normalizeTitle(title)));
  return titles.filter((title) => {
    const key = normalizeTitle(title);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function SubtaskSuggestions({ task, request, onUpdate }) {
  const descriptionId = useId();
  const activeRequest = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const hasSelected = suggestions.some(({ selected }) => selected);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function generate() {
    if (activeRequest.current) return;
    const abort = new AbortController();
    activeRequest.current = abort;
    setLoading(true);
    setMessage("Generating suggestions…");
    try {
      const titles = await request(task.title, abort.signal);
      if (abort.signal.aborted) return;
      if (!titles.length) {
        setMessage("Try a title with an action and a subject, like “Revise algebra” or “Plan my presentation”.");
        return;
      }
      const next = removeDuplicates(titles, taskSubtasks(task));
      setSuggestions(next.map((title) => ({ title, selected: true })));
      setMessage(next.length ? "" : "These suggestions are already on your checklist.");
    } catch (error) {
      if (!abort.signal.aborted) setMessage(error.message);
    } finally {
      activeRequest.current = null;
      if (!abort.signal.aborted) setLoading(false);
    }
  }

  function addSelected() {
    const selected = suggestions.filter((item) => item.selected).map(({ title }) => title);
    onUpdate(task.id, (current) => [
      ...current, ...removeDuplicates(selected, current).map(createSubtask),
    ]);
    setSuggestions([]);
    setMessage("");
  }

  return (
    <div className="subtask-suggestions">
      {!suggestions.length && (
        <>
          <button type="button" className="secondary-button" disabled={loading}
            aria-describedby={descriptionId} onClick={generate}>
            Suggest subtasks with AI
          </button>
          <p id={descriptionId}>Sends this task’s title to Groq.</p>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {suggestions.length > 0 && (
        <fieldset>
          <legend>Suggested subtasks</legend>
          <ul>
            {suggestions.map(({ title, selected }) => (
              <li key={title}>
                <label>
                  <input type="checkbox" checked={selected} onChange={(event) => {
                    const checked = event.target.checked;
                    setSuggestions((current) => current.map((item) =>
                      item.title === title ? { ...item, selected: checked } : item,
                    ));
                  }} />
                  {title}
                </label>
              </li>
            ))}
          </ul>
          <div className="account-actions">
            <button type="button" className="secondary-button" disabled={!hasSelected} onClick={addSelected}>
              Add selected subtasks
            </button>
            <button type="button" className="secondary-button" onClick={() => setSuggestions([])}>
              Discard suggestions
            </button>
          </div>
        </fieldset>
      )}
    </div>
  );
}
