# VoxTask – Voice-Powered Task Manager Web

VoxTask is a simple and modern task management web application that helps users organize their daily activities through both manual input and voice-to-text functionality.

Speak a command to add, complete, reopen, rename, delete, or filter tasks. Ordinary dictation fills the manual entry field for review. Spoken deletion asks you to confirm the matched title first.

Built using React and JavaScript, VoxTask focuses on making everyday task management easier and more convenient.

## Live Demo

**Try VoxTask:** [https://vox-task.vercel.app/](https://vox-task.vercel.app/)

**GitHub Repository:** [aaditya1606/VoxTask](https://github.com/aaditya1606/VoxTask)

## Features

- **Voice Commands:** Use browser speech recognition to add, complete, delete, and filter tasks.
- **Task Board:** Group tasks into cards, browse by date and time, and see live completion totals. Use **Tasks** for a flat list with status filters.
- **Manual Task Creation:** Add tasks by typing.
- **Task Completion:** Mark tasks as completed or pending.
- **Edit Tasks:** Modify task titles and priorities, or set or clear a due date.
- **Delete Tasks:** Remove unwanted tasks.
- **Task Filters:** View all tasks, pending tasks, or completed tasks.
- **Task Search:** Search by title or category in either view. Board search respects its date and time filters. Use **Search all tasks** to look outside those filters.
- **LocalStorage Persistence:** Automatically save tasks in the browser so they remain available after refreshing.
- **Responsive Design:** Clean interface designed for desktop and mobile screens.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Building the user interface |
| JavaScript | Application functionality |
| Vite | Development server and build tool |
| CSS and Tailwind CSS | Task Board styling and utility support |
| React Router | Workspace routing |
| Web Speech API | Speech recognition |
| LocalStorage | Saving tasks in the browser |
| Git & GitHub | Version control and source code hosting |
| Vercel | Application deployment |

## Getting Started

Follow these instructions to run VoxTask locally.

### Prerequisites

- Node.js 22.13+ on the 22 release line, or Node.js 24+.
- npm with workspace support.
- A modern browser

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/aaditya1606/VoxTask.git
```

**2. Navigate to the project folder**

```bash
cd VoxTask
```

**3. Install dependencies**

```bash
npm ci
```

**4. Start the development server**

```bash
npm run dev
```

**5. Open the application**

Visit the local URL shown in the terminal, usually `http://localhost:5173/`. Run the commands from the repository root. The frontend lives in `client/`, and the production output goes to root `dist/`. New Tailwind utilities use the `tw:` prefix.

### Account sign-in and sync

Follow the [server setup](server/README.md) to configure the client and API. Run `npm.cmd run dev:api` in one terminal and `npm.cmd run dev -- --port 5173 --strictPort` in another. Open `http://localhost:5173/` and expand **Sign in to sync** to register or sign in.

An account workspace is separate from the guest workspace. To copy existing browser tasks and cards, open VoxTask at the address where you originally saved them, sign in, and select **Import browser tasks** in an empty cloud workspace. The browser copy stays available after signing out. Other devices read the saved cloud workspace after signing in. Select **Refresh from cloud** if it is already open.

Select **Edit profile** to set a display name. To clear it, save the field empty. VoxTask displays your sign-in email when you have no display name.

When AI suggestions are configured, open a task’s **Subtasks** and select **Suggest subtasks with AI**. Guests see **Sign in for AI suggestions**, which opens the sign-in form. VoxTask sends the task title to Groq. Select the suggestions you want and click **Add selected subtasks**.

In a signed-in workspace, open a task’s **Edit** form and select **Suggest priority**. VoxTask sends the title and the number of days until the due date to Groq. **Use High priority**, **Use Medium priority**, or **Use Low priority** selects that value in the editor. Click **Save** to apply it.

Select **Suggest card** in the same editor to find a match among your existing cards. VoxTask sends the title and available card names to Groq. Select the suggested card in the editor and click **Save** to move the task.

In **Agenda**, select a date and open **Plan this day**. Enter how many minutes you have, review the pending tasks included, and select **Generate plan**. VoxTask sends up to eight task titles, priorities, and relative due dates to Groq. The suggested time blocks appear in Agenda for review.

If another device saves first, VoxTask keeps your draft in the current tab. You can download it before selecting **Use cloud version**. Pending drafts survive reload in the same tab and are cleared after a successful sync.

## Using Voice Input

You can also enter commands in **Type a command** in the Voice Assistant. Press Enter or select **Run command**. Try `Add task buy milk`, `Complete buy milk`, `Reopen buy milk`, `Rename buy milk to buy oat milk`, `Show pending tasks`, or `Delete buy milk`. Both typed and spoken delete commands ask you to confirm the matching task.

When a title contains “to”, put the titles in quotes when typing, as in `Rename "Send notes to Sam" to "Send notes to Jo"`.

To run several commands together, separate them with **then**, as in `Add task Buy milk, then show pending tasks`. Each step can refer to changes from earlier steps. If a step can’t be resolved, VoxTask leaves the task list as it was. A sequence that deletes tasks shows all steps for confirmation before applying them.

Open **Ask AI** in the signed-in Voice Assistant to get planning advice or ask a follow-up. Type a question or select **Dictate question** to fill in the question field. Review the text and select **Send question**. Groq receives the submitted text and up to three previous exchanges. The conversation stays in the open workspace and can be cleared. Select **Read latest reply aloud** when the browser supports speech playback.

1. Open VoxTask in a supported browser.
2. Click **Voice** in the sidebar or **Start listening** in the voice assistant.
3. Allow microphone access when prompted.
4. Try “Add a task called buy milk,” “Complete buy milk,” “Show my pending tasks,” or “Delete buy milk.” Review and confirm the named task before a spoken deletion takes effect.
5. For dictation, speak the task title without a command, review the text in the manual field, and click **Add task**.

Speech recognition uses Indian English (`en-IN`) and requires a secure origin such as localhost or HTTPS.

Browser support for speech recognition varies. Some browsers use an online speech recognition service, so an internet connection may be required. Manual task entry remains available as a fallback.

## Data Storage

VoxTask uses browser LocalStorage to save tasks automatically.

This means:

- Tasks remain available after refreshing the page.
- Changes to tasks are saved automatically.
- Data is stored locally in the browser.
- Tasks are not synchronized between different devices or browsers.

Clearing the browser's site data can remove locally stored tasks.

Each origin has its own task list, so a different host, scheme, or port may show different data. If saved records are malformed, VoxTask keeps the original `voxtask_tasks` value and displays any valid records it can read. Export that value using your browser's storage tools before repairing it. Changes made in that session stay in memory until the saved data has been repaired and the page reloaded.

Board cards use the task category for grouping. Create a card with **Add card**, use its **Add task** action to add items, and open its schedule to assign an optional date or hour. The horizontal date strip runs from today through the same date next month. Pick a date outside the current range to start a new strip from that date. The scrollable time rail covers all 24 hours. Select **All time** to show cards at any hour on the selected date. Card schedules use their own browser storage key. Unscheduled cards remain visible while you browse.

Use **Delete card** and confirm to remove a card and its schedule. Its tasks move to **General**, or to **Unsorted** when you delete General. Their task details and completion status carry over.

A task due date is independent of its card schedule. Pending tasks with a due date before today show as overdue. Existing tasks without a due date remain readable.

Edit a task and choose **Card** to move it to another card, including an empty one. In **My Tasks**, use **Sort by** to list tasks by earliest due date, highest priority, or title. Tasks without a due date appear last when sorting by date.

In **My Tasks**, filter by priority or due date alongside search and status. **Overdue** shows incomplete tasks past their due date. **Next 7 days** covers tomorrow through seven days from today. **Clear filters** resets status, priority, and due date while keeping the search text and sort order.

- Use **Rename** on a board card to update its name and task assignments while retaining its schedule.
- Open **Subtasks** under a task to add and check off checklist items.
- Choose **Repeat** and a due date when adding or editing a task. Completing a repeating task creates its next scheduled occurrence and resets its checklist.
- Use **Undo** after deleting a task to restore the most recent task deleted in the current tab.
- Open **Agenda** to browse the monthly calendar, see scheduled cards and tasks due on the selected date, and review overdue and upcoming tasks.
- Set **Reminder** when adding or editing a task. Leave **Reminder repeat** on **Once**, or choose **Every 24 hours** or **Every 7 days**. VoxTask shows due reminders for pending tasks while the workspace is open. Dismissing a repeating reminder advances it to the next future time on the same schedule, even if intervals were missed. Edit the task to reschedule or clear the reminder. Reminders belong to the task they were set on.
- A configured cloud workspace offers **Enable browser notifications** in the account panel for alerts while the workspace is closed. Alerts omit task titles. [Background reminder setup](server/README.md#optional-background-reminder-notifications)
- Open **Analytics** for completions today, this week, or this month, a daily heatmap, the current streak, and category progress. The report uses tasks still in the workspace. Older completed tasks without a completion date count toward the workspace rate and category totals. Reopening a task removes its recorded completion.
- In a signed-in workspace with Groq configured, **Generate insights** sends the selected period’s daily completion counts, workspace totals, and streak to Groq for one observation and one suggestion.

## Production Build

To generate an optimized production build, run:

```bash
npm run build
```

To preview the production build locally, run:

```bash
npm run preview
```

To check code quality using ESLint, run:

```bash
npm run lint
```

Run the task, storage, and voice command regression tests with `npm test`.

## Future Improvements

Some features planned for future versions include:

- Conversational commands for editing and reopening tasks.
- Automatic priority detection.
- Task reminders and deadlines.
- Hindi and Hinglish voice support.
- AI-powered task interpretation.
- Improved productivity insights.

## Developer

**Aaditya Shakya**


GitHub: [@aaditya1606](https://github.com/aaditya1606)

---

Built with curiosity, code and a little bit of voice.

**VoxTask – Say it. We'll save it.**
