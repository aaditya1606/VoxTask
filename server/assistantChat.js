import { z } from "zod";
import { createGroqCompletion } from "./groqCompletion.js";

const questionText = z.string().trim().min(1).max(600);
const replyText = z.string().trim().min(1).max(1600);
const replySchema = z.strictObject({ reply: replyText });

export const chatInput = z.strictObject({
  question: questionText,
  history: z.array(z.strictObject({ question: questionText, reply: replyText })).max(3),
});

const responseFormat = {
  type: "json_schema",
  json_schema: {
    name: "assistant_reply",
    strict: true,
    schema: {
      type: "object",
      properties: { reply: { type: "string" } },
      required: ["reply"],
      additionalProperties: false,
    },
  },
};

export function createGroqChat(options) {
  const complete = createGroqCompletion(options);
  return async function replyToQuestion({ question, history }) {
    const messages = [
      {
        role: "system",
        content: "You are VoxTask’s planning assistant. Help with planning, prioritizing, and breaking down tasks. " +
          "Use the recent question-and-reply history as context for the latest question. " +
          "Ask a concise clarifying question if needed. " +
          "You cannot read or change the workspace. Never claim that you performed a task action. " +
          "Reply in the user’s language, in plain text, under 1600 characters.",
      },
      { role: "user", content: JSON.stringify({ question, history }) },
    ];
    const response = await complete(messages, responseFormat);
    return response === null ? { rateLimited: true } : replySchema.parse(response);
  };
}
