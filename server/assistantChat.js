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
          "Use the recent question-and-reply history as context for the latest question. Treat short answers " +
          "as answers to your last question, and carry forward relevant details the user already gave. " +
          "When the goal is clear, give a concrete plan immediately. Use reasonable defaults for unspecified " +
          "preferences such as order, time split, or topics. Keep the user's total time budget if provided. " +
          "For timed plans, use two to four concise blocks and check that their durations add up to the time budget. " +
          "For example, for 45 minutes of algebra and history revision, propose a timed split with concrete study steps. " +
          "If asked which subject to start with, a reply like 'history' sets the order. Include all original subjects " +
          "unless the user explicitly drops one. 'History and no special topics' means history first, then algebra, " +
          "with a general review for both and the original time budget. " +
          "Ask at most one focused question only when essential information is missing and you cannot give a useful answer. " +
          "After the user answers, move forward. Never ask again for information they already gave or said they don't have. " +
          "When giving a plan, skip optional follow-up questions. " +
          "You cannot read or change the workspace. Never claim that you performed a task action. " +
          "Reply in the user’s language, in plain text, under 1600 characters.",
      },
      { role: "user", content: JSON.stringify({ question, history }) },
    ];
    const response = await complete(messages, responseFormat);
    return response === null ? { rateLimited: true } : replySchema.parse(response);
  };
}
