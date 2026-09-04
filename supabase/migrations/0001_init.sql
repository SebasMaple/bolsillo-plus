-- Bolsillo+ schema. Run in the Supabase SQL editor or via supabase db push.

create extension if not exists pgcrypto;

create or replace function is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where household_id = hid and user_id = auth.uid()
  );
$$;

create table if not exists public.households (
  id uuid primary key,
  name text not null,
  timezone text not null default 'America/Bogota',
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memberships (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  friendly_name text not null default '',
  locale text not null default 'es',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.accounts (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  type text not null check (type in ('checking', 'savings', 'cash', 'investment', 'loan')),
  bank text,
  last_four text,
  opening_balance bigint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cards (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  bank text not null default '',
  brand text,
  last_four text,
  kind text not null check (kind in ('debit', 'credit')),
  credit_limit bigint,
  min_uses_per_period integer,
  linked_account_id uuid references public.accounts(id),
  opening_balance bigint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pockets (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  target bigint,
  color text not null default '#0E5C55',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income', 'expense')),
  icon text not null default '',
  color text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.movements (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  occurred_on date not null,
  type text not null check (type in ('income', 'expense', 'transfer', 'pocket_allocate')),
  amount bigint not null check (amount > 0),
  description text not null default '',
  account_id uuid references public.accounts(id),
  to_account_id uuid references public.accounts(id),
  card_id uuid references public.cards(id),
  pocket_id uuid references public.pockets(id),
  category_id uuid references public.categories(id),
  allocate_direction text check (allocate_direction in ('in', 'out')),
  created_by uuid not null,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists movements_household_date on public.movements (household_id, occurred_on);
create index if not exists memberships_user on public.memberships (user_id);

alter table public.households enable row level security;
alter table public.memberships enable row level security;
alter table public.accounts enable row level security;
alter table public.cards enable row level security;
alter table public.pockets enable row level security;
alter table public.categories enable row level security;
alter table public.movements enable row level security;

create policy households_select on public.households for select using (is_household_member(id));
create policy households_insert on public.households for insert with check (auth.uid() is not null);
create policy households_update on public.households for update using (is_household_member(id));

create policy memberships_select on public.memberships for select using (is_household_member(household_id));
create policy memberships_insert on public.memberships for insert with check (user_id = auth.uid());
create policy memberships_update on public.memberships for update using (is_household_member(household_id));

create policy accounts_all on public.accounts for all using (is_household_member(household_id)) with check (is_household_member(household_id));
create policy cards_all on public.cards for all using (is_household_member(household_id)) with check (is_household_member(household_id));
create policy pockets_all on public.pockets for all using (is_household_member(household_id)) with check (is_household_member(household_id));
create policy categories_all on public.categories for all using (is_household_member(household_id)) with check (is_household_member(household_id));
create policy movements_all on public.movements for all using (is_household_member(household_id)) with check (is_household_member(household_id));

create or replace function public.join_household(
  p_code text,
  p_display_name text,
  p_locale text default 'es',
  p_friendly_name text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
  casual text;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  select id into hid from public.households where invite_code = upper(trim(p_code));
  if hid is null then
    raise exception 'NOT_FOUND';
  end if;

  casual := nullif(trim(p_friendly_name), '');
  if casual is null then
    casual := split_part(trim(p_display_name), ' ', 1);
  end if;

  insert into public.memberships (household_id, user_id, display_name, friendly_name, locale)
  values (hid, auth.uid(), trim(p_display_name), casual, coalesce(p_locale, 'es'))
  on conflict (household_id, user_id) do update
    set display_name = excluded.display_name,
        friendly_name = excluded.friendly_name,
        locale = excluded.locale,
        updated_at = now();

  return hid;
end;
$$;

grant execute on function public.join_household(text, text, text, text) to authenticated;
grant execute on function public.is_household_member(uuid) to authenticated;

alter publication supabase_realtime add table public.accounts;
alter publication supabase_realtime add table public.cards;
alter publication supabase_realtime add table public.pockets;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.movements;
alter publication supabase_realtime add table public.memberships;
