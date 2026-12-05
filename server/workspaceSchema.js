import { z } from "zod";
import { isLocalDateKey } from "../client/src/lib/localDate.js";
import { isReminderInstant, reminderRepeatOptions } from "../client/src/features/tasks/taskReminders.js";

const id = z.union([z.number().finite(), z.string().min(1)]);
const date = z.string().refine((value) => value === "" || isLocalDateKey(value));
const subtask = z.looseObject({ id, title: z.string(), completed: z.boolean() });
const task = z.looseObject({
  id,
  title: z.string(),
  category: z.string(),
  priority: z.string(),
  completed: z.boolean(),
  completedOn: z.string().refine(isLocalDateKey).optional(),
  dueDate: date.optional(),
  reminderAt: z.string().refine(isReminderInstant).optional(),
  reminderRepeat: z.enum(reminderRepeatOptions.map(([value]) => value)).optional(),
  repeat: z.enum(["daily", "weekly", "monthly", ""]).optional(),
  repeatDay: z.number().int().min(1).max(31).optional(),
  seriesId: id.optional(),
  generatedNext: z.boolean().optional(),
  subtasks: z.array(subtask).optional(),
}).refine((item) => !item.reminderRepeat || Boolean(item.reminderAt));
const card = z.looseObject({
  name: z.string().min(1),
  date,
  hour: z.string().regex(/^(?:(?:[01][0-9]|2[0-3]):00)?$/),
});

function uniqueBy(items, key) {
  return new Set(items.map(key)).size === items.length;
}

export const workspaceWrite = z.strictObject({
  revision: z.number().int().min(0).max(2_147_483_646),
  tasks: z.array(task).refine((tasks) => uniqueBy(tasks, ({ id: taskId }) => String(taskId))),
  cards: z.array(card).refine((cards) => uniqueBy(cards, ({ name }) => name)),
});
