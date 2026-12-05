-- Security hardening.

-- 1. Least-privilege grants. RLS does not apply to TRUNCATE, and signed-out
--    visitors (anon) need no table access at all.
revoke all on public.boards, public.cards, public.team_members from anon;
revoke truncate, references, trigger on public.boards, public.cards, public.team_members from authenticated;
-- Nobody removes team members through the API (no DELETE policy exists anyway).
revoke delete on public.team_members from authenticated;

-- Trigger functions never need to be callable by API roles.
revoke execute on function private.cards_before_update() from public, anon, authenticated;
revoke execute on function private.boards_before_update() from public, anon, authenticated;

-- 2. Team membership now also requires a verified email, so nobody can get in
--    by signing up (unverified) with an address that was invited.
create or replace function private.is_team_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.team_members m on m.email = lower(u.email)
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.is_team_member() from public, anon;
grant execute on function private.is_team_member() to authenticated;

-- 3. team_members: team-only reads (a non-member has no row to see anyway),
--    and only a verified member can rename themselves.
drop policy "Read own membership or whole team if a member" on public.team_members;
create policy "Team can read members"
  on public.team_members for select to authenticated
  using ((select private.is_team_member()));

drop policy "Members can update their own name" on public.team_members;
create policy "Members can update their own name"
  on public.team_members for update to authenticated
  using (
    (select private.is_team_member())
    and email = lower((select auth.jwt()) ->> 'email')
  )
  with check (
    (select private.is_team_member())
    and email = lower((select auth.jwt()) ->> 'email')
  );

alter table public.team_members
  add constraint team_members_email_length check (char_length(email) <= 254);

-- 4. Cards can't be attributed to someone else.
drop policy "Team can add cards" on public.cards;
create policy "Team can add cards" on public.cards
  for insert to authenticated
  with check ((select private.is_team_member()) and created_by = (select auth.uid()));
