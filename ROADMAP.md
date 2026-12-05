# VoxTask roadmap

## Baseline and progress

Audit date is 4 December 2026. The starting checkout was clean at `9d811bb` on `level-2-smart-commands`.

- [x] Inventory the tracked repository and inspect the frontend, configuration, dependency manifest and lockfile, styling, assets, and README.
- [x] Verify lint and a production build with the installed dependencies on Node `v26.13.1` and npm `11.20.0`. The locked React version is `19.3.1` and the build used Vite `8.3.8`. The build used a temporary output path and emitted the expected warning about an output directory outside the project root.
- [x] Exercise command helpers from the current source with synthetic alternatives and task lists. Verify representative add, complete, delete, and filter parsing, unique partial matching, and multiple matches for duplicate normalized titles. Reproduce the parser and matching issues below.
- [x] Document permanent instructions, product architecture, and the foundation plan.
- [x] Obtain Phase 1 approval, including targeted correctness fixes and confirmation for every spoken deletion.
- [x] Tag the pre-foundation commit locally as `voxtask-pre-phase-1`. Run `git show voxtask-pre-phase-1` to inspect it, or use `git archive voxtask-pre-phase-1` to recover a source snapshot into a separate directory.
- [x] Reinstall and build the tagged baseline in a clean temporary directory. The original checkout had a locked native dependency.

## Baseline findings

| Priority | Finding | Proposed milestone |
| --- | --- | --- |
| High | The word-containment fallback tests whether every word of the stored title appears in the request. A stored title such as `!!!` normalizes to zero words and satisfies this test for an unrelated query like `buy milk`. ASCII-only normalization can produce the same empty form for non-Latin titles. A unique match reaches immediate voice deletion or completion. | Phase 1 regression case and targeted guard, subject to approval. Broader language support belongs in Phase 5. |
| High | Alternative selection can prefer a low-confidence delete command over higher-confidence dictation. With synthetic alternatives at `0.98` for dictation and `0.05` for deletion, the parser selected deletion. Ambiguity checks cover task matches. A unique wrong command can still delete a task with no undo. Existing debug logs also expose transcripts and task names in the browser console. | Decide the Phase 1 deletion policy. Remove transcript and task-title debug logging during the approved cleanup. Add general undo in Phase 4. |
| Medium | LocalStorage checks only that the parsed value is an array. A record with a missing priority can fail when the view calls `toLowerCase()`. Unreadable data falls back to samples and the persistence effect can overwrite it. Write failures are logged without user feedback. | Add legacy-data regression cases and a preservation rule in Phase 1. Plan cloud import, validation, and rollback in Phase 3. |
| Medium | `App-temp.jsx` couples rendering, voice lifecycle, commands, storage, filters, and task mutations. Manual and voice creation duplicate defaults and use `Date.now()` IDs, so two creations in the same millisecond can collide. | Split responsibilities in Phase 1 and share task construction. Consider collision-safe IDs as a scoped fix that accepts existing numeric IDs. |
| Medium | Pure helper checks reproduced `Add taskmaster` parsing as an add command and bare `complete` falling back to dictation. Recognition uses a fixed `en-IN` locale and depends on browser capability, permission, and service availability. | Cover parser edge cases in Phase 1. Revisit language and assistant behavior in Phase 5. |
| Medium | There is no automated test command, CI workflow, or documented Node version range. Build and lint provide limited coverage of runtime branches and storage failures. | Establish a reproducible local baseline and focused regression tests in Phase 1. Expand CI in Phase 7. |
| Low | The README describes dictation only. Some CSS selectors and starter assets have no references in the current entry points. Task entry and edit inputs lack explicit labels, and edit controls lack form submission semantics. | Fix setup and command guidance and remove confirmed dead code in Phase 1. Address layout and accessibility in Phase 2, and cover keyboard basics in the foundation smoke test. |

## Phase 1 · Project foundation

**Outcome.** The current workspace runs through a clear frontend structure with documented setup, an explicit server boundary, and a verified path for existing browser data.

