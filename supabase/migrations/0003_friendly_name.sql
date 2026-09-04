-- Friendly / casual name for greetings and UI chips (separate from full display_name).

alter table public.memberships
  add column if not exists friendly_name text not null default '';

-- Backfill: first word of display_name when empty.
update public.memberships
set friendly_name = split_part(trim(display_name), ' ', 1)
where coalesce(trim(friendly_name), '') = ''
  and coalesce(trim(display_name), '') <> '';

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
grant execute on function public.join_household(text, text, text) to authenticated;
