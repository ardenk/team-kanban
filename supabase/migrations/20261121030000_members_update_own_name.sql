-- Applied to Supabase project "Flowboard" on 2026-11-21.

-- Signed-in users may change only the display_name column, and only on their own row.
revoke update on public.team_members from authenticated, anon;
grant update (display_name) on public.team_members to authenticated;

create policy "Members can update their own name"
  on public.team_members for update to authenticated
  using (email = ((select auth.jwt()) ->> 'email'))
  with check (email = ((select auth.jwt()) ->> 'email'));

-- Live updates for name changes and new teammates.
alter publication supabase_realtime add table public.team_members;
