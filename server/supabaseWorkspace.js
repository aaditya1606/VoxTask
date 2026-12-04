export function createSupabaseWorkspace({ url, key, request = fetch }) {
  async function send(path, token, options = {}) {
    return request(new URL(path, url), {
      ...options,
      headers: {
        ...options.headers,
        apikey: key,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10_000),
      redirect: "error",
    });
  }

  const table = "/rest/v1/workspace_state";

  return {
    async authenticate(token) {
      const response = await send("/auth/v1/user", token);
      if ([400, 401, 403].includes(response.status)) return null;
      if (!response.ok) throw new Error("Supabase Auth request failed");
      const { id } = await response.json();
      if (typeof id !== "string" || !id) throw new Error("Supabase Auth returned no user ID");
      return id;
    },
    async read(token, userId) {
      const query = new URLSearchParams({ user_id: `eq.${userId}`, select: "revision,tasks,cards" });
      const response = await send(`${table}?${query}`, token);
      if (!response.ok) throw new Error("Supabase workspace read failed");
      const [workspace] = await response.json();
      return workspace ?? null;
    },
    async write(token, userId, { revision, tasks, cards }) {
      const query = new URLSearchParams({ select: "revision,tasks,cards" });
      const headers = { "Content-Type": "application/json", Prefer: "return=representation" };
      const workspace = { tasks, cards, revision: revision + 1 };
      if (revision === 0) {
        query.set("on_conflict", "user_id");
        headers.Prefer += ",resolution=ignore-duplicates";
        workspace.user_id = userId;
      } else {
        query.set("user_id", `eq.${userId}`);
        query.set("revision", `eq.${revision}`);
      }
      const response = await send(`${table}?${query}`, token, {
        method: revision === 0 ? "POST" : "PATCH",
        headers,
        body: JSON.stringify(workspace),
      });
      if (!response.ok) throw new Error("Supabase workspace write failed");
      const [saved] = await response.json();
      return saved ?? null;
    },
  };
}
