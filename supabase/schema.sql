-- HisaabPro V3.0: one private JSON data record per authenticated user.
-- Run this script in Supabase Dashboard → SQL Editor.

create table if not exists public.business_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.business_data enable row level security;

drop policy if exists "Users can read their own business data" on public.business_data;
create policy "Users can read their own business data"
  on public.business_data for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own business data" on public.business_data;
create policy "Users can insert their own business data"
  on public.business_data for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own business data" on public.business_data;
create policy "Users can update their own business data"
  on public.business_data for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.set_business_data_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists business_data_updated_at on public.business_data;
create trigger business_data_updated_at
before update on public.business_data
for each row execute procedure public.set_business_data_updated_at();