1. [x] **Record and back up the baseline.** Kept a recoverable Git snapshot and used disposable browser storage for verification.
2. [x] **Move the frontend into `client/`.** Moved the HTML, source, static assets, and Vite and lint configuration into an npm workspace. Root npm commands share a lockfile and write the production build to root `dist/`. Reserved `server/` for Phase 3.
3. [x] **Extract task and voice logic.** Split workspace UI, task state, storage, command parsing, matching, and speech recognition. Kept the existing storage key and numeric IDs. Added a malformed-data recovery warning, collision-resistant IDs for new tasks, parser fixes, and confirmation with a title recheck for voice deletion.
4. [x] **Set up routing and Tailwind.** Mounted the workspace at `/` using React Router. Added prefixed Tailwind utilities with Preflight omitted to preserve the existing Aurora Glass styles.
5. [x] **Clean and document.** Removed unreferenced starter assets, unused CSS, and transcript and task-title debug logging. Updated the README and product specification with the new structure and actual command flow.
6. [x] **Verify the foundation.** A clean temporary copy passed `npm ci`, lint, all 10 regression tests, and a production build on Node `v26.13.1` and npm `11.20.0`. Local Chrome checks passed against Vite development and production preview. The owner approved moving to Phase 2 planning while live microphone accuracy remains open.

### Phase 1 acceptance checks

- [x] Check manual add, blank input, trimmed titles, edit and cancel, complete and reopen, delete, filter counts, and empty-list feedback in Chrome.
- [x] Test voice parsing, all filters, dictation, ambiguous and partial matching, missing titles, non-Latin titles, and alternatives. Exercise confirmation, cancellation, and a rename between spoken deletion and confirmation in Chrome with simulated speech.
- [x] Check first run, legacy records, intentionally empty storage, reload, malformed payload preservation, and a simulated write failure using isolated test data.
- [x] Simulate speech start, stop, permission errors, unsupported API, duplicate results, and late callbacks. Verify manual task input with speech unavailable.
- [x] Check keyboard submission and visible focus. Compare computed Aurora Glass styles against the baseline at 1200, 360, and 320 pixels, and load `/` on the dev server and production preview.
- [ ] Improve and retest live microphone accuracy. Complete and delete worked during the owner's retest, but recognition was still inconsistent. The owner deferred further tuning.

The first voice follow-up accepts conversational phrasing, uses alternatives for the same action when a title is missing or unmatched, and shows what the browser heard when it cannot act. The 13 regression tests, lint, and production build passed. A Chrome smoke test with in-memory fixtures covered completion, the deletion prompt and cancellation, and feedback for an unmatched title.

## Phase 2 · UI redesign

- [x] Propose a dark-first design, screen layouts, and a responsive navigation pattern for review.
- [x] Approve the purple-and-lavender Task Board in Figma, with black time labels and the voice assistant and progress above the cards.
- [x] Add design tokens and a shared shell in `client/src/`. Both routes share task and voice state, responsive navigation, and keyboard-accessible capture controls.
- [x] Build the Board with live progress, category cards, quick capture, and a date and time rail. Persist optional card schedules separately from task records.
- [x] Build My Tasks at `/tasks` with create, edit, complete, reopen, delete, and status filters.
- [x] Verify the approved layout at desktop and 320px widths, including the three local Figma SVGs and their rendered dimensions. Verify date and time filtering, card and task persistence through reload, task edits and status changes, direct loading of `/tasks`, shared voice feedback and simulated deletion confirmation, and keyboard focus in Chrome. All 17 regression tests, lint, and the production build passed.

Theme customization remains part of the future workspace settings. Live microphone accuracy is tracked in Phase 1.

