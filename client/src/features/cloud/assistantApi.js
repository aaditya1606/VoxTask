import { authClient } from "./authClient.js";

export async function getAssistantAvailability(signal) {
  const response = await fetch("/api/health", {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
  });
  return response.ok && (await response.json()).assistantEnabled === true;
}

export async function requestSubtaskSuggestions(userId, title, signal) {
  const { data, error } = await authClient.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error("Your session expired. Sign in again.");
  const response = await fetch("/api/assistant/subtasks", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(result?.subtasks) || !result.subtasks.every((item) => typeof item === "string")) {
    throw new Error(result?.error || "Couldn’t suggest subtasks right now.");
  }
  return result.subtasks;
}
