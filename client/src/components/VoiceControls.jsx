import { useState } from "react";
import microphone from "../assets/voice-microphone.svg?no-inline";

const buttonLabels = {
  idle: "Start listening",
  starting: "Starting microphone…",
  listening: "Stop listening",
  stopping: "Stopping…",
};

export default function VoiceControls({ status, message, onToggle, onCommand, pendingDeletion, onConfirm, onCancel }) {
  const active = status !== "idle";
  const [commandText, setCommandText] = useState("");

  function submitCommand(event) {
    event.preventDefault();
    const text = commandText.trim();
    if (!active && text && onCommand(text)) setCommandText("");
  }

  return (
    <section id="voice-assistant" className="voice-card" aria-labelledby="voice-title">
      <div className="voice-heading">
        <span className="voice-icon"><img src={microphone} width="24" height="24" alt="" /></span>
        <div>
          <h2 id="voice-title">Voice assistant</h2>
          <p>Try “Complete” followed by a task title.</p>
        </div>
      </div>
      <button
        id="voice-start"
        type="button"
        className="voice-button"
        onClick={onToggle}
        disabled={status === "stopping"}
        aria-label={active ? "Stop voice input" : "Start voice input"}
        aria-pressed={active}
      >
        {buttonLabels[status]}
      </button>
      <form className="typed-command" onSubmit={submitCommand}>
        <label htmlFor="assistant-command">Type a command</label>
        <div className="typed-command-controls">
          <input
            id="assistant-command"
            value={commandText}
            onChange={(event) => setCommandText(event.target.value)}
            placeholder="Show pending tasks"
            autoComplete="off"
          />
          <button className="secondary-button" type="submit" disabled={active || !commandText.trim()}>
            Run command
          </button>
        </div>
      </form>
      <div role="status">
        {message && <p className="voice-message">{message}</p>}
        {pendingDeletion && (
          <p className="voice-message" id="voice-delete-title">
            Delete “{pendingDeletion.title}”?
          </p>
        )}
      </div>
      {pendingDeletion && (
        <div className="task-actions voice-confirmation" role="group" aria-labelledby="voice-delete-title">
          <button type="button" className="delete-button" onClick={onConfirm}>Confirm deletion</button>
          <button type="button" className="secondary-button" onClick={onCancel}>
            {pendingDeletion.source === "voice" ? "Cancel voice deletion" : "Cancel deletion"}
          </button>
        </div>
      )}
    </section>
  );
}
