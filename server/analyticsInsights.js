import { z } from "zod";
import { createGroqCompletion } from "./groqCompletion.js";

const count = z.int().nonnegative();
export const analyticsInput = z.strictObject({
  total: count,
  completed: count,
  streak: count,
  daily: z.array(count).min(1).max(31),
}).refine(({ total, completed, streak, daily }) =>
  total > 0 && completed <= total && streak <= completed &&
  daily.reduce((sum, day) => sum + day, 0) <= completed);

const insightOutput = z.strictObject({ insight: z.string().trim().min(1).max(450) });
const responseFormat = {
  type: "json_schema",
  json_schema: {
    name: "analytics_insight",
    strict: true,
    schema: {
      type: "object",
      properties: { insight: { type: "string" } },
      required: ["insight"],
      additionalProperties: false,
    },
  },
};

export function createGroqAnalyticsInsights(options) {
  const complete = createGroqCompletion(options);
  return async function generateInsights(input) {
    const summary = analyticsInput.parse(input);
    const response = await complete([
      { role: "system", content: "Give one grounded observation and one actionable suggestion in plain English, under 450 characters. Total and completed describe the current workspace. Streak is the current run of days with completions. Daily is the selected period's dated completions in chronological order. Zero can reflect missing historical dates. Do not infer task content, causes, dates, or trends across periods." },
      { role: "user", content: JSON.stringify(summary) },
    ], responseFormat);
    return response === null ? { rateLimited: true } : insightOutput.parse(response);
  };
}
