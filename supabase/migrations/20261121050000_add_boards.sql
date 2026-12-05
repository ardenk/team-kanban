-- Applied to Supabase project "Flowboard" on 2026-11-21.
-- Boards: shared with everyone on the team list.
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index boards_created_by_idx on public.boards (created_by);
create index boards_created_at_idx on public.boards (created_at);

alter table public.boards enable row level security;

create policy "Team can read boards" on public.boards
  for select to authenticated using ((select private.is_team_member()));
create policy "Team can create boards" on public.boards
  for insert to authenticated
  with check ((select private.is_team_member()) and created_by = (select auth.uid()));
create policy "Team can rename boards" on public.boards
  for update to authenticated
  using ((select private.is_team_member()))
  with check ((select private.is_team_member()));
create policy "Team can delete boards" on public.boards
  for delete to authenticated using ((select private.is_team_member()));

create function private.boards_before_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;
create trigger boards_before_update
  before update on public.boards
  for each row execute function private.boards_before_update();

-- Existing cards move into a default "Team board".
alter table public.cards add column board_id uuid references public.boards (id) on delete cascade;

with b as (
  insert into public.boards (name, created_by, created_at)
  values ('Team board', null, coalesce((select min(created_at) from public.cards), now()))
  returning id
)
update public.cards set board_id = (select id from b);

alter table public.cards alter column board_id set not null;

drop index if exists public.cards_column_sort_idx;
create index cards_board_column_sort_idx on public.cards (board_id, column_id, sort_at);

-- A card stays on the board it was created on.
create or replace function private.cards_before_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.column_id is distinct from old.column_id then
    new.sort_at := now();
  end if;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  new.board_id := old.board_id;
  return new;
end;
$$;

alter publication supabase_realtime add table public.boards;
