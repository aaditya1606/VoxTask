import assert from "node:assert/strict";
import test from "node:test";
import {
  boardDays,
  boardGroups,
  boardHours,
  cardIsVisible,
  deleteCardKeepingTasks,
  loadBoardCards,
  localDateKey,
  renameBoardCard,
} from "../client/src/features/board/boardModel.js";
import { createTask } from "../client/src/features/tasks/taskModel.js";

test("legacy tasks retain their categories and explicit board cards can be empty", () => {
  const legacy = { id: 7, title: "Read a chapter", category: "Study", priority: "Low", completed: false };
  const newTask = createTask(" Review notes ", "Study");
  const groups = boardGroups([legacy, newTask], [{ name: "Personal", date: "", hour: "" }]);

  assert.deepEqual(groups.map((group) => group.name), ["Personal", "Study"]);
  assert.deepEqual(groups[0].tasks, []);
  assert.deepEqual(groups[1].tasks, [legacy, newTask]);
  assert.equal(newTask.title, "Review notes");
  assert.equal(createTask("New task").category, "General");
});

test("date and hour filters keep unscheduled cards and only exclude mismatches", () => {
  const dated = { name: "Study", date: "2026-12-04", hour: "10:00" };
  const unscheduled = { name: "Personal", date: "", hour: "" };
  assert.equal(cardIsVisible(dated, "2026-12-04", ""), true);
  assert.equal(cardIsVisible(dated, "2026-12-04", "11:00"), false);
  assert.equal(cardIsVisible(dated, "2026-12-05", ""), false);
  assert.equal(cardIsVisible(unscheduled, "2026-12-05", "11:00"), true);
});

test("the time rail covers midnight through 11 PM and saves off-hour schedules", () => {
  assert.equal(boardHours.length, 24);
  assert.deepEqual(boardHours[0], ["00:00", "12 AM"]);
  assert.deepEqual(boardHours[12], ["12:00", "12 PM"]);
  assert.deepEqual(boardHours[23], ["23:00", "11 PM"]);
  const card = { name: "Evening review", date: "", hour: "23:00" };
  assert.deepEqual(loadBoardCards({ getItem: () => JSON.stringify([card]) }), [card]);
  assert.equal(cardIsVisible(card, "2026-12-04", ""), true);
  assert.equal(cardIsVisible(card, "2026-12-04", "00:00"), false);
});

test("the date strip shows one calendar month including both endpoints", () => {
  const days = boardDays("2024-02-27").map(localDateKey);
  assert.deepEqual(days.slice(0, 4), ["2024-02-27", "2024-02-28", "2024-02-29", "2024-03-01"]);
  assert.equal(days.at(-1), "2024-03-27");
  assert.equal(days.length, 30);
  assert.equal(boardDays("2026-12-04").length, 32);
  assert.equal(localDateKey(boardDays("2026-12-04").at(-1)), "2027-01-04");
});

test("month-end ranges stop at the last available day", () => {
  assert.equal(localDateKey(boardDays("2024-01-31").at(-1)), "2024-02-29");
  assert.equal(localDateKey(boardDays("2026-01-31").at(-1)), "2026-02-28");
  assert.equal(localDateKey(boardDays("9999-12-07").at(-1)), "9999-12-31");
});

test("board settings reject impossible dates, unknown times, and duplicate names", () => {
  const read = (cards) => loadBoardCards({ getItem: () => JSON.stringify(cards) });
  const card = { name: "Study", date: "2026-12-04", hour: "10:00" };
  assert.deepEqual(read([card]), [card]);
  assert.deepEqual(loadBoardCards({ getItem: () => null }), []);
  assert.throws(() => read([{ ...card, date: "2026-02-29" }]), /Invalid saved board cards/);
  assert.throws(() => read([{ ...card, hour: "10:30" }]), /Invalid saved board cards/);
  assert.throws(() => read([card, card]), /Invalid saved board cards/);
});

test("deleting a card moves its tasks without losing their details", () => {
  const tasks = [
    { id: 1, title: "Finish draft", category: "Study", completed: true, priority: "High", dueDate: "2026-12-07" },
    { id: 2, title: "Plan tomorrow", category: "Personal", completed: false, priority: "Low" },
  ];
  let saved;
  let removed;
  const result = deleteCardKeepingTasks("Study", tasks, {
    saveTaskList(next) { saved = next; return true; },
    removeCard(name) { removed = name; return true; },
  });
  assert.deepEqual(result, { status: "deleted", destination: "General", taskCount: 1 });
  assert.equal(removed, "Study");
  assert.deepEqual(saved, [{ ...tasks[0], category: "General" }, tasks[1]]);
  assert.equal(tasks[0].category, "Study");
  assert.equal(deleteCardKeepingTasks("General", saved, {
    saveTaskList(next) { assert.equal(next[0].category, "Unsorted"); return true; },
    removeCard() { return true; },
  }).destination, "Unsorted");
});

test("deleting an empty card does not write the task list", () => {
  const result = deleteCardKeepingTasks("Empty", [], {
    saveTaskList() { assert.fail("An empty card has no tasks to save"); },
    removeCard(name) { assert.equal(name, "Empty"); return true; },
  });
  assert.deepEqual(result, { status: "deleted", destination: "General", taskCount: 0 });
});

test("a task storage failure prevents the card write, and a card storage failure restores task categories", () => {
  const tasks = [{ id: 1, category: "Study" }];
  assert.equal(deleteCardKeepingTasks("Study", tasks, {
    saveTaskList() { return false; },
    removeCard() { assert.fail("Keep the card when the task move cannot be saved"); },
  }).status, "move-failed");

  const writes = [];
  assert.equal(deleteCardKeepingTasks("Study", tasks, {
    saveTaskList(next) { writes.push(next); return true; },
    removeCard() { return false; },
  }).status, "delete-failed");
  assert.deepEqual(writes, [[{ id: 1, category: "General" }], tasks]);

  let attempts = 0;
  assert.deepEqual(deleteCardKeepingTasks("Study", tasks, {
    saveTaskList() { return ++attempts === 1; },
    removeCard() { return false; },
  }), { status: "tasks-moved", destination: "General" });
});

test("renaming a card preserves its schedule and task details", () => {
  const cards = [{ name: "Study", date: "2026-12-04", hour: "23:00" }];
  const tasks = [{ id: 1, category: "Study", dueDate: "2026-12-04", completed: true }];
  assert.equal(renameBoardCard("Study", "Research", tasks, cards, {
    saveTaskList(next) { assert.deepEqual(next, [{ ...tasks[0], category: "Research" }]); return true; },
    saveCardList(next) { assert.deepEqual(next, [{ ...cards[0], name: "Research" }]); return true; },
  }), "renamed");
  assert.equal(renameBoardCard("Study", "other", tasks, [...cards, { name: "Other" }], {}), "duplicate");
  assert.equal(renameBoardCard("Study", "Research", tasks, [], {
    saveTaskList() { return true; },
    saveCardList() { assert.fail("An implicit card has no saved schedule"); },
  }), "renamed");
  const written = [];
  assert.equal(renameBoardCard("Study", "Research", tasks, cards, {
    saveTaskList(next) { written.push(next); return true; },
    saveCardList() { return false; },
  }), "card-write-failed");
  assert.deepEqual(written, [[{ ...tasks[0], category: "Research" }], tasks]);
});
