export function detectVoiceCommand(transcript) {
  const text = String(transcript || "").trim().replace(/\s+/g, " ");
  const parsedSteps = [];
  let start = 0;

  for (const match of text.matchAll(/"[^"]*"|(?:,\s*|\s+(?:and\s+)?)then(?=\s|$)/gi)) {
    const separator = match[0];
    if (separator.startsWith('"')) continue;
    if (!separator.startsWith(",") && detectSingleCommand(text.slice(match.index + separator.length)).intent === "unknown") {
      continue;
    }
    parsedSteps.push(detectSingleCommand(text.slice(start, match.index)));
    start = match.index + separator.length;
  }
  if (!parsedSteps.length) return detectSingleCommand(text);
  parsedSteps.push(detectSingleCommand(text.slice(start)));
  return { intent: "sequence", steps: parsedSteps };
}

function detectSingleCommand(transcript) {
  const text = String(transcript || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
  const commandText = text.replace(/^(?:can|could|would) you(?: please)?\s+/i, "");

  if (!text) {
    return { intent: "unknown", originalText: "" };
  }

  // Show task filters
  const filterMatch = text.match(
    /^(?:please\s+)?(?:show|display|view|list)(?:\s+me)?\s+(?:my\s+)?(all|pending|completed)(?:\s+tasks?)?$/i,
  );

  if (filterMatch) {
    return {
      intent: "show_tasks",
      filter: filterMatch[1].toLowerCase(),
    };
  }

  // Add a task: "add task buy milk", "create a task called buy milk"
  const addMatch = text.match(
    /^(?:please\s+)?(?:add|create)\s+(?:(?:a|the)\s+)?(?:new\s+)?task\b(?:\s+(?:to|called|named))?\s*[:,-]?\s*(.*)$/i,
  );

  if (addMatch) {
    const taskTitle = addMatch[1].trim().replace(/^"([^"]*)"$/, "$1").trim();
    return taskTitle
      ? { intent: "add_task", taskTitle }
      : { intent: "add_task_missing_title" };
  }

  // Mark/set a named task as complete or pending
  const markMatch = commandText.match(
    /^(?:please\s+)?(?:mark|set)\s+(?:(?:the|my)\s+)?(.+?)\s+(?:as\s+)?(completed|complete|done|finished|pending)$/i,
  );

  if (markMatch) {
    const taskTitle = stripTaskPrefix(markMatch[1]);
    const intent = markMatch[2].toLowerCase() === "pending" ? "reopen_task" : "complete_task";
    return normalizeTaskTitle(taskTitle) ? { intent, taskTitle } : { intent: `${intent}_missing_title` };
  }

  // Also support: "complete [task title]", "finish [task title]"
  const completeMatch = commandText.match(
    /^(?:please\s+)?(?:complete|finish)\s+(?:(?:the|my)\s+)?(.+)$/i,
  );

  if (completeMatch) {
    const taskTitle = stripTaskPrefix(completeMatch[1]);
    if (!normalizeTaskTitle(taskTitle)) {
      return { intent: "complete_task_missing_title" };
    }
    return { intent: "complete_task", taskTitle };
  }

  if (/^(?:please\s+)?(?:complete|finish)$/i.test(commandText)) {
    return { intent: "complete_task_missing_title" };
  }

  const reopenMatch = commandText.match(/^(?:please\s+)?re-?open(?:\s+(?:(?:the|my)\s+)?(.+))?$/i);
  if (reopenMatch) {
    const taskTitle = stripTaskPrefix(reopenMatch[1] || "");
    return normalizeTaskTitle(taskTitle)
      ? { intent: "reopen_task", taskTitle }
      : { intent: "reopen_task_missing_title" };
  }

  const renameMatch = commandText.match(/^(?:please\s+)?rename(?:\s+(.+))?$/i);
  if (renameMatch) return parseTaskRename(renameMatch[1] || "");

  // Delete commands:
  // "delete my C++ assignment", "remove task buy milk",
  // "erase the task buy milk", "get rid of buy milk"
  const deleteMatch = commandText.match(
    /^(?:please\s+)?(?:delete|remove|erase|get\s+rid\s+of)(?:\s+(?:(?:the|my)\s+)?(.+))?$/i,
  );

  if (deleteMatch) {
    const taskTitle = stripTaskPrefix(deleteMatch[1] || "");
    return normalizeTaskTitle(taskTitle)
      ? { intent: "delete_task", taskTitle }
      : { intent: "delete_task_missing_title" };
  }

  return {
    intent: "unknown",
    originalText: text,
  };
}

function stripTaskPrefix(title) {
  return title.replace(/^task(?:\s+(?:called|named)\b)?(?:\s+|$)/i, "").trim();
}

