import express from "express";
import { suggestionInput } from "./subtaskSuggestions.js";
import { workspaceWrite } from "./workspaceSchema.js";

export function createApp(repository, { suggestSubtasks } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.get("/api/health", (_request, response) => response.json({
    status: "ok",
    assistantEnabled: Boolean(suggestSubtasks),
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

  const suggestionRequests = new Set();
  app.post("/api/assistant/subtasks", requireSession, express.json({ limit: "4kb" }), async (request, response) => {
    if (!suggestSubtasks) return response.status(503).json({ error: "AI suggestions are not configured." });
    const parsed = suggestionInput.safeParse(request.body);
    if (!parsed.success) return response.status(400).json({ error: "Use a task title of up to 300 characters." });
    const [, userId] = response.locals.auth;
    if (suggestionRequests.has(userId)) {
      return response.status(429).json({ error: "Please wait a few seconds before requesting more suggestions." });
    }
    suggestionRequests.add(userId);
    try {
      const result = await suggestSubtasks(parsed.data.title);
      if (result.rateLimited) {
        return response.status(429).json({ error: "The AI suggestion limit was reached. Try again later." });
      }
      return response.json(result);
    } catch {
      return response.status(502).json({ error: "Couldn’t suggest subtasks right now. Try again or add them manually." });
    } finally {
      setTimeout(() => suggestionRequests.delete(userId), 5_000).unref();
    }
  });

  app.use((error, request, response, _next) => {
    if (error.type === "entity.too.large") {
      const message = request.path === "/api/assistant/subtasks"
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
