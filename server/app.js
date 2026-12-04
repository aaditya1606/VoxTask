import express from "express";
import { workspaceWrite } from "./workspaceSchema.js";

export function createApp(repository) {
  const app = express();
  app.disable("x-powered-by");
  app.get("/api/health", (_request, response) => response.json({ status: "ok" }));

  const workspace = express.Router();
  workspace.use(async (request, response, next) => {
    response.set("Cache-Control", "no-store");
    const token = /^Bearer (\S+)$/i.exec(request.get("authorization") ?? "")?.[1];
    if (!token) return response.status(401).json({ error: "Sign in to access your workspace." });
    const userId = await repository.authenticate(token);
    if (!userId) return response.status(401).json({ error: "Your session expired. Sign in again." });
    response.locals.auth = [token, userId];
    next();
  });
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

  app.use((error, _request, response, _next) => {
    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "This workspace exceeds the 5 MB limit." });
    }
    if (error.type === "entity.parse.failed") {
      return response.status(400).json({ error: "Invalid JSON." });
    }
    response.status(502).json({ error: "Cloud workspace is temporarily unavailable." });
  });
  return app;
}
