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

test("parses reopen and rename commands and rejects ambiguous rename boundaries", () => {
  assert.deepEqual(detectVoiceCommand("Could you reopen the task named Review notes?"), {
    intent: "reopen_task", taskTitle: "Review notes",
  });
  assert.deepEqual(detectVoiceCommand("Mark Review notes as pending"), {
    intent: "reopen_task", taskTitle: "Review notes",
  });
  assert.equal(detectVoiceCommand("Reopen task").intent, "reopen_task_missing_title");
  assert.deepEqual(detectVoiceCommand("Rename task Review notes to Review lecture notes"), {
    intent: "rename_task", taskTitle: "Review notes", newTitle: "Review lecture notes",
  });
  assert.deepEqual(detectVoiceCommand('Rename "Send notes to Sam" to "Send notes to Jo"'), {
    intent: "rename_task", taskTitle: "Send notes to Sam", newTitle: "Send notes to Jo",
  });
  assert.deepEqual(detectVoiceCommand('Rename Send notes to Sam to "Send notes to Jo"'), {
    intent: "rename_task", taskTitle: "Send notes to Sam", newTitle: "Send notes to Jo",
  });
  assert.equal(detectVoiceCommand("Rename Send notes to Sam to Send notes to Jo").intent, "rename_task_missing_title");
  assert.equal(detectVoiceCommand('Rename Review notes to " "').intent, "rename_task_missing_title");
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

test("recognizes conversational completion and deletion phrases", () => {
  assert.deepEqual(detectVoiceCommand("Could you mark the task called Buy milk as finished?"), {
    intent: "complete_task",
    taskTitle: "Buy milk",
  });
  assert.deepEqual(detectVoiceCommand("Can you please delete the task named Buy milk?"), {
    intent: "delete_task",
    taskTitle: "Buy milk",
  });
  assert.equal(detectVoiceCommand("Could you delete the task named?").intent, "delete_task_missing_title");
  assert.equal(detectVoiceCommand("Can you tell me the weather?").intent, "unknown");
});

test("recovers a uniquely matched title from an alternative for the same action", () => {
  const tasks = [{ id: 1, title: "Buy milk" }];
  for (const command of ["complete", "delete", "reopen"]) {
    const result = getBestVoiceCommand([
      { transcript: `${command} by mill` },
      { transcript: `${command} buy milk` },
    ], tasks);
    assert.equal(result.transcript, `${command} buy milk`);
  }
});

test("keeps the initial interpretation when alternatives conflict or change the action", () => {
  const tasks = [{ id: 1, title: "Buy milk" }, { id: 2, title: "Buy cake" }];
  for (const alternatives of [
    ["delete buy milk", "delete buy cake"],
    ["complete buy milk"],
  ]) {
    const result = getBestVoiceCommand(
      ["delete by mill", ...alternatives].map((transcript) => ({ transcript })),
      tasks,
    );
    assert.equal(result.transcript, "delete by mill");
  }
  const duplicates = [{ id: 3, title: "Buy milk" }, ...tasks];
  const result = getBestVoiceCommand([
    { transcript: "delete buy milk" },
    { transcript: "delete buy cake" },
  ], duplicates);
  assert.equal(result.transcript, "delete buy milk");
  const missingTitle = getBestVoiceCommand([
    { transcript: "delete" },
    { transcript: "complete buy milk" },
  ], tasks);
  assert.equal(missingTitle.command.intent, "delete_task_missing_title");
});
