-- Applied to Supabase project "Flowboard" on 2026-11-21.
alter table public.cards
  add column description text not null default ''
  check (char_length(description) <= 5000);
