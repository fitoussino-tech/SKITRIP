-- ====================================================================
-- MIM28 Ski Trip — v5: real rooms, secret room codes
-- Run after schema_v4_slalom.sql. Safe to run again.
--
-- Before: room codes sat in the teams table, which every phone can read, and any phone
-- could add a room or rename someone else's. Now:
--   * codes live in room_codes, which no phone can read; the database checks a typed code
--     with room_for_code() and answers with the room only;
--   * a room's name, colour and photo change through update_team(), which needs that
--     room's code; organisers (back office) can still edit any room directly;
--   * nobody can add or delete rooms through the app.
-- The list of rooms and people is loaded by the organisers (it is not in this repo: the
-- repo is public and the codes must stay secret).
-- ====================================================================

create table if not exists room_codes (
  team_id text primary key references teams(id) on delete cascade,
  code    text not null unique check (code ~ '^[A-Z0-9]{4,12}$')
);
alter table room_codes enable row level security;   -- and no policy at all: unreadable through the API
revoke all on room_codes from anon, authenticated;

-- move any codes still in teams, then drop the column
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'teams' and column_name = 'code') then
    insert into room_codes (team_id, code)
      select id, upper(code) from teams where code ~* '^[A-Z0-9]{4,12}$'
      on conflict (team_id) do nothing;
    alter table teams drop column code;
  end if;
end $$;

-- teams: phones read them and change nothing directly
drop policy if exists "insert teams" on teams;
drop policy if exists "update teams" on teams;
drop policy if exists "organisers update teams" on teams;
create policy "organisers update teams" on teams for update using (is_admin()) with check (is_admin());
revoke insert, update, delete on teams from anon, authenticated;
grant  update (name, color, avatar) on teams to authenticated;      -- and the policy above: organisers only

-- A typed room code -> the room's id, or null. A short pause makes guessing codes slow.
create or replace function room_for_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  perform pg_sleep(0.3);
  select team_id into v from room_codes where code = upper(btrim(coalesce(p_code, '')));
  return v;
end $$;

-- A room changes its own name, colour or photo. p_patch: any of {"name", "color", "avatar"}.
-- The existing checks on teams still apply (name length, hex colour, photo format).
create or replace function update_team(p_team text, p_code text, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from room_codes where team_id = p_team and code = upper(btrim(coalesce(p_code, '')))) then
    raise exception 'Wrong room code';
  end if;
  update teams set
    name   = case when p_patch ? 'name'   then nullif(btrim(p_patch ->> 'name'), '') else name end,
    color  = case when p_patch ? 'color'  then p_patch ->> 'color'  else color end,
    avatar = case when p_patch ? 'avatar' then p_patch ->> 'avatar' else avatar end
  where id = p_team;
end $$;

-- Organisers: every room's code, for the back office.
create or replace function room_codes() returns table (team_id text, code text)
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Organisers only'; end if;
  return query select rc.team_id, rc.code from room_codes rc order by rc.team_id;
end $$;

grant execute on function room_for_code(text)              to anon, authenticated;
grant execute on function update_team(text, text, jsonb)   to anon, authenticated;
grant execute on function room_codes()                     to authenticated;
revoke execute on function room_codes()                    from public, anon;
