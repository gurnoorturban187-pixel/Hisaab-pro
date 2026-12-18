create schema if not exists private;

create table if not exists private.business_email_send_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  send_count integer not null default 0 check (send_count >= 0),
  primary key (user_id, window_start)
);

revoke all on schema private from public, anon, authenticated;
revoke all on private.business_email_send_limits from public, anon, authenticated;

create or replace function public.consume_business_email_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  current_window timestamptz := date_trunc('hour', now());
  new_count integer;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  insert into private.business_email_send_limits (user_id, window_start, send_count)
  values (caller_id, current_window, 1)
  on conflict (user_id, window_start)
  do update set send_count = private.business_email_send_limits.send_count + 1
  returning send_count into new_count;
  return new_count <= 10;
end;
$$;

revoke all on function public.consume_business_email_quota() from public, anon;
grant execute on function public.consume_business_email_quota() to authenticated;
