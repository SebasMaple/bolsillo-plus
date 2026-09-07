-- Optional owners for household-vs-person filtering (null = shared).
-- RLS stays household-wide; ownership is a client-side view filter.

alter table public.accounts
  add column if not exists owner_user_id uuid references auth.users(id);

alter table public.cards
  add column if not exists owner_user_id uuid references auth.users(id);
