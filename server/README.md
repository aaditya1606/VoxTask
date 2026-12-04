# VoxTask server

The Express API stores a versioned snapshot of an authenticated user's tasks and board cards. It verifies the user's Supabase Auth token and forwards that token and the project's publishable key to PostgREST. PostgreSQL row-level security limits access to the user's own row.

## Local setup

1. Sign in to the Supabase dashboard and create a project in a Free organization with a project slot available.
2. Open the new project's SQL Editor and run [the workspace migration](../supabase/migrations/20261204000000_workspace_state.sql) once.
3. Copy `.env.example` to `server/.env` and set the project URL and publishable key from the project's Connect dialog. Use the `sb_publishable_` key.
4. From the repository root, run `npm.cmd install` and then `npm.cmd run dev:api`. The API binds to `127.0.0.1:3001` by default.

`GET /api/health` checks whether Express is running. `GET /api/workspace` and `PUT /api/workspace` require a Supabase Auth access token in the `Authorization: Bearer` header. The frontend continues to use browser storage until the account and import UI is connected.

The first read returns revision `0` with empty tasks and cards. To save, send that revision or the latest revision returned by the API, along with both arrays. The server returns the saved snapshot with the incremented revision. A concurrent write or a retry after a lost success response returns HTTP `409`. Read the current snapshot before deciding whether another save is needed. The API accepts JSON bodies up to 5 MB.
