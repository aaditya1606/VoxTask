import { useState } from "react";
import microphone from "../assets/voice-microphone.svg?no-inline";
import AssistantChat from "./AssistantChat.jsx";

const buttonLabels = {
  idle: "Start listening",
  starting: "Starting microphone…",
  listening: "Stop listening",
  stopping: "Stopping…",
};

export default function VoiceControls({
  status, message, onToggle, onCommand, pendingDeletion, onConfirm, onCancel,
  pendingSequence, onConfirmSequence, onCancelSequence,
  chatAssistant, chatQuestion, onChatQuestionChange, captureTarget, questionVoiceMessage, onToggleQuestionVoice,
}) {
  const active = status !== "idle";
  const commandActive = captureTarget === "command";
  const questionActive = captureTarget === "question";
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
          <p>Try “Add task Buy milk, then show pending tasks”.</p>
        </div>
      </div>
      <button
        id="voice-start"
        type="button"
        className="voice-button"
        onClick={onToggle}
        disabled={status === "stopping" || questionActive}
        aria-label={commandActive ? "Stop voice input" : "Start voice input"}
        aria-pressed={commandActive}
      >
        {buttonLabels[commandActive ? status : "idle"]}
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
      {pendingSequence && (
        <div className="voice-confirmation" role="group" aria-labelledby="sequence-confirm-title">
          <p id="sequence-confirm-title" className="voice-message" role="status">
            This sequence deletes tasks. Review all steps before applying.
          </p>
          <ol className="voice-sequence-steps">
            {pendingSequence.descriptions.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
          <div className="task-actions">
            <button type="button" className="delete-button" onClick={onConfirmSequence}>Apply sequence</button>
            <button type="button" className="secondary-button" onClick={onCancelSequence}>Cancel sequence</button>
          </div>
        </div>
      )}
      {chatAssistant?.ask && <AssistantChat
        ask={chatAssistant.ask}
        question={chatQuestion}
        onQuestionChange={onChatQuestionChange}
        recording={questionActive}
        microphoneBusy={commandActive || status === "stopping"}
        microphoneMessage={questionVoiceMessage}
        onMicrophoneToggle={onToggleQuestionVoice}
      />}
      {chatAssistant?.signIn && (
        <button type="button" className="secondary-button assistant-chat" onClick={chatAssistant.signIn}>
          Sign in to ask AI
        </button>
      )}
    </section>
  );
}
