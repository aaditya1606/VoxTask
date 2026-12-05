import { authClient } from "./authClient.js";

export async function getAssistantAvailability(signal) {
  const response = await fetch("/api/health", {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
  });
  if (!response.ok) throw new Error("Assistant availability is unknown.");
  const capabilities = await response.json();
  return { subtasks: capabilities.assistantEnabled === true, chat: capabilities.chatEnabled === true };
}

async function requestAssistant(userId, path, body, signal) {
  const { data, error } = await authClient.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error("Your session expired. Sign in again.");
  const response = await fetch(`/api/assistant/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || "Couldn’t reach the AI assistant. Try again.");
  return result;
}

export async function requestSubtaskSuggestions(userId, title, signal) {
  const result = await requestAssistant(userId, "subtasks", { title }, signal);
  if (!Array.isArray(result?.subtasks) || !result.subtasks.every((item) => typeof item === "string")) {
    throw new Error("Couldn’t suggest subtasks right now.");
  }
  return result.subtasks;
}

export async function requestAssistantReply(userId, question, history, signal) {
  const result = await requestAssistant(userId, "chat", { question, history }, signal);
  if (typeof result?.reply !== "string" || !result.reply.trim()) throw new Error("The AI reply was empty.");
  return result.reply;
}