function parseTaskRename(input) {
  const quotedSource = input.match(/^"([^"]+)"\s+to\s+(.+)$/i);
  const quotedDestination = input.match(/^([^"]+)\s+to\s+("[^"]*")$/i);
  const quoted = quotedSource ?? quotedDestination;
  const parts = quoted ? quoted.slice(1) : input.split(/\s+to\s+/i);

  // Without quotes, more than one separator could point to a different task.
  if (parts.length !== 2 || (!quotedSource && parts[0].includes('"'))) {
    return { intent: "rename_task_missing_title" };
  }
  const taskTitle = quotedSource ? parts[0].trim()
    : stripTaskPrefix(parts[0].replace(/^(?:the|my)\s+(?=task\b)/i, ""));
  const newTitle = parts[1].replace(/^"([^"]*)"$/, "$1").trim();
  return normalizeTaskTitle(taskTitle) && newTitle && !newTitle.includes('"')
    ? { intent: "rename_task", taskTitle, newTitle }
    : { intent: "rename_task_missing_title" };
}

// Check the alternative transcripts supplied by the browser.
// Alternatives are normally ordered from most to least confident.
// A later alternative may correctly hear a command word when the first
// alternative mishears it.
export function getBestVoiceCommand(result, tasks = []) {
  const alternatives = [];

  if (result) {
    for (let index = 0; index < result.length; index += 1) {
      const alternative = result[index];
      const transcript = alternative?.transcript?.trim() || "";

      if (transcript) {
        alternatives.push({
          transcript,
          command: detectVoiceCommand(transcript),
          confidence: alternative?.confidence ?? 0,
        });
      }
    }
  }

  const recognizedAlternative = alternatives.find(
    (alternative) => alternative.command.intent !== "unknown",
  );
  const recognizedIntent = recognizedAlternative?.command.intent;
  // Keep an already-recognized action when asking alternatives for its missing title.
  const expectedIntent = recognizedIntent?.replace(/_missing_title$/, "");
  const completeCommand = alternatives.find(
    (alternative) => alternative.command.intent === expectedIntent,
  );

  const selected =
    completeCommand ||
    recognizedAlternative ||
    alternatives[0] || {
      transcript: "",
      command: { intent: "unknown", originalText: "" },
      confidence: 0,
    };

  const { intent, taskTitle } = selected.command;
  if (!["complete_task", "delete_task", "reopen_task"].includes(intent)) return selected;
  if (findMatchingTasks(taskTitle, tasks).length) return selected;

  // Only recover an unmatched title when the same action points to one task.
  const candidates = alternatives
    .filter((alternative) => alternative !== selected && alternative.command.intent === intent)
    .map((alternative) => ({
      alternative,
      matches: findMatchingTasks(alternative.command.taskTitle, tasks),
    }))
    .filter(({ matches }) => matches.length > 0);
  const first = candidates[0];
  const consistent = first && candidates.every(({ matches }) =>
    matches.length === 1 && matches[0].id === first.matches[0].id,
  );
  return consistent ? first.alternative : selected;
}

// ==========================================
// 3. NORMALIZE TASK TITLES
// ==========================================

export function normalizeTaskTitle(title) {
  return (
    String(title || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")

      // Normalize spoken C++ variations
      .replace(/\bc\s+plus\s+plus\b/g, "cplusplus")
      .replace(/\bc\s*\+\s*\+/g, "cplusplus")

      // Normalize spoken C# variations
      .replace(/\bc\s+sharp\b/g, "csharp")
      .replace(/\bc\s*#/g, "csharp")

      // Normalize common mathematics variations
      .replace(/\bmathematics\b|\bmaths\b/g, "math")

      // Normalize revision and revise
      .replace(/\brevision\b|\brevise\b|\brevising\b/g, "revis")

      // Remove unnecessary punctuation
      .replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ")

      // Remove command-related filler words
      .replace(
        /\b(please|my|the|a|an|task|tasks|complete|completed|finish|finished|mark|set|as|done|to|for|of|and)\b/g,
        " ",
      )

      .replace(/\s+/g, " ")
      .trim()
  );
}

// ==========================================
// 4. FIND MATCHING TASKS
// ==========================================

export function findMatchingTasks(requestedTitle, tasks) {
  const searchTitle = normalizeTaskTitle(requestedTitle);

  if (!searchTitle) {
    return [];
  }

  // First: search for exact normalized matches
  const exactMatches = tasks.filter(
    (task) => normalizeTaskTitle(task.title) === searchTitle,
  );

  if (exactMatches.length > 0) {
    return exactMatches;
  }

  // Split the requested title into individual words
  const requestedWords = searchTitle.split(" ").filter(Boolean);

  // Avoid unsafe partial matches using just one word
  if (requestedWords.length < 2) {
    return [];
  }

  // Find tasks containing all requested words
  const matchingTasks = tasks.filter((task) => {
    const taskWords = normalizeTaskTitle(task.title).split(" ").filter(Boolean);

    if (taskWords.length === 0) return false;

    const allRequestedWordsFound = requestedWords.every((word) =>
      taskWords.includes(word),
    );

    const allTaskWordsFound = taskWords.every((word) =>
      requestedWords.includes(word),
    );

    return allRequestedWordsFound || allTaskWordsFound;
  });

  return matchingTasks;
}

export function findCommandTasks(command, tasks) {
  const matches = findMatchingTasks(command.taskTitle, tasks);
  if (command.intent !== "complete_task") return matches;
  const seriesId = matches[0]?.seriesId;
  if (seriesId === undefined || !matches.every((task) => task.seriesId === seriesId)) return matches;
  const pending = matches.filter((task) => !task.completed);
  return pending.length === 1 ? pending : matches;
}
