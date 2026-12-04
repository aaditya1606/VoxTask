import assert from "node:assert/strict";
import test from "node:test";
import {
  detectVoiceCommand,
  findMatchingTasks,
  getBestVoiceCommand,
} from "../client/src/features/voice/voiceCommands.js";

test("recognizes task actions and all three voice filters", () => {
  assert.deepEqual(detectVoiceCommand("Please add a task called buy milk."), {
    intent: "add_task",
    taskTitle: "buy milk",
  });
  assert.deepEqual(detectVoiceCommand("Mark my C plus plus assignment as done"), {
    intent: "complete_task",
    taskTitle: "C plus plus assignment",
  });
  assert.deepEqual(detectVoiceCommand("Get rid of buy milk"), {
    intent: "delete_task",
    taskTitle: "buy milk",
  });
  for (const filter of ["all", "pending", "completed"]) {
    assert.deepEqual(detectVoiceCommand(`Show me my ${filter} tasks`), {
      intent: "show_tasks",
      filter,
    });
  }
});

test("separates missing task titles from ordinary dictation", () => {
  assert.equal(detectVoiceCommand("add task").intent, "add_task_missing_title");
  assert.equal(detectVoiceCommand("complete").intent, "complete_task_missing_title");
  assert.equal(detectVoiceCommand("delete task").intent, "delete_task_missing_title");
  assert.equal(detectVoiceCommand("Add taskmaster").intent, "unknown");
});

test("keeps normalized exact matches, duplicate matches, and partial safeguards", () => {
  const assignment = { title: "Complete C++ assignment" };
  const milk = { title: "Buy milk" };
  const duplicate = { title: "Buy the milk" };
  const partial = { title: "Buy fresh milk today" };
  const tasks = [assignment, milk, duplicate, partial];

  assert.deepEqual(findMatchingTasks("C plus plus assignment", tasks), [assignment]);
  assert.deepEqual(findMatchingTasks("buy milk", tasks), [milk, duplicate]);
  assert.deepEqual(findMatchingTasks("fresh milk", tasks), [partial]);
  assert.deepEqual(findMatchingTasks("milk", tasks), []);
});

test("rejects empty normalized titles and preserves non-Latin title matching", () => {
  const punctuation = { title: "!!!" };
  const hindi = { title: "दूध खरीदना" };
  assert.deepEqual(findMatchingTasks("buy milk", [punctuation, hindi]), []);
  assert.deepEqual(findMatchingTasks("दूध खरीदना", [punctuation, hindi]), [hindi]);
});

test("prefers a complete alternate command and retains the dictation fallback", () => {
  const command = getBestVoiceCommand([
    { transcript: "complete", confidence: 0.9 },
    { transcript: "finish the C sharp assignment", confidence: 0.3 },
  ]);
  assert.equal(command.command.intent, "complete_task");
  const dictation = getBestVoiceCommand([{ transcript: "groceries for tomorrow" }]);
  assert.equal(dictation.command.intent, "unknown");
  assert.equal(dictation.transcript, "groceries for tomorrow");
});
