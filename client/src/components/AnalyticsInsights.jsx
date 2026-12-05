import { useEffect, useRef, useState } from "react";

export default function AnalyticsInsights({ summary, generate }) {
  const [result, setResult] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function requestInsight() {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    setResult("");
    setMessage("");
    try {
      const insight = await generate(summary, request.signal);
      if (!request.signal.aborted) setResult(insight);
    } catch (error) {
      if (!request.signal.aborted) setMessage(error.message);
    } finally {
      pending.current = null;
      if (!request.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="agenda-panel" aria-labelledby="analytics-insights-title">
      <h2 id="analytics-insights-title">AI insights</h2>
      <p>Generate an observation and a suggestion using only summary counts sent to Groq.</p>
      <button type="button" className="secondary-button" disabled={busy || !summary.total} onClick={requestInsight}>
        {busy ? "Generating insights…" : "Generate insights"}
      </button>
      <div role="status">{(message || result) && <p>{message || result}</p>}</div>
    </section>
  );
}
