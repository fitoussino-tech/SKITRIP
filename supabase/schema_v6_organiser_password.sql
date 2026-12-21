-- ====================================================================
-- MIM28 Ski Trip — v6: the back office opens with one shared password
-- Run after schema_v5_rooms.sql. Safe to run again.
--
-- No organiser accounts any more. Anyone who knows the organiser password can use the
-- back office:
--   * organiser_login(password) checks it (stored only as a bcrypt hash) and gives that
--     browser a random "organiser pass", valid 30 days;
--   * the back office sends the pass with every request (header x-organiser-pass), and
--     is_admin() accepts it, so every existing "organisers only" rule keeps working;
--   * the password is set in the Supabase SQL editor (nobody else ever sees it):
--         select set_organiser_password('your new password');
--     and can be changed from the back office (Settings) by an organiser.
-- ====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists organiser_secret (
  id         int primary key default 1 check (id = 1),     -- one row: the password's hash
  hash       text not null,
  updated_at timestamptz not null default now()
);
create table if not exists organiser_passes (
  token_hash text primary key,                              -- sha256 of the pass, never the pass itself
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table organiser_secret enable row level security;     -- no policies: unreadable through the API
alter table organiser_passes enable row level security;
revoke all on organiser_secret, organiser_passes from anon, authenticated;

-- the pass sent by this request, if any
create or replace function organiser_pass() returns text
language sql stable set search_path = public as $$
  select nullif(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-organiser-pass', '')
$$;
create or replace function pass_hash(p text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(digest(coalesce(p, ''), 'sha256'), 'hex')
$$;

-- Organiser = a valid pass (or, as before, a row in admins for a signed-in account).
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from organiser_passes where token_hash = pass_hash(organiser_pass()) and expires_at > now())
      or exists (select 1 from admins where user_id = auth.uid())
$$;

-- The right password -> a new pass (null for a wrong one). A pause makes guessing slow.
create or replace function organiser_login(p_password text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare h text; tok text;
begin
  perform pg_sleep(0.5);
  select hash into h from organiser_secret where id = 1;
  if h is null or p_password is null or crypt(p_password, h) <> h then return null; end if;
  tok := encode(gen_random_bytes(32), 'hex');
  delete from organiser_passes where expires_at < now();
  insert into organiser_passes (token_hash, expires_at) values (pass_hash(tok), now() + interval '30 days');
  return tok;
end $$;

-- Sign this browser out.
create or replace function organiser_logout() returns void
language sql security definer set search_path = public, extensions as $$
  delete from organiser_passes where token_hash = pass_hash(organiser_pass())
$$;

-- Set the password from the Supabase SQL editor (signs every browser out).
create or replace function set_organiser_password(p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_password is null or char_length(p_password) < 10 then raise exception 'Use at least 10 characters'; end if;
  insert into organiser_secret (id, hash) values (1, crypt(p_password, gen_salt('bf', 10)))
  on conflict (id) do update set hash = excluded.hash, updated_at = now();
  delete from organiser_passes where true;
end $$;

-- An organiser changes it from the back office (other browsers are signed out, this one stays in).
create or replace function change_organiser_password(p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then raise exception 'Organisers only'; end if;
  if p_password is null or char_length(p_password) < 10 then raise exception 'Use at least 10 characters'; end if;
  update organiser_secret set hash = crypt(p_password, gen_salt('bf', 10)), updated_at = now() where id = 1;
  delete from organiser_passes where token_hash <> pass_hash(organiser_pass());
end $$;

-- Organisers now arrive without an account (role anon): open the organiser functions and
-- writes to anon too. Each one still checks is_admin() (functions) or an is_admin() policy (tables).
grant execute on function organiser_login(text)              to anon, authenticated;
grant execute on function organiser_logout()                 to anon, authenticated;
grant execute on function change_organiser_password(text)    to anon, authenticated;
revoke execute on function set_organiser_password(text)      from public, anon, authenticated;
revoke execute on function organiser_pass(), pass_hash(text) from public, anon, authenticated;
grant execute on function approve_submission(uuid, jsonb)    to anon;
grant execute on function reject_submission(uuid, text)      to anon;
grant execute on function reopen_submission(uuid)            to anon;
grant execute on function reset_game()                       to anon;
grant execute on function reset_slalom()                     to anon;
grant execute on function room_codes()                       to anon;
grant insert, delete on ledger to anon;                       -- policies: is_admin()
grant update (name, color, avatar) on teams to anon;          -- policy: is_admin() (rooms rename via update_team)

-- Housekeeping: nothing in the app needs TRUNCATE, and it would skip the row rules.
revoke truncate on all tables in schema public from anon, authenticated;
