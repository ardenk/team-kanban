-- Applied to Supabase project "Flowboard" (udaqxtqrlidlmuzbuxpb) on 2026-11-21.

-- Team allowlist: only signed-in users whose email is listed here can use the board.
create table public.team_members (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
alter table public.team_members enable row level security;

create policy "Members can see their own membership"
  on public.team_members for select to authenticated
  using (email = (select lower(auth.jwt() ->> 'email')));

create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_team_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where email = lower((select auth.jwt() ->> 'email'))
  );
$$;
revoke all on function private.is_team_member() from public;
grant execute on function private.is_team_member() to authenticated;

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  assignee text not null check (char_length(btrim(assignee)) between 1 and 100),
  priority text not null check (priority in ('High', 'Medium', 'Low')),
  due_date date not null,
  column_id text not null default 'backlog'
    check (column_id in ('backlog', 'in-progress', 'in-review', 'done')),
  sort_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cards_column_sort_idx on public.cards (column_id, sort_at);
create index cards_created_by_idx on public.cards (created_by);

alter table public.cards enable row level security;

create policy "Team can read cards" on public.cards
  for select to authenticated using ((select private.is_team_member()));
create policy "Team can add cards" on public.cards
  for insert to authenticated with check ((select private.is_team_member()));
create policy "Team can edit cards" on public.cards
  for update to authenticated
  using ((select private.is_team_member()))
  with check ((select private.is_team_member()));
create policy "Team can delete cards" on public.cards
  for delete to authenticated using ((select private.is_team_member()));

create function private.cards_before_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.column_id is distinct from old.column_id then
    new.sort_at := now();
  end if;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger cards_before_update
  before update on public.cards
  for each row execute function private.cards_before_update();

alter publication supabase_realtime add table public.cards;
