-- Applied to Supabase project "Flowboard" on 2026-11-21.

-- Optional friendly name shown in the assignee dropdown (falls back to email).
alter table public.team_members
  add column display_name text check (char_length(btrim(display_name)) between 1 and 100);

-- Team members see the whole team; anyone signed in can see their own row (if any).
drop policy "Members can see their own membership" on public.team_members;
create policy "Read own membership or whole team if a member"
  on public.team_members for select to authenticated
  using (
    email = (select auth.jwt() ->> 'email')
    or (select private.is_team_member())
  );

-- Assignee becomes a reference to a team member's email; non-members become unassigned.
update public.cards c set assignee = lower(btrim(assignee));
update public.cards c set assignee = null
  where assignee is not null
    and not exists (select 1 from public.team_members m where m.email = c.assignee);

alter table public.cards
  alter column assignee drop not null,
  drop constraint if exists cards_assignee_check,
  add constraint cards_assignee_fkey foreign key (assignee)
    references public.team_members (email) on update cascade on delete set null;

create index cards_assignee_idx on public.cards (assignee);
