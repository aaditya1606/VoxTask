import { authClient } from "./authClient.js";
import { taskPriorities } from "../tasks/taskModel.js";
import { isDailyPlanWithinBudget } from "../tasks/dailyPlanModel.js";

export async function getAssistantAvailability(signal) {
  const response = await fetch("/api/health", {
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(4_000)]),
  });
  if (!response.ok) throw new Error("Assistant availability is unknown.");
  const capabilities = await response.json();
  return {
    subtasks: capabilities.assistantEnabled === true,
    chat: capabilities.chatEnabled === true,
    priority: capabilities.priorityEnabled === true,
    cards: capabilities.cardSuggestionsEnabled === true,
    dayPlan: capabilities.dailyPlanEnabled === true,
    analytics: capabilities.analyticsInsightsEnabled === true,
  };
}

export async function requestAnalyticsInsights(userId, summary, signal) {
  const result = await requestAssistant(userId, "analytics", summary, signal);
  if (typeof result?.insight !== "string" || !result.insight.trim()) {
    throw new Error("The AI insight was empty.");
  }
  return result.insight;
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

export async function requestPrioritySuggestion(userId, title, daysUntilDue, signal) {
  const result = await requestAssistant(userId, "priority", { title, daysUntilDue }, signal);
  if (!taskPriorities.includes(result?.priority) || typeof result.reason !== "string" || !result.reason.trim()) {
    throw new Error("Couldn’t suggest a priority right now.");
  }
  return { value: result.priority, reason: result.reason };
}

export async function requestCardSuggestion(userId, title, cards, signal) {
  const result = await requestAssistant(userId, "card", { title, cards }, signal);
  if ((result?.card !== null && !cards.includes(result?.card)) ||
    typeof result?.reason !== "string" || !result.reason.trim()) {
    throw new Error("Couldn’t suggest a card right now.");
  }
  return { value: result.card, reason: result.reason };
}

export async function requestDailyPlan(userId, minutes, tasks, signal) {
  const result = await requestAssistant(userId, "day-plan", { minutes, tasks }, signal);
  if (!Array.isArray(result?.steps) || !result.steps.every((step) => typeof step?.focus === "string") ||
    !isDailyPlanWithinBudget(result.steps, tasks.length, minutes)) {
    throw new Error("Couldn’t build a plan within your time budget.");
  }
  return result.steps;
}
