-- ====================================================================
-- MIM28 Ski Trip — v8: room name and photo changes in the feed
-- Run after schema_v7_vote_window.sql. Safe to run again.
--
-- The feed shows one card per room: its current name and photo, dated by the latest change.
-- The database stamps the time itself (phones cannot fake it). Organisers can hide a room's
-- card ("Hide from feed"); a later change by the room shows again.
-- ====================================================================

alter table teams add column if not exists name_at timestamptz;
alter table teams add column if not exists avatar_at timestamptz;
alter table teams add column if not exists feed_hidden_at timestamptz;

create or replace function stamp_team_changes() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.name is distinct from old.name then new.name_at := case when new.name is null then null else now() end;
  else new.name_at := old.name_at; end if;
  if new.avatar is distinct from old.avatar then new.avatar_at := case when new.avatar is null then null else now() end;
  else new.avatar_at := old.avatar_at; end if;
  return new;
end $$;
drop trigger if exists teams_stamp_changes on teams;
create trigger teams_stamp_changes before update on teams for each row execute function stamp_team_changes();

-- organisers hide a card (the row policy already limits direct updates to organisers)
grant update (feed_hidden_at) on teams to anon, authenticated;

-- Restart from zero also forgets hidden cards
create or replace function reset_game() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Organisers only'; end if;
  delete from ledger      where true;
  delete from ballots     where true;
  delete from submissions where true;
  delete from players     where true;
  update teams set name = null, avatar = null, feed_hidden_at = null where true;
  insert into settings (key, value) values ('epoch', '1')
  on conflict (key) do update
    set value = to_jsonb(coalesce((settings.value #>> '{}')::int, 0) + 1), updated_at = now();
end $$;