- [x] Apply the glass design follow-up, put the VoxTask wordmark above the heading, and support all 24 hours in card scheduling and the time rail. Verify the All time reset, late-hour scheduling and reload, and sidebar voice start and stop at desktop and mobile widths. All 18 regression tests, lint, and the production build passed. Voice verification used simulated recognition events.
- [x] Give hour buttons a consistent gap and scroll the time rail independently of the board. Use a vertical rail on desktop and a horizontal strip on mobile. Refine the liquid-glass styling with translucent gradients, blur and highlighted edges. Verify both scroll directions and the new panel styles at desktop and 320px widths in Chrome.
- [x] Make the time rail matte with plain, clickable time labels, soften the glass on the main workspace, give the voice assistant, search, and progress a shared neutral surface, and halve the green glow opacity. Verify the styling and both scroll directions in Chrome. All 21 regression tests, lint, and the build passed.
- [x] Extend the date strip through one calendar month with horizontal scrolling. Verify month-end clamping, cross-year dates, and automatic reveal of the selected date on desktop and mobile. All 22 regression tests, lint, and the build passed.

## Phase 3 · Backend and database

- [x] Verify Supabase Free eligibility and provision a new VoxTask project in Mumbai. Supabase documents two active free projects, 500 MB of database storage per project, and inactivity pausing. API hosting remains a release decision.
- [x] Add a local Express workspace API, Zod payload validation, error handling, and environment configuration. The API test covers unauthorized requests, validation, separate accounts, and stale revisions using a simulated Supabase service.
- [x] Apply the workspace migration in the project's SQL Editor. Verify live that anonymous reads and writes are denied, owners can read and update their workspace, another account cannot access it, and a stale revision is rejected. The database checks rolled back their fixtures.
- [x] Verify sign-in and the signed-in workspace against the hosted project. The owner confirmed their app account and signed in. A temporary browser task saved to the live workspace, reloaded successfully, and was removed with a second verified cloud save.
- [x] Add profile display name editing using Supabase Auth user metadata. A disposable browser session verified saving and clearing a name, reloading the saved name, recovering from a rejected save, and preserving the imported task and guest copy.
- [ ] Verify guest import against the live service with disposable browser data. Import is explicit and available in an empty cloud workspace. Unit tests cover copying existing browser data without changing it, preserving a conflicting draft, and keeping an empty workspace eligible for import after it has saved.

The local API proxy returned HTTP 200 for health and 401 without a user session. All 36 tests, lint, and the configured production build passed. Tests cover guest data preservation, simultaneous edits and saves, retry after a lost response, and keeping conflicting drafts isolated by account.

## Phase 4 · Advanced task management

- [x] Add title and category search across both views, editable priorities, optional due dates, and an overdue indicator for incomplete tasks. This local slice comes before the backend work at the owner's request. All 21 regression tests, lint, and the production build passed. Chrome checks covered combined filters, cross-route search, priority and due date edits, completed-task overdue behavior, reload persistence, date removal, and the 320px layout.
- [x] Add confirmed card deletion with task preservation and removal of card schedules. Verify cancel, empty and populated cards, General fallback, persistence, and storage-failure rollback in Chrome at desktop and mobile widths. All 25 regression tests, lint, and the production build passed.
- [x] Allow moving tasks between existing cards and sorting My Tasks by due date, priority, or title. Verify moves to scheduled and empty cards, saved categories after reload, sort order with search and filters, and mobile layout in Chrome. All 26 regression tests, lint, and the production build passed.
- [x] Add priority and due date filters in My Tasks. Verify overdue, today, the next seven days, and undated tasks, along with combined search and sorting, reset behavior, and the mobile layout. All 28 regression tests, lint, and the production build passed.
- [x] Rename board cards while keeping task assignments and schedules. Verify duplicate-name rejection, preserving schedules through reload, and rollback when card storage fails.
- [x] Add subtasks, daily/weekly/monthly recurrence, and undo for the most recent task deletion in the current tab. Verify completed history, unchecked recurring checklists, ambiguity protections, and simulated voice completion.
- [x] Add a monthly calendar and daily agenda, scheduled cards, upcoming tasks, and overdue tasks. Direct navigation to `/agenda`, desktop and 320px Chrome checks, all 32 regression tests, lint, and the production build passed.

## Phase 5 · AI and voice assistant

