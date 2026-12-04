import { useEffect, useRef, useState } from "react";
import "./App.css";

// ==========================================
// 1. INITIAL SAMPLE TASKS
// ==========================================

const sampleTasks = [
  {
    id: 1,
    title: "Complete C++ assignment",
    category: "Study",
    priority: "High",
    completed: false,
  },
  {
    id: 2,
    title: "Revise Engineering Mathematics",
    category: "Study",
    priority: "Medium",
    completed: false,
  },
  {
    id: 3,
    title: "Update GitHub README",
    category: "Personal",
    priority: "Low",
    completed: true,
  },
];

// ==========================================
// 2. VOICE COMMAND DETECTION
// ==========================================

function detectVoiceCommand(transcript) {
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
    /^(?:please\s+)?(?:add|create)\s+(?:(?:a|the)\s+)?(?:new\s+)?task(?:\s+(?:to|called|named))?\s*[:,-]?\s*(.*)$/i,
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
function getBestVoiceCommand(result) {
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

function normalizeTaskTitle(title) {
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
      .replace(/[^a-z0-9\s]/g, " ")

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

function findMatchingTasks(requestedTitle, tasks) {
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

// ==========================================
// 5. MAIN APP COMPONENT
// ==========================================

function App() {
  // Task-related states
  const [tasks, setTasks] = useState(() => {
    try {
      const savedTasks = window.localStorage.getItem("voxtask_tasks");

      if (savedTasks !== null) {
        const parsedTasks = JSON.parse(savedTasks);

        if (Array.isArray(parsedTasks)) {
          return parsedTasks;
        }
      }

      return sampleTasks;
    } catch (error) {
      console.error("Error loading tasks:", error);
      return sampleTasks;
    }
  });

  // Keep the latest task list available to asynchronous speech callbacks.
  const tasksRef = useRef(tasks);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const [newTask, setNewTask] = useState("");
  const [message, setMessage] = useState("");

  // Editing states
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editedTitle, setEditedTitle] = useState("");

  // Filter state
  const [activeFilter, setActiveFilter] = useState("all");

  // Voice recognition states
  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const recognitionRef = useRef(null);

  // ========================================
  // 6. LOCAL STORAGE
  // ========================================

  useEffect(() => {
    try {
      window.localStorage.setItem("voxtask_tasks", JSON.stringify(tasks));
    } catch (error) {
      console.error("Error saving tasks:", error);
    }
  }, [tasks]);

  // Cleanup speech recognition
  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;

      if (recognition) {
        recognition.onend = null;
        recognition.onerror = null;

        try {
          recognition.abort();
        } catch (error) {
          console.error("Speech cleanup error:", error);
        }

        recognitionRef.current = null;
      }
    };
  }, []);

  // ========================================
  // 7. MANUAL TASK CREATION
  // ========================================

  function handleAddTask(event) {
    event.preventDefault();

    const taskTitle = newTask.trim();

    if (!taskTitle) {
      setMessage("Please enter a task first.");
      return;
    }

    const task = {
      id: Date.now(),
      title: taskTitle,
      category: "General",
      priority: "Medium",
      completed: false,
    };

    setTasks((previousTasks) => [task, ...previousTasks]);

    setNewTask("");
    setMessage("");
    setVoiceMessage("");
    setActiveFilter("all");
  }

  // ========================================
  // 8. VOICE TASK CREATION
  // ========================================

  function handleVoiceAddTask(taskTitle) {
    const title = taskTitle.trim();

    if (!title) {
      setVoiceMessage("Please provide a task title.");
      return;
    }

    const task = {
      id: Date.now(),
      title,
      category: "General",
      priority: "Medium",
      completed: false,
    };

    setTasks((previousTasks) => [task, ...previousTasks]);

    setNewTask("");
    setMessage("");
    setActiveFilter("all");

    setVoiceMessage(`Task added successfully: ${title}`);
  }

  // ========================================
  // 9. COMPLETE TASK MANUALLY
  // ========================================

  function handleToggleTask(taskId) {
    setTasks((previousTasks) =>
      previousTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              completed: !task.completed,
            }
          : task,
      ),
    );
  }

  // ========================================
  // 10. COMPLETE TASK THROUGH VOICE
  // ========================================

  function handleVoiceCompleteTask(requestedTitle) {
    const title = String(requestedTitle || "").trim();

    if (!normalizeTaskTitle(title)) {
      setVoiceMessage(
        "I heard a completion command, but not the task name. Try: 'Complete [task title]'.",
      );
      return;
    }

    console.log("Searching for task:", title);

    // Read the latest state, even if speech recognition started before a task update.
    const currentTasks = tasksRef.current;
    const matchingTasks = findMatchingTasks(title, currentTasks);

    console.log("Matching tasks:", matchingTasks);

    if (matchingTasks.length === 0) {
      setVoiceMessage(
        `I couldn't find a task matching "${title}". Please try saying its full title.`,
      );
      return;
    }

    if (matchingTasks.length > 1) {
      setVoiceMessage(
        `More than one task matches "${title}". Please say the full, unique task title.`,
      );
      return;
    }

    const matchedTask = matchingTasks[0];

    if (matchedTask.completed) {
      setActiveFilter("all");
      setVoiceMessage(`"${matchedTask.title}" is already completed.`);
      return;
    }

    setTasks((previousTasks) =>
      previousTasks.map((task) =>
        task.id === matchedTask.id ? { ...task, completed: true } : task,
      ),
    );

    // Show the completed task immediately, even if Pending was selected.
    setActiveFilter("all");
    setMessage("");
    setVoiceMessage(`Successfully completed: ${matchedTask.title}`);

    console.log("Task completed successfully:", matchedTask.title);
  }

  // ========================================
  // 11. DELETE TASK THROUGH VOICE
  // ========================================

  function handleVoiceDeleteTask(requestedTitle) {
    const title = String(requestedTitle || "").trim();

    if (!normalizeTaskTitle(title)) {
      setVoiceMessage(
        "I heard a delete command, but not the task name. Try: 'Delete [task title]'.",
      );
      return;
    }

    console.log("Searching for task to delete:", title);

    // Use the latest task list so voice recognition cannot use stale task data.
    const currentTasks = tasksRef.current;
    const matchingTasks = findMatchingTasks(title, currentTasks);

    console.log("Tasks matching deletion request:", matchingTasks);

    if (matchingTasks.length === 0) {
      setVoiceMessage(
        `I couldn't find a task matching "${title}". Please try its full title.`,
      );
      return;
    }

    if (matchingTasks.length > 1) {
      setVoiceMessage(
        `More than one task matches "${title}". Please say the full, unique task title.`,
      );
      return;
    }

    const matchedTask = matchingTasks[0];

    setTasks((previousTasks) =>
      previousTasks.filter((task) => task.id !== matchedTask.id),
    );

    if (editingTaskId === matchedTask.id) {
      setEditingTaskId(null);
      setEditedTitle("");
    }

    setActiveFilter("all");
    setMessage("");
    setVoiceMessage(`Successfully deleted: ${matchedTask.title}`);

    console.log("Task deleted successfully:", matchedTask.title);
  }

  // ========================================
  // 12. DELETE TASK MANUALLY
  // ========================================

  function handleDeleteTask(taskId) {
    setTasks((previousTasks) =>
      previousTasks.filter((task) => task.id !== taskId),
    );

    if (editingTaskId === taskId) {
      setEditingTaskId(null);
      setEditedTitle("");
    }
  }

  // ========================================
  // 13. EDIT TASK
  // ========================================

  function handleStartEdit(task) {
    setEditingTaskId(task.id);
    setEditedTitle(task.title);
  }

  function handleSaveEdit(taskId) {
    const updatedTitle = editedTitle.trim();

    if (!updatedTitle) {
      return;
    }

    setTasks((previousTasks) =>
      previousTasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              title: updatedTitle,
            }
          : task,
      ),
    );

    setEditingTaskId(null);
    setEditedTitle("");
  }

  function handleCancelEdit() {
    setEditingTaskId(null);
    setEditedTitle("");
  }

  // ========================================
  // 14. VOICE INPUT AND COMMAND EXECUTION
  // ========================================

  function handleVoiceInput() {
    // Stop an existing recognition session
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
        setVoiceMessage("Stopping voice input...");
      } catch (error) {
        console.error("Error stopping recognition:", error);

        recognitionRef.current = null;
        setIsListening(false);
      }

      return;
    }

    // Check secure context
    if (!window.isSecureContext) {
      setVoiceMessage("Voice recognition requires HTTPS or localhost.");
      return;
    }

    // Check browser support
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceMessage(
        "Speech recognition is not supported in this browser. Please use manual input.",
      );
      return;
    }

    let recognition;

    try {
      recognition = new SpeechRecognition();

      recognitionRef.current = recognition;

      // Recognition settings
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 5;

      // Listening starts
      recognition.onstart = () => {
        setIsListening(true);
        setVoiceMessage("Listening... Speak your command.");
      };

      // Speech recognition result
      recognition.onresult = (event) => {
        const result = event.results?.[event.resultIndex] || event.results?.[0];

        // Check multiple browser interpretations if the first one
        // mishears a command word such as "delete".
        const bestMatch = getBestVoiceCommand(result);
        const transcript = bestMatch.transcript;
        const command = bestMatch.command;

        if (!transcript) {
          setVoiceMessage("No clear speech detected. Please try again.");
          return;
        }

        console.log(
          "Recognized speech alternatives:",
          result
            ? Array.from(result, (alternative) => ({
                transcript: alternative.transcript,
                confidence: alternative.confidence,
              }))
            : [],
        );
        console.log("Selected speech:", transcript);
        console.log("Detected command:", command);

        setMessage("");

        // Execute detected commands
        switch (command.intent) {
          case "add_task":
            handleVoiceAddTask(command.taskTitle);
            break;

          case "add_task_missing_title":
            setVoiceMessage(
              "Please say the task title after the add-task command.",
            );
            break;

          case "complete_task":
            handleVoiceCompleteTask(command.taskTitle);
            break;

          case "complete_task_missing_title":
            setVoiceMessage(
              "Please say which task to complete. For example: 'Complete voice test task'.",
            );
            break;

          case "delete_task":
            handleVoiceDeleteTask(command.taskTitle);
            break;

          case "delete_task_missing_title":
            setVoiceMessage(
              "Please say which task to delete. For example: 'Delete voice test task'.",
            );
            break;

          case "show_tasks":
            setActiveFilter(command.filter);
            setVoiceMessage(`Showing ${command.filter} tasks.`);
            break;

          default:
            setNewTask(transcript);
            setVoiceMessage(
              "Command not recognized. You can still use the recognized text as a manual task.",
            );
        }
      };

      // Recognition errors
      recognition.onerror = (event) => {
        const errorCode = event.error || "unknown";

        console.error("Speech Recognition Error:", errorCode);

        const errorMessages = {
          "not-allowed":
            "Microphone permission denied. Allow microphone access in Chrome settings.",

          "service-not-allowed":
            "The browser has blocked its speech recognition service.",

          "no-speech": "No speech detected. Please try again.",

          "audio-capture":
            "Microphone not found. Check your microphone connection.",

          network:
            "The browser could not reach its speech recognition service. Check your internet connection.",

          aborted: "Voice recognition was interrupted.",

          "language-not-supported":
            "Indian English recognition is not supported by this browser.",
        };

        setVoiceMessage(
          errorMessages[errorCode] || `Speech recognition error: ${errorCode}`,
        );

        setIsListening(false);

        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
      };

      // Recognition session ends
      recognition.onend = () => {
        setIsListening(false);

        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
      };

      // Start listening
      setVoiceMessage("Starting microphone...");

      recognition.start();
    } catch (error) {
      console.error("Unable to start speech recognition:", error);

      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }

      setIsListening(false);

      setVoiceMessage(
        `Unable to start microphone: ${
          error.message || error.name || "Unknown error"
        }`,
      );
    }
  }

  // ========================================
  // 15. TASK FILTERING
  // ========================================

  const filteredTasks = tasks.filter((task) => {
    switch (activeFilter) {
      case "pending":
        return !task.completed;

      case "completed":
        return task.completed;

      case "all":
      default:
        return true;
    }
  });

  function getEmptyMessage() {
    if (tasks.length === 0) {
      return "No tasks available. Add a new task to get started!";
    }

    if (activeFilter === "pending") {
      return "No pending tasks available!";
    }

    if (activeFilter === "completed") {
      return "No completed tasks available!";
    }

    return "No tasks available.";
  }

  // ========================================
  // 16. USER INTERFACE
  // ========================================

  return (
    <div className="app">
      {/* Navigation */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </div>

          <h2>VoxTask</h2>
        </div>

        <div className="profile">
          <span className="profile-dot"></span>
          <span>My Workspace</span>
        </div>
      </header>

      <main className="container">
        {/* Welcome section */}
        <section className="welcome">
          <div>
            <p className="eyebrow">YOUR PERSONAL TASK SPACE</p>

            <h1>Make space for what matters.</h1>

            <p className="subtitle">Organize your day, one task at a time.</p>
          </div>

          <div className="date-label">
            <span>✦</span> A fresh start
          </div>
        </section>

        {/* Voice assistant */}
        <section className="voice-card">
          <div className="voice-content">
            <p className="eyebrow">VOICE ASSISTANT</p>

            <h2>Say it. We'll save it.</h2>

            <p>
              Capture your thoughts and turn them into tasks using your voice.
            </p>
          </div>

          <div className="voice-action">
            <button
              type="button"
              className={`mic-button ${isListening ? "listening" : ""}`}
              onClick={handleVoiceInput}
              aria-label={
                isListening ? "Stop voice input" : "Start voice input"
              }
              aria-pressed={isListening}
            >
              <svg
                viewBox="0 0 24 24"
                width="29"
                height="29"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="2" width="6" height="13" rx="3" />

                <path d="M5 10a7 7 0 0 0 14 0" />
                <path d="M12 17v5" />
                <path d="M8 22h8" />
              </svg>
            </button>

            <span>
              {isListening
                ? "Listening... Tap to stop"
                : "Tap to start speaking"}
            </span>
          </div>
        </section>

        {/* Voice feedback */}
        {voiceMessage && (
          <p className="voice-message" role="status">
            {voiceMessage}
          </p>
        )}

        {/* Manual task input */}
        <div className="task-entry">
          <form className="add-task" onSubmit={handleAddTask}>
            <div className="input-icon">+</div>

            <input
              type="text"
              className="task-input"
              placeholder="Add a task manually..."
              value={newTask}
              onChange={(event) => {
                setNewTask(event.target.value);
                setMessage("");
                setVoiceMessage("");
              }}
            />

            <button type="submit" className="add-button">
              Add task
            </button>
          </form>

          {message && <p className="input-message">{message}</p>}
        </div>

        {/* Task list */}
        <section className="tasks-section">
          <div className="section-heading">
            <div>
              <h2>Your tasks</h2>

              <p>Keep track of the things that matter.</p>
            </div>

            <span className="task-count">
              {filteredTasks.length}{" "}
              {filteredTasks.length === 1 ? "task" : "tasks"}
            </span>
          </div>

          {/* Filters */}
          <div className="filters">
            <button
              type="button"
              className={`filter ${activeFilter === "all" ? "active" : ""}`}
              onClick={() => setActiveFilter("all")}
              aria-pressed={activeFilter === "all"}
            >
              All tasks
            </button>

            <button
              type="button"
              className={`filter ${activeFilter === "pending" ? "active" : ""}`}
              onClick={() => setActiveFilter("pending")}
              aria-pressed={activeFilter === "pending"}
            >
              Pending
            </button>

            <button
              type="button"
              className={`filter ${
                activeFilter === "completed" ? "active" : ""
              }`}
              onClick={() => setActiveFilter("completed")}
              aria-pressed={activeFilter === "completed"}
            >
              Completed
            </button>
          </div>

          {/* Task cards */}
          <div className="task-list">
            {filteredTasks.length === 0 ? (
              <p className="empty-state">{getEmptyMessage()}</p>
            ) : (
              filteredTasks.map((task) => (
                <div className="task-item" key={task.id}>
                  {/* Completion checkbox */}
                  <button
                    type="button"
                    className={`task-checkbox ${
                      task.completed ? "checked" : ""
                    }`}
                    onClick={() => handleToggleTask(task.id)}
                    aria-label={
                      task.completed
                        ? `Mark ${task.title} as pending`
                        : `Mark ${task.title} as completed`
                    }
                  >
                    {task.completed ? "✓" : ""}
                  </button>

                  {/* Task details */}
                  <div className="task-details">
                    {editingTaskId === task.id ? (
                      <div className="edit-task-form">
                        <input
                          type="text"
                          className="edit-task-input"
                          value={editedTitle}
                          onChange={(event) =>
                            setEditedTitle(event.target.value)
                          }
                          autoFocus
                        />

                        <button
                          type="button"
                          className="save-edit-button"
                          onClick={() => handleSaveEdit(task.id)}
                        >
                          Save
                        </button>

                        <button
                          type="button"
                          className="cancel-edit-button"
                          onClick={handleCancelEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className={task.completed ? "completed-text" : ""}>
                          {task.title}
                        </p>

                        <span>{task.category}</span>
                      </>
                    )}
                  </div>

                  {/* Priority */}
                  <span className={`priority ${task.priority.toLowerCase()}`}>
                    {task.priority}
                  </span>

                  {/* Edit and Delete */}
                  {editingTaskId !== task.id && (
                    <div className="task-actions">
                      <button
                        type="button"
                        className="edit-button"
                        onClick={() => handleStartEdit(task)}
                        aria-label={`Edit ${task.title}`}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Footer */}
        <footer className="footer">
          <p>A little progress every day adds up.</p>

          <span>Made with focus by VoxTask</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
