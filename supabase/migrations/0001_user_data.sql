-- One row per synced record, owned by a user. Last write wins; deletes are tombstones.
create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id)
);

create index if not exists user_data_user_updated on public.user_data (user_id, updated_at);

create or replace function public.user_data_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch before insert or update on public.user_data
  for each row execute function public.user_data_touch();

alter table public.user_data enable row level security;

create policy "own rows: read" on public.user_data for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.user_data for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.user_data for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.user_data for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.user_data to authenticated;
revoke all on public.user_data from anon;