- [x] Add typed add, complete, delete, and filter commands to the Voice Assistant. A disposable browser session verified keyboard submission, missing and ambiguous titles, delete confirmation and undo, navigation, simulated speech, and the command controls at 320px.
- [x] Verify documented Free plan availability and structured-output support for Groq GPT-OSS 20B. Add an optional authenticated endpoint for validated subtask suggestions and let users review and select suggestions before saving.
- [x] Verify suggestion review, deduplication, discard, selective save and reload, and manual entry after a rate limit in a disposable browser session. API tests exercise authentication, validation, and provider responses without an external request.
- [x] Verify a live call to Groq GPT-OSS 20B through the VoxTask suggestion endpoint using a disposable title and test session. Groq and the VoxTask endpoint returned HTTP 200, and the server validated six suggestions without writing any tasks.
- [x] Verify live suggestions for short titles with obvious typos, and show distinct guidance for a vague title or suggestions already on the checklist.
- [x] Add typed planning conversations with context, clarification, and optional browser speech playback. A live Groq exchange verified follow-up context. An isolated browser session verified sign-in access, replies, clearing, playback controls with simulated speech, and error feedback.
- [x] Add spoken-question drafts to Ask AI. An isolated browser test verified that command-like speech fills the question field, sending requires an explicit action, the command microphone still works, and a permission error preserves typed input.
- [ ] Verify question dictation and playback with a live microphone and speakers.
- [x] Add typed and spoken task rename and reopen. Browser checks with disposable data covered quoted titles, ambiguous targets, open manual edits, simulated speech, and task details after reload.
- [x] Run typed and spoken command sequences separated by “then”. Validate dependent steps before saving and review any deletions together. Browser checks covered cancel, stale previews, undo, simulated speech, and rollback on storage failure.
- [x] Add reviewable priority suggestions to the signed-in task editor. Verify live recommendations for a due-today task and an optional undated task, and verify draft selection, cancel, save, reload, and manual fallback in an isolated browser.
- [x] Suggest an existing card in the signed-in task editor. Live tests covered two relevant cards and a no-match case. Browser checks verified cancel, save, reload, and compatibility with priority suggestions.
- [x] Suggest a time-boxed plan in Agenda for pending tasks due by the selected date. Verify live 25- and 60-minute plans and browser handling of date changes, unchanged tasks, and a rejected over-budget response.
- [ ] Support task breakdowns beyond selected subtask suggestions.
- [ ] Verify service-mediated task changes, approval behavior, deterministic fallback, and language support within the agreed scope.

## Phase 6 · Productivity

- [x] Add one-time reminders for pending tasks while the workspace is open. Browser checks covered the real timer, adding and rescheduling, dismissal with an open editor, and reload. Tests verify reminder timestamps and recurring task compatibility.
- [x] Add repeating in-app reminders at 24-hour and seven-day intervals. Verify that missed intervals skip forward, one-time reminders clear on dismissal, and the next reminder survives reload.
- [x] Implement per-browser opt-in, generic Web Push alerts, a delivery migration, and a Supabase Cron job. Verified database scoping, due claims, duplicate prevention, retries and opt-out with disposable data, plus account controls in a browser with simulated push permission and subscription.
- [ ] Configure the hosted scheduler and verify live Web Push delivery with the tab closed.
- [x] Build daily, weekly, and monthly analytics with workspace completion rates, current streaks, an activity heatmap, and category reports. Verified manual and typed completions, reopening, undo, reload, legacy totals, and the 320px layout. All 60 tests, lint, and build passed.
- [x] Generate opt-in analytics insights from numeric summaries. Verified the payload and output validation, live Groq response with synthetic counts, and browser behavior after a period change or provider error.
- [ ] Add Pomodoro, focus session history, daily goals, quick notes, and relevant account settings.

## Phase 7 · Testing and deployment

- [ ] Expand unit, integration, UI, and voice coverage. Add CI, API rate limiting, and security and authorization checks.
- [ ] Verify free deployment eligibility and production behavior before publishing.
- [ ] Finish the README, technical documentation, demo, and portfolio material.
