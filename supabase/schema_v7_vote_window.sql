-- ====================================================================
-- MIM28 Ski Trip — v7: votes only count while they are open
-- Run after schema_v6_organiser_password.sql. Safe to run again.
-- Also fixes proofs sent as photo links (see the end of this file).
--
-- Each vote has a window in settings ('votes'). The app shows it, and the database refuses a
-- ballot outside it (the phone's clock does not matter: the server's does).
-- Best costume: from midnight after Wednesday's costume night until 14:00 Thursday, Paris time.
-- To move it: update settings set value = jsonb_set(value, '{v1,closes}', '"2027-01-07T16:00:00+01:00"') where key = 'votes';
-- ====================================================================

insert into settings (key, value)
values ('votes', '{"v1": {"opens": "2027-01-07T00:00:00+01:00", "closes": "2027-01-07T14:00:00+01:00"}}')
on conflict (key) do update set value = excluded.value, updated_at = now();

create or replace function vote_open(p_vote text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select now() >= (value -> p_vote ->> 'opens')::timestamptz and now() < (value -> p_vote ->> 'closes')::timestamptz
    from settings where key = 'votes'), false)
$$;
grant execute on function vote_open(text) to anon, authenticated;

drop policy if exists "insert ballots" on ballots;
create policy "insert ballots" on ballots for insert with check (vote_open(vote_id));

-- ====================================================================
-- Fix: proofs sent as a photo link (the "proofs" storage bucket) were refused with
-- "A photo is required": submit_proof only knew inline photos. It now takes either, like
-- the submission_photos check (is_photo).
-- ====================================================================
create or replace function submit_proof(p_team text, p_kind text, p_ref text, p_value text, p_by text, p_photo text)
returns submissions
language plpgsql security definer set search_path = public as $$
declare v submissions;
begin
  if p_kind not in ('challenge', 'bingo') then raise exception 'Unknown kind of proof'; end if;
  if not exists (select 1 from teams where id = p_team) then raise exception 'Unknown team'; end if;
  if p_photo is null or not is_photo(p_photo) then raise exception 'A photo is required'; end if;
  if char_length(p_photo) > 1500000 then raise exception 'That photo is too large'; end if;

  select * into v from submissions
   where team_id = p_team and kind = p_kind and ref_id = p_ref and status in ('pending', 'approved')
   order by created_at desc limit 1;
  if found then return v; end if;

  insert into submissions (team_id, kind, ref_id, value, status, by)
  values (p_team, p_kind, left(p_ref, 60), nullif(left(coalesce(p_value, ''), 20), ''), 'pending', left(coalesce(p_by, ''), 40))
  returning * into v;
  insert into submission_photos (submission_id, data) values (v.id, p_photo);
  return v;
end $$;
grant execute on function submit_proof(text, text, text, text, text, text) to anon, authenticated;
