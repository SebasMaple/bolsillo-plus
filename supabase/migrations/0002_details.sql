-- Optional details for accounts, cards and categories.

alter table public.accounts
  add column if not exists bank text,
  add column if not exists last_four text;

alter table public.cards
  add column if not exists brand text,
  add column if not exists last_four text;

alter table public.categories
  add column if not exists icon text not null default '',
  add column if not exists color text not null default '';
