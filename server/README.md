# VoxTask server

The Express API stores a versioned snapshot of an authenticated user's tasks and board cards. It verifies the user's Supabase Auth token and forwards that token and the project's publishable key to PostgREST. PostgreSQL row-level security limits access to the user's own row.

## Local setup

1. Sign in to the Supabase dashboard and create a project in a Free organization with a project slot available.
2. Open the new project's SQL Editor and run [the workspace migration](../supabase/migrations/20261204000000_workspace_state.sql) once. The VoxTask development project already has this migration.
3. Copy the example files to `server/.env` and `client/.env.local`. Use the same project URL and `sb_publishable_` key in both files. Find them in the project's Connect dialog.
4. In Supabase **Authentication → URL Configuration**, set the development Site URL to `http://localhost:5173`. Keep email confirmation enabled. The built-in email service supports only project team members. Public registration requires [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
5. From the repository root, run `npm.cmd install` and then `npm.cmd run dev:api`. The API binds to `127.0.0.1:3001` by default. Run `npm.cmd run dev -- --port 5173 --strictPort` in a second terminal. Vite proxies the same-origin `/api` path to Express.

`GET /api/health` checks whether Express is running. `GET /api/workspace` and `PUT /api/workspace` require a Supabase Auth access token in the `Authorization: Bearer` header. Deploying the cloud-enabled client requires serving the API on the same origin or routing the `/api` path to the backend. When the client environment is absent, the app runs in guest mode.

The first read returns revision `0` with empty tasks and cards. To save, send that revision or the latest revision returned by the API, along with both arrays. The server returns the saved snapshot with the incremented revision. A concurrent write or a retry after a lost success response returns HTTP `409`. Read the current snapshot before deciding whether another save is needed. The API accepts JSON bodies up to 5 MB.

## Optional AI suggestions

Create a [Groq API key](https://console.groq.com/keys) in a Free plan organization. Set `GROQ_API_KEY` in `server/.env`, then restart the API process. Keep the key in the server environment. The signed-in workspace shows the suggestion control when the API has a key configured.

`POST /api/assistant/subtasks` accepts the selected task title and requires a signed-in session. The server sends that title to GPT-OSS 20B, validates the response, and returns reviewable suggestions. The app saves only the suggestions selected by the user. Check [Groq’s Free plan limits](https://console.groq.com/docs/rate-limits) for the model’s current quotas.

`POST /api/assistant/chat` uses the same key and authentication. It sends the user’s question and up to three previous question-and-reply pairs to GPT-OSS 20B. The endpoint returns validated text and has no task read or write operations.

`POST /api/assistant/priority` accepts a task title and a relative deadline in calendar days, or `null` for an undated task. It returns a validated Low, Medium, or High suggestion and a brief reason. The user can select it in the editor and save it through the existing task workflow.

`POST /api/assistant/card` accepts a task title and available card names. The server returns an exact name from the supplied list or `null` when there is no clear match. Card moves use the existing editor and Save action.

`POST /api/assistant/day-plan` accepts a minute budget and up to eight selected task titles, priorities, and relative due dates. The server verifies the returned task indices and combined duration. The app displays the plan in Agenda.

## Optional background reminder notifications

1. Apply [the reminder push migration](../supabase/migrations/20261205000000_reminder_push.sql) after the workspace migration.
2. Generate a stable VAPID pair with `npx.cmd --yes web-push@3.6.7 generate-vapid-keys`. Generate a separate random scheduler secret with `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. In Supabase **Edge Functions → Secrets**, set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a contact URL such as `mailto:you@example.com`), and `PUSH_CRON_SECRET`. The function uses Supabase’s built-in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Keep the VAPID private key and scheduler secret out of the client environment and Git.
4. Deploy with `supabase functions deploy deliver-reminders --project-ref YOUR_PROJECT_REF` from the repo root using an authenticated Supabase CLI. The function checks the dedicated scheduler secret on each request.
5. In [Supabase Vault](https://supabase.com/docs/guides/database/vault), create `voxtask_project_url` with the project URL (no trailing slash) and `voxtask_push_cron_secret` with the same scheduler secret. Run [the scheduler SQL](../supabase/schedule-reminders.sql) in the SQL Editor. Stop the job with `select cron.unschedule('voxtask-deliver-reminders');`.
6. Set `VITE_PUSH_PUBLIC_KEY` in the client environment to the same public key and rebuild or restart Vite. Sign in on localhost or HTTPS and select **Enable browser notifications** in the account panel. Allow browser notifications, set a task reminder for a few minutes ahead, wait for **Synced**, and close the tab. At delivery, click the notification to open My Tasks. Repeat after disabling notifications to check opt-out.

Push applies to synced pending reminders that become due after opt-in. The scheduler looks back up to one day and makes up to four attempts on transient failures. The browser alert omits task titles. Each browser gets one delivery per scheduled occurrence under normal operation, and the service worker groups alerts under a single notification. Dismissing the in-app reminder controls the next occurrence. Disabling notifications or signing out turns push off for that browser. Supabase Free projects can pause after inactivity, interrupting the scheduler. [Scheduling docs](https://supabase.com/docs/guides/functions/schedule-functions) · [Free plan](https://supabase.com/pricing)
