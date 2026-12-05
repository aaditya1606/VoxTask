begin;

create table public.reminder_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (
    length(endpoint) <= 2048 and endpoint ~
      '^https://(fcm[.]googleapis[.]com/fcm/send/|updates[.]push[.]services[.]mozilla[.]com/wpush/v2/|web[.]push[.]apple[.]com/|[a-z0-9-]+[.]notify[.]windows[.]com/w/)[A-Za-z0-9_./~%?=&+:-]+$'
  ),
  created_at timestamptz not null default now()
);

alter table public.reminder_push_subscriptions enable row level security;
revoke all on public.reminder_push_subscriptions from public, anon, authenticated;
grant select, insert (endpoint), delete on public.reminder_push_subscriptions to authenticated;
grant select, delete on public.reminder_push_subscriptions to service_role;
create policy "Read own reminder subscriptions" on public.reminder_push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own reminder subscriptions" on public.reminder_push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete own reminder subscriptions" on public.reminder_push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

create table public.reminder_push_deliveries (
  subscription_id uuid not null references public.reminder_push_subscriptions (id) on delete cascade,
  task_key text not null,
  reminder_at text not null,
  attempts integer not null,
  retry_at timestamptz not null,
  finished boolean not null default false,
  primary key (subscription_id, task_key, reminder_at)
);

alter table public.reminder_push_deliveries enable row level security;
revoke all on public.reminder_push_deliveries from public, anon, authenticated;
grant select, update on public.reminder_push_deliveries to service_role;

create function public.claim_reminder_pushes()
returns table (subscription_id uuid, endpoint text, task_key text, reminder_at text, attempts integer)
language plpgsql security definer set search_path = ''
as $$
declare
  cutoff text := to_char((now() - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  due_by text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  delete from public.reminder_push_deliveries d where d.reminder_at < cutoff;

  -- Match the canonical UTC strings stored in workspace snapshots.
  return query
  with due as (
    select distinct s.id, s.endpoint, encode(sha256(convert_to(task->>'id', 'UTF8')), 'hex') as key,
      task->>'reminderAt' as at
    from public.reminder_push_subscriptions s
    join public.workspace_state w on w.user_id = s.user_id
    cross join lateral jsonb_array_elements(w.tasks) as task
    where task->'completed' = 'false'::jsonb
      and jsonb_typeof(task->'id') in ('number', 'string')
      and task->>'reminderAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
      and task->>'reminderAt' between cutoff and due_by
      and task->>'reminderAt' >= to_char(s.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ), ready as (
    select due.* from due
    left join public.reminder_push_deliveries d
      on (d.subscription_id, d.task_key, d.reminder_at) = (due.id, due.key, due.at)
    where d.subscription_id is null or (not d.finished and d.attempts < 4 and d.retry_at <= now())
    order by due.at, due.id, due.key
    limit 50
  ), claimed as (
    insert into public.reminder_push_deliveries as d (subscription_id, task_key, reminder_at, attempts, retry_at)
    select r.id, r.key, r.at, 1, now() + interval '5 minutes' from ready r
    on conflict on constraint reminder_push_deliveries_pkey do update
      set attempts = d.attempts + 1, retry_at = excluded.retry_at
      where not d.finished and d.attempts < 4 and d.retry_at <= now()
    returning d.subscription_id, d.task_key, d.reminder_at, d.attempts
  )
  select c.subscription_id, r.endpoint, c.task_key, c.reminder_at, c.attempts
    from claimed c join ready r on (r.id, r.key, r.at) = (c.subscription_id, c.task_key, c.reminder_at);
end;
$$;

revoke all on function public.claim_reminder_pushes() from public, anon, authenticated;
grant execute on function public.claim_reminder_pushes() to service_role;

commit;
