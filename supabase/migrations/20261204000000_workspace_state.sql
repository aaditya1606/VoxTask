begin;

create table public.workspace_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision integer not null check (revision > 0),
  tasks jsonb not null check (jsonb_typeof(tasks) = 'array'),
  cards jsonb not null check (jsonb_typeof(cards) = 'array')
);

alter table public.workspace_state enable row level security;

revoke all on public.workspace_state from public, anon, authenticated;
grant select, insert on public.workspace_state to authenticated;
grant update (revision, tasks, cards) on public.workspace_state to authenticated;

create policy "Read own workspace" on public.workspace_state
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Create own workspace" on public.workspace_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Update own workspace" on public.workspace_state
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
