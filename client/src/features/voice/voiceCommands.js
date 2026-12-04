export function detectVoiceCommand(transcript) {
  const text = String(transcript || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");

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
    const taskTitle = addMatch[1].trim();
    return taskTitle
      ? { intent: "add_task", taskTitle }
      : { intent: "add_task_missing_title" };
  }

  // Mark/set a named task as complete/done
  const markMatch = text.match(
    /^(?:please\s+)?(?:mark|set)\s+(?:(?:the|my)\s+)?(.+?)\s+(?:as\s+)?(?:completed|complete|done)$/i,
  );

  if (markMatch) {
    const taskTitle = markMatch[1].trim();
    if (!normalizeTaskTitle(taskTitle)) {
      return { intent: "complete_task_missing_title" };
    }
    return { intent: "complete_task", taskTitle };
  }

  // Also support: "complete [task title]", "finish [task title]"
  const completeMatch = text.match(
    /^(?:please\s+)?(?:complete|finish)\s+(?:(?:the|my)\s+)?(?:task\s+)?(.+)$/i,
  );

  if (completeMatch) {
    const taskTitle = completeMatch[1].trim();
    if (!normalizeTaskTitle(taskTitle)) {
      return { intent: "complete_task_missing_title" };
    }
    return { intent: "complete_task", taskTitle };
  }

  if (/^(?:please\s+)?(?:complete|finish)$/i.test(text)) {
    return { intent: "complete_task_missing_title" };
  }

  // Delete commands:
  // "delete my C++ assignment", "remove task buy milk",
  // "erase the task buy milk", "get rid of buy milk"
  const deleteMatch = text.match(
    /^(?:please\s+)?(?:delete|remove|erase)\s+(?:(?:the|my)\s+)?(?:task\s+)?(.+)$/i,
  );

  if (deleteMatch) {
    const taskTitle = deleteMatch[1].trim();
    return normalizeTaskTitle(taskTitle)
      ? { intent: "delete_task", taskTitle }
      : { intent: "delete_task_missing_title" };
  }

  const getRidMatch = text.match(
    /^(?:please\s+)?get\s+rid\s+of\s+(?:(?:the|my)\s+)?(?:task\s+)?(.+)$/i,
  );

  if (getRidMatch) {
    const taskTitle = getRidMatch[1].trim();
    return normalizeTaskTitle(taskTitle)
      ? { intent: "delete_task", taskTitle }
      : { intent: "delete_task_missing_title" };
  }

  if (
    /^(?:please\s+)?(?:delete|remove|erase)(?:\s+(?:the|my))?(?:\s+task)?$/i.test(
      text,
    ) ||
    /^(?:please\s+)?get\s+rid\s+of(?:\s+(?:the|my))?(?:\s+task)?$/i.test(text)
  ) {
    return { intent: "delete_task_missing_title" };
  }

  return {
    intent: "unknown",
    originalText: text,
  };
}

// Check the alternative transcripts supplied by the browser.
// Alternatives are normally ordered from most to least confident.
// A later alternative may correctly hear a command word when the first
// alternative mishears it.
export function getBestVoiceCommand(result) {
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

  // Prefer a complete command with a task title over a command that
  // was recognized but is missing its task title.
  const completeCommand = alternatives.find(
    (alternative) =>
      alternative.command.intent !== "unknown" &&
      !alternative.command.intent.endsWith("_missing_title"),
  );

  const recognizedAlternative = alternatives.find(
    (alternative) => alternative.command.intent !== "unknown",
  );

  return (
    completeCommand ||
    recognizedAlternative ||
    alternatives[0] || {
      transcript: "",
      command: { intent: "unknown", originalText: "" },
      confidence: 0,
    }
  );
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
