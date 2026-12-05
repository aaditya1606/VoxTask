import { useEffect, useRef, useState } from "react";
import { splitReplyEmphasis } from "../features/cloud/assistantReply.js";

const QUESTION_LIMIT = 600;

export default function AssistantChat({
  ask, question, onQuestionChange, recording, microphoneBusy, microphoneMessage, onMicrophoneToggle,
}) {
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  const speech = useRef(null);
  const canSpeak = typeof window.SpeechSynthesisUtterance === "function" && Boolean(window.speechSynthesis);
  const tooLong = question.length > QUESTION_LIMIT;

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis.cancel();
    }
  }, []);

  async function submit(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || tooLong || recording || request.current) return;
    stopSpeaking();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const reply = await ask(text, turns, controller.signal);
      if (controller.signal.aborted) return;
      setTurns((current) => [...current.slice(-2), { question: text, reply }]);
      onQuestionChange("");
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function stopSpeaking() {
    if (speech.current) {
      speech.current = null;
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function readReply() {
    if (speaking) {
      stopSpeaking();
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(splitReplyEmphasis(turns.at(-1).reply).join(""));
    function finish() {
      if (speech.current !== utterance) return;
      speech.current = null;
      setSpeaking(false);
    }
    utterance.onend = finish;
    utterance.onerror = finish;
    speech.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function clearConversation() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setTurns([]);
    onQuestionChange("");
    setError("");
    stopSpeaking();
  }

  return (
    <details className="assistant-chat">
      <summary>Ask AI</summary>
      <p>Your question and recent replies go to Groq. Your task list stays in VoxTask.</p>
      {turns.length > 0 && (
        <ol className="assistant-chat-turns" aria-label="Recent conversation" aria-live="polite">
          {turns.map((turn, index) => <li key={index}>
            <p><strong>You</strong> {turn.question}</p>
            <p className="assistant-chat-reply">
              <strong>VoxTask</strong>
              {splitReplyEmphasis(turn.reply).map((text, partIndex) =>
                partIndex % 2 ? <strong key={partIndex}>{text}</strong> : text,
              )}
            </p>
          </li>)}
        </ol>
      )}
      <form className="typed-command" onSubmit={submit}>
        <label htmlFor="assistant-question">Ask a planning question</label>
        <div className="typed-command-controls">
          <input id="assistant-question" value={question} maxLength={QUESTION_LIMIT} disabled={busy || recording}
            placeholder="How should I plan my revision?"
            onChange={(event) => onQuestionChange(event.target.value)} />
          <button type="button" className="secondary-button" disabled={busy || microphoneBusy} aria-pressed={recording}
            onClick={() => {
              if (!recording) stopSpeaking();
              onMicrophoneToggle();
            }}>
            {recording ? "Stop question dictation" : "Dictate question"}
          </button>
          <button type="submit" className="secondary-button" disabled={busy || recording || tooLong || !question.trim()}>
            Send question
          </button>
        </div>
      </form>
      {busy && <p role="status">Waiting for an AI reply…</p>}
      {microphoneMessage && <p role="status">{microphoneMessage}</p>}
      {tooLong && <p className="input-message" role="alert">Shorten the question to {QUESTION_LIMIT} characters.</p>}
      {error && <p className="input-message" role="alert">{error}</p>}
      {(turns.length > 0 || busy) && (
        <div className="account-actions assistant-chat-actions">
          {canSpeak && turns.length > 0 && (
            <button type="button" className="secondary-button" disabled={busy || recording} onClick={readReply}>
              {speaking ? "Stop reading" : "Read latest reply aloud"}
            </button>
          )}
          <button type="button" className="secondary-button" disabled={recording} onClick={clearConversation}>
            Clear conversation
          </button>
        </div>
      )}
    </details>
  );
}
