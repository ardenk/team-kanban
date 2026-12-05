-- Applied to Supabase project "Flowboard" on 2026-11-21.

-- Who added each person (null for people added from the dashboard).
alter table public.team_members
  add column invited_by uuid default auth.uid() references auth.users (id) on delete set null;
create index team_members_invited_by_idx on public.team_members (invited_by);

-- Basic email shape check (lowercase is already enforced).
alter table public.team_members
  add constraint team_members_email_format check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- Team members can invite others. They can't fake who did the inviting.
create policy "Team can invite members"
  on public.team_members for insert to authenticated
  with check (
    (select private.is_team_member())
    and invited_by = (select auth.uid())
  );

-- Same read rule, written so Postgres evaluates the JWT once per query.
drop policy "Read own membership or whole team if a member" on public.team_members;
create policy "Read own membership or whole team if a member"
  on public.team_members for select to authenticated
  using (
    email = ((select auth.jwt()) ->> 'email')
    or (select private.is_team_member())
  );
