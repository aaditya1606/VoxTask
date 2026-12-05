import { z } from "zod";
import { createApp } from "./app.js";
import { createGroqAnalyticsInsights } from "./analyticsInsights.js";
import { createGroqChat } from "./assistantChat.js";
import { createGroqCardSuggestion } from "./cardSuggestions.js";
import { createGroqDailyPlan } from "./dailyPlan.js";
import { createGroqPriority } from "./prioritySuggestions.js";
import { createGroqSuggestions } from "./subtaskSuggestions.js";
import { createSupabaseWorkspace } from "./supabaseWorkspace.js";

const config = z.object({
  SUPABASE_URL: z.url({ protocol: /^https$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  GROQ_API_KEY: z.string().trim().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
}).safeParse(process.env);

if (!config.success) {
  console.error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in server/.env. PORT defaults to 3001.");
  process.exit(1);
}

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, GROQ_API_KEY, PORT } = config.data;
const repository = createSupabaseWorkspace({ url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY });
const suggestSubtasks = GROQ_API_KEY ? createGroqSuggestions({ key: GROQ_API_KEY }) : undefined;
const replyToQuestion = GROQ_API_KEY ? createGroqChat({ key: GROQ_API_KEY }) : undefined;
const suggestPriority = GROQ_API_KEY ? createGroqPriority({ key: GROQ_API_KEY }) : undefined;
const suggestCard = GROQ_API_KEY ? createGroqCardSuggestion({ key: GROQ_API_KEY }) : undefined;
const generateDailyPlan = GROQ_API_KEY ? createGroqDailyPlan({ key: GROQ_API_KEY }) : undefined;
const generateInsights = GROQ_API_KEY ? createGroqAnalyticsInsights({ key: GROQ_API_KEY }) : undefined;
createApp(repository, { suggestSubtasks, replyToQuestion, suggestPriority, suggestCard, generateDailyPlan, generateInsights }).listen(PORT, "127.0.0.1", () => {
  console.log(`VoxTask API listening on http://127.0.0.1:${PORT}`);
});
