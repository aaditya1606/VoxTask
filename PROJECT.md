# VoxTask product specification

## Purpose

VoxTask is a voice-first personal productivity application for managing tasks, schedules, reminders, and focus sessions through speech, typed natural language, and manual controls. It is also a learning and portfolio project. Code quality, architecture, accessibility, and visual identity are part of the product. The target development and deployment cost is zero.

## Current implementation

The pre-foundation baseline is commit `9d811bb`, retained by the local tag `voxtask-pre-phase-1`. The client lives in an npm workspace under `client/`. Vite loads `client/index.html` and `client/src/main.jsx`, which mounts `App.jsx` in React Strict Mode. React Router mounts the Board at `/` and My Tasks at `/tasks`. The purple-and-lavender workspace uses CSS, and Tailwind utilities are available with the `tw:` prefix. The root package exposes `dev`, `build`, `lint`, `preview`, and `test`. The production build uses root `dist/`.

| Area | Current behavior |
| --- | --- |
| Manual tasks | Create, edit titles and priorities, set or clear optional due dates, delete, complete, and reopen. New tasks use `Medium` priority by default and use `General` unless added from a category card. Search matches task titles and categories and combines with the All, Pending, and Completed filters. Incomplete tasks due before today show as overdue. |
| Voice input | The microphone starts a single final-result recognition session using the standard or WebKit-prefixed browser API in a secure context. It requests up to five alternatives with `en-IN`. The UI reports start, listening, and common errors. |
| Commands | Regex parsing recognizes add, complete, delete, and filter commands. The app uses the first recognized action and can recover a missing or unmatched title from alternatives for that same action. If the first complete title has no match, the later matches must agree on one task. Feedback displays the interpreted transcript when a command or task could not be identified. Unrecognized speech fills the manual entry field. |
| Task matching | The app normalizes titles, including spoken equivalents for C++ and C#, while retaining letters and numbers from other writing systems. It prefers exact normalized matches, falls back to word containment, and refuses multiple matches. Voice completion sets `completed` to true. Voice deletion requires the user to confirm the matched title and checks that the selected task still exists with that title. |
| Persistence | The browser reads and writes a JSON array under `voxtask_tasks` in LocalStorage. Records have `id`, `title`, `category`, `priority`, and `completed`, with an optional `dueDate` calendar date. Numeric IDs are accepted from existing data and new tasks use random string IDs. Missing storage loads three sample tasks, and a valid empty array stays empty. When a payload or record is invalid, the original data stays intact and the workspace reports that changes are session-only. Writes that fail also surface a warning. Data belongs to the browser origin. |
| Interface | A responsive glass Task Board with the VoxTask wordmark, project cards, a date strip, a scrollable 24-hour rail, and live completion counts. My Tasks shows a flat list with status filters. Both routes share quick capture, the voice assistant, and task state. The sidebar Voice button starts or stops the shared recognition session. |
| Board cards | Board cards group tasks by their existing categories. Empty cards and optional card dates and hours are stored separately under `voxtask_board_cards`. Date and time selections keep unscheduled cards visible. Confirmed card deletion removes its schedule and moves its tasks to General, or Unsorted when deleting General. |

The repository contains an Express API for authenticated workspace snapshots and a Supabase migration for user-owned storage. The configured frontend supports account sign-in, explicit import from browser storage, and save-on-edit cloud sync with revision checks. Guests continue to use browser storage. Model calls and spoken responses are future work. The README links to the existing Vercel demo, which remains separate from the local cloud-enabled setup.

The workspace page owns filter, edit, and confirmation state. Task and voice components receive that state through props. The task hook shares mutations between manual and voice actions and uses the storage adapter for persistence. The speech hook owns browser recognition sessions and passes parsed commands to the page. Pure task, storage, and command functions are exercised by the Node test runner.

## Product scope

| Area | Planned capabilities |
| --- | --- |
| Task management | Search, priority edits, optional due dates, card renaming, task moves, subtasks, daily/weekly/monthly recurrence, and undo for the latest task deletion are implemented locally. My Tasks can combine status, priority, and due date filters. |
| AI assistant | Typed and spoken commands can add, complete, reopen, rename, delete, and filter tasks individually or as a sequence. Voice and text conversation with context, spoken replies, and planning are future work. |
| Calendar and reminders | Agenda has a monthly calendar, daily deadlines and scheduled cards, overdue work, and upcoming tasks. One-time and repeating reminders appear while the workspace is open. Optional Web Push support for cloud workspaces is implemented and awaits hosted verification. |
| Analytics | Today, this week, and this month show dated completions, daily activity, a current streak, and category progress. Workspace completion totals include legacy completed tasks without dates. AI-generated insights are planned. |
| Focus | Pomodoro, tracked focus sessions, daily goals, and quick notes. |
| Personal workspace | Registration, login, display name editing, cloud sync, and isolated user data are implemented. Workspace settings and theme customization are planned. |

The proposed application includes Dashboard, My Tasks, AI Assistant, Calendar, Analytics, Focus, Settings, Login, and Registration, with assistant access throughout the authenticated workspace. The Task Board and My Tasks share the approved Phase 2 visual direction.

### Phase 2 design

- The approved Figma Task Board uses deep purple navigation, a light lavender time rail with black labels, and a pale workspace with white project cards. The voice assistant and task progress sit above the cards.
- Navigation becomes a compact top bar on narrow screens. Both routes offer the same voice controls and quick task entry.
- Board cards display saved task categories and optional card schedules. My Tasks shows all categories and completion filters. Progress is calculated from saved tasks.

## Target architecture

| Location | Responsibility |
| --- | --- |
| `client/` | React and Vite UI, with pages, components, hooks, context where state needs sharing across pages, browser integrations, and utilities. Tailwind CSS and React Router are proposed for the foundation. Motion, Lucide React, and Recharts are candidates when a feature requires them. |
| `server/` | Node.js and Express REST API. Separate routes, controllers, services, middleware, Zod validators, configuration, and AI prompts as those responsibilities emerge. |
| `supabase/` | PostgreSQL migrations for Supabase, where row-level security limits workspace rows to their owners. |
| `tests/` | Automated regression suites for task logic, voice commands, and later API and application flows. |
| `docs/` | Technical documentation, setup, deployment, and verification procedures as they become useful. |

The assistant should return structured action proposals through a server-side provider interface. The backend validates action types and arguments, resolves task references for the authenticated user, and executes only approved actions through the same task services as manual operations. Database access and credentials stay outside the model integration. Keep deterministic regex commands as a fallback and provide manual controls when speech recognition is unavailable.

The optional subtask suggestion endpoint uses Groq Cloud with GPT-OSS 20B. It receives only the title selected by the signed-in user, and the task editor applies suggestions after the user reviews them. Live provider verification requires a Groq Free plan key. Web Speech API and SpeechSynthesis cover recognition and spoken responses. Supabase Cron and an Edge Function provide scheduled Web Push for opted-in browsers when configured. Vercel, Render, and Supabase are proposed hosting options, with Git and GitHub for version control. Verify model availability, quotas, permitted use, sleep and scheduler behavior, and billing requirements before committing to those services. Phase 1 can run locally.
