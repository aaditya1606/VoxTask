-- Run after setting the VoxTask secrets in Vault and deploying deliver-reminders.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'voxtask-deliver-reminders',
  '* * * * *',
  $job$
    select net.http_post(
      url := project.decrypted_secret || '/functions/v1/deliver-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-voxtask-cron-secret', secret.decrypted_secret
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    )
    from vault.decrypted_secrets project
    cross join vault.decrypted_secrets secret
    where project.name = 'voxtask_project_url'
      and secret.name = 'voxtask_push_cron_secret'
  $job$
);
