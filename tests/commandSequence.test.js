import assert from "node:assert/strict";
import { test } from "node:test";
import { planCommandSequence } from "../client/src/features/voice/commandSequence.js";
import { detectVoiceCommand, getBestVoiceCommand } from "../client/src/features/voice/voiceCommands.js";

test("parses explicit and spoken sequences while preserving quoted and ordinary titles", () => {
  const text = "Add task Buy milk, then complete Buy milk and then show completed tasks";
  assert.deepEqual(detectVoiceCommand(text), {
    intent: "sequence",
    steps: [
      { intent: "add_task", taskTitle: "Buy milk" },
      { intent: "complete_task", taskTitle: "Buy milk" },
      { intent: "show_tasks", filter: "completed" },
    ],
  });
  assert.deepEqual(detectVoiceCommand('Add task "Read this, then complete the summary"'), {
    intent: "add_task", taskTitle: "Read this, then complete the summary",
  });
  assert.equal(detectVoiceCommand("Add task Read And Then There Were None").intent, "add_task");
  const result = getBestVoiceCommand([{ transcript: "Complete Buy milk" }, { transcript: text }]);
  assert.equal(result.command.intent, "complete_task");
});

test("plans dependent changes against the draft and preserves task details", () => {
  const original = [{
    id: 1, title: "Read lecture notes", completed: true, priority: "High", category: "Study",
    dueDate: "2028-01-14", subtasks: [{ id: "a", title: "Check formulas", completed: false }],
  }];
  const parsed = detectVoiceCommand(
    "Rename Read lecture notes to Read calculus notes, then reopen Read calculus notes, then show pending tasks",
  );
  const plan = planCommandSequence(parsed.steps, original);
  assert.deepEqual(plan.tasks, [{ ...original[0], title: "Read calculus notes", completed: false }]);
  assert.equal(plan.filter, "pending");
  assert.deepEqual(plan.deletions, []);
  assert.equal(original[0].title, "Read lecture notes");
});

test("rejects incomplete or ambiguous sequences without applying any planned change", () => {
  const original = [
    { id: 1, title: "Buy whole milk", completed: false },
    { id: 2, title: "Buy skim milk", completed: false },
  ];
  for (const text of [
    "Add task Paper towels, then complete buy milk",
    "Add task Paper towels, then do something else",
    "Add task Paper towels, then delete",
  ]) {
    const { steps } = detectVoiceCommand(text);
    assert.match(planCommandSequence(steps, original).error, /^Step 2: .*No steps were applied\.$/);
    assert.equal(original.length, 2);
  }
});

test("plans every deletion for review and records the last previously saved task for undo", () => {
  const original = [
    { id: 1, title: "Stale draft", completed: false },
    { id: 2, title: "Old notes", completed: false },
  ];
  const parsed = detectVoiceCommand(
    "Delete Stale draft, then delete Old notes, then add task Temporary notes, then delete Temporary notes",
  );
  const plan = planCommandSequence(parsed.steps, original);
  assert.deepEqual(plan.tasks, []);
  assert.deepEqual(plan.deletions.slice(0, 2), [1, 2]);
  assert.equal(plan.deletions.length, 3);
  assert.deepEqual(plan.lastDeletion, { task: original[1], index: 0 });
  assert.equal(original.length, 2);
});
