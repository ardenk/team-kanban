-- Due date is now optional.
alter table public.cards
  alter column due_date drop not null;
