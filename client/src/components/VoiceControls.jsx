export default function VoiceControls({ status, message, onToggle, pendingDeletion, onConfirm, onCancel }) {
  const active = status !== "idle";
  const actionLabels = {
    idle: "Tap to start speaking",
    starting: "Starting microphone…",
    listening: "Listening... Tap to stop",
    stopping: "Stopping voice input…",
  };

  return (
    <>
      <section className="voice-card">
        <div className="voice-content">
          <p className="eyebrow">VOICE ASSISTANT</p>
          <h2>Say it. We'll save it.</h2>
          <p>Capture your thoughts and turn them into tasks using your voice.</p>
        </div>
        <div className="voice-action">
          <button
            type="button"
            className={`mic-button ${status === "listening" ? "listening" : ""}`}
            onClick={onToggle}
            disabled={status === "stopping"}
            aria-label={active ? "Stop voice input" : "Start voice input"}
            aria-pressed={active}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="29"
              height="29"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="2" width="6" height="13" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <path d="M12 17v5" />
              <path d="M8 22h8" />
            </svg>
          </button>
          <span>{actionLabels[status]}</span>
        </div>
      </section>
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
          <button type="button" className="cancel-edit-button" onClick={onCancel}>Cancel voice deletion</button>
        </div>
      )}
    </>
  );
}
