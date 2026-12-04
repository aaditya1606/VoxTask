import { z } from "zod";
import { createApp } from "./app.js";
import { createSupabaseWorkspace } from "./supabaseWorkspace.js";

const config = z.object({
  SUPABASE_URL: z.url({ protocol: /^https$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
}).safeParse(process.env);

if (!config.success) {
  console.error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in server/.env. PORT defaults to 3001.");
  process.exit(1);
}

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PORT } = config.data;
const repository = createSupabaseWorkspace({ url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY });
createApp(repository).listen(PORT, "127.0.0.1", () => {
  console.log(`VoxTask API listening on http://127.0.0.1:${PORT}`);
});
