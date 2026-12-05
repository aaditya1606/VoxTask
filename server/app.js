import express from "express";
import { analyticsInput } from "./analyticsInsights.js";
import { chatInput } from "./assistantChat.js";
import { cardSuggestionInput } from "./cardSuggestions.js";
import { dailyPlanInput } from "./dailyPlan.js";
import { priorityInput } from "./prioritySuggestions.js";
import { suggestionInput } from "./subtaskSuggestions.js";
import { workspaceWrite } from "./workspaceSchema.js";

export function createApp(repository, { suggestSubtasks, replyToQuestion, suggestPriority, suggestCard, generateDailyPlan, generateInsights } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.get("/api/health", (_request, response) => response.json({
    status: "ok",
    assistantEnabled: Boolean(suggestSubtasks),
    chatEnabled: Boolean(replyToQuestion),
    priorityEnabled: Boolean(suggestPriority),
    cardSuggestionsEnabled: Boolean(suggestCard),
    dailyPlanEnabled: Boolean(generateDailyPlan),
    analyticsInsightsEnabled: Boolean(generateInsights),
  }));

  async function requireSession(request, response, next) {
    response.set("Cache-Control", "no-store");
    const token = /^Bearer (\S+)$/i.exec(request.get("authorization") ?? "")?.[1];
    if (!token) return response.status(401).json({ error: "Sign in to access your workspace." });
    const userId = await repository.authenticate(token);
    if (!userId) return response.status(401).json({ error: "Your session expired. Sign in again." });
    response.locals.auth = [token, userId];
    next();
  }

  const workspace = express.Router();
  workspace.use(requireSession);
  workspace.get("/", async (_request, response) => {
    const saved = await repository.read(...response.locals.auth);
    response.json(saved ?? { revision: 0, tasks: [], cards: [] });
  });
  workspace.put("/", express.json({ limit: "5mb" }), async (request, response) => {
    const parsed = workspaceWrite.safeParse(request.body);
    if (!parsed.success) return response.status(400).json({ error: "Invalid workspace data." });
    const saved = await repository.write(...response.locals.auth, parsed.data);
    if (!saved) {
      return response.status(409).json({ error: "This workspace changed. Reload its latest version before saving." });
    }
    response.json(saved);
  });
  app.use("/api/workspace", workspace);

  function assistantRoute(path, { schema, invoke, invalid, unavailable, limited, limit, cooldown }) {
    const activeUsers = new Set();
    app.post(path, requireSession, express.json({ limit }), async (request, response) => {
      if (!invoke) return response.status(503).json({ error: unavailable });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) return response.status(400).json({ error: invalid });
      const [, userId] = response.locals.auth;
      if (activeUsers.has(userId)) {
        return response.status(429).json({ error: "Please wait a few seconds before trying again." });
      }
      activeUsers.add(userId);
      try {
        const result = await invoke(parsed.data);
        if (result.rateLimited) return response.status(429).json({ error: limited });
        return response.json(result);
      } catch {
        return response.status(502).json({ error: unavailable });
      } finally {
        setTimeout(() => activeUsers.delete(userId), cooldown).unref();
      }
    });
  }

  assistantRoute("/api/assistant/subtasks", {
    schema: suggestionInput,
    invoke: suggestSubtasks && (({ title }) => suggestSubtasks(title)),
    invalid: "Use a task title of up to 300 characters.",
    unavailable: "Couldn’t suggest subtasks right now. Try again or add them manually.",
    limited: "The AI suggestion limit was reached. Try again later.",
    limit: "4kb",
    cooldown: 5_000,
  });
  assistantRoute("/api/assistant/chat", {
    schema: chatInput,
    invoke: replyToQuestion,
    invalid: "Use a question of up to 600 characters and up to three previous replies.",
    unavailable: "Couldn’t get an AI reply right now. Try again.",
    limited: "The AI reply limit was reached. Try again later.",
    limit: "32kb",
    cooldown: 1_000,
  });
  assistantRoute("/api/assistant/priority", {
    schema: priorityInput,
    invoke: suggestPriority,
    invalid: "Use a task title of up to 300 characters and a valid due date.",
    unavailable: "Couldn’t suggest a priority right now. You can still choose one manually.",
    limited: "The AI suggestion limit was reached. Try again later.",
    limit: "4kb",
    cooldown: 5_000,
  });
  assistantRoute("/api/assistant/card", {
    schema: cardSuggestionInput,
    invoke: suggestCard,
    invalid: "Use a task title up to 300 characters and up to 100 unique card names of 160 characters each.",
    unavailable: "Couldn’t suggest a card right now. You can still choose one manually.",
    limited: "The AI suggestion limit was reached. Try again later.",
    limit: "32kb",
    cooldown: 5_000,
  });
  assistantRoute("/api/assistant/day-plan", {
    schema: dailyPlanInput,
    invoke: generateDailyPlan,
    invalid: "Use a 5 to 480 minute budget and up to eight pending tasks due by the selected date.",
    unavailable: "Couldn’t build a plan within your time budget. Try again.",
    limited: "The AI planning limit was reached. Try again later.",
    limit: "16kb",
    cooldown: 5_000,
  });

  assistantRoute("/api/assistant/analytics", {
    schema: analyticsInput,
    invoke: generateInsights,
    invalid: "Invalid analytics summary.",
    unavailable: "Couldn’t generate insights right now. Try again.",
    limited: "The AI insights limit was reached. Try again later.",
    limit: "4kb",
    cooldown: 5_000,
  });

  app.use((error, request, response, _next) => {
    if (error.type === "entity.too.large") {
      const message = request.path === "/api/assistant/chat"
        ? "The AI conversation is too large. Clear the conversation and try again."
        : request.path === "/api/assistant/card"
        ? "The card suggestion request is too large. Choose a card manually."
        : request.path === "/api/assistant/day-plan"
        ? "The planning request is too large."
        : request.path === "/api/assistant/analytics"
        ? "The analytics summary is too large."
        : request.path === "/api/assistant/subtasks" || request.path === "/api/assistant/priority"
        ? "The suggestion request is too large. Use a task title of up to 300 characters."
        : "This workspace exceeds the 5 MB limit.";
      return response.status(413).json({ error: message });
    }
    if (error.type === "entity.parse.failed") {
      return response.status(400).json({ error: "Invalid JSON." });
    }
    response.status(502).json({ error: "Cloud workspace is temporarily unavailable." });
  });
  return app;
}
