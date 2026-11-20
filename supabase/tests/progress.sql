-- CodeBro · Part 1 verification: the single get_progress RPC.
-- Run against a throwaway database after schema.sql + seed.sql (or after the
-- m9_admin + m11_progress migrations), with supabase/tests/stubs.sql loaded.
-- Proves the RPC, not the mocked Jest client.

\set ON_ERROR_STOP on

delete from public.user_badges where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.hint_reveals where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.challenge_solves where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.challenge_attempts where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.xp_events where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.activity_days where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from public.lesson_completions where user_id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');
delete from auth.users where id in ('a1111111-1111-4111-8111-111111111111', 'b2222222-2222-4222-8222-222222222222');

insert into auth.users (id, email, raw_user_meta_data)
values
  ('a1111111-1111-4111-8111-111111111111', 'progress-a@example.com',
   '{"display_name": "Progress A", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb),
  ('b2222222-2222-4222-8222-222222222222', 'progress-b@example.com',
   '{"display_name": "Progress B", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb);

set request.jwt.claim.sub = 'a1111111-1111-4111-8111-111111111111';
set role authenticated;

do $$
declare
  v_payload jsonb;
  v_other jsonb;
  v_bool boolean;
  v_text text;
  v_count integer;
begin
  -- Give learner A real progress: a lesson, a solve and one paid hint.
  perform public.complete_lesson('les-phish-1', current_date);
  perform public.submit_challenge_flag('chal-web-padlock', 'tf-false');
  perform public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-1');

  v_payload := public.get_progress();

  -- Exactly one coherent payload with all seven sections.
  foreach v_text in array array['profile','paths','modules','lessons','challenges','badges','activity_days'] loop
    if not (v_payload ? v_text) then
      raise exception 'get_progress is missing the % section.', v_text;
    end if;
  end loop;
  if v_payload ->> 'profile' is null
     or v_payload #>> '{profile,id}' <> 'a1111111-1111-4111-8111-111111111111' then
    raise exception 'get_progress must return the caller''s own profile.';
  end if;

  -- Progress flags come from the same rows the writes created.
  select (item ->> 'is_completed')::boolean into v_bool
    from jsonb_array_elements(v_payload -> 'lessons') as item(item)
   where item ->> 'id' = 'les-phish-1';
  if v_bool is distinct from true then
    raise exception 'The completed lesson must be flagged in get_progress.';
  end if;

  select (item ->> 'is_solved')::boolean into v_bool
    from jsonb_array_elements(v_payload -> 'challenges') as item(item)
   where item ->> 'id' = 'chal-web-padlock';
  if v_bool is distinct from true then
    raise exception 'The solved challenge must be flagged in get_progress.';
  end if;

  if not (v_payload -> 'activity_days' ? to_char(current_date, 'YYYY-MM-DD')) then
    raise exception 'Today''s local activity day must be in get_progress.';
  end if;

  select count(*) into v_count from public.user_badges where user_id = auth.uid();
  if (select count(*) from jsonb_array_elements(v_payload -> 'badges')
        where (value ->> 'earned_at') is not null) <> v_count then
    raise exception 'Earned badge count in get_progress does not match user_badges.';
  end if;

  -- Challenge answers never travel to the client.
  if exists (
    select 1 from jsonb_array_elements(v_payload -> 'challenges') as item(item)
     where item ?| array['flag_hash','accepted_flag_hashes','explanation']
  ) then
    raise exception 'get_progress leaked a challenge answer column.';
  end if;

  -- Hint text only for the hint this user paid for.
  select hint ->> 'hint_text' into v_text
    from jsonb_array_elements(v_payload -> 'challenges') as item(item)
    cross join lateral jsonb_array_elements(item -> 'hints') as hint(hint)
   where item ->> 'id' = 'chal-web-padlock'
     and hint ->> 'id' = 'hint-padlock-1';
  if v_text is null then
    raise exception 'A revealed hint must carry its text in get_progress.';
  end if;

  select hint ->> 'hint_text' into v_text
    from jsonb_array_elements(v_payload -> 'challenges') as item(item)
    cross join lateral jsonb_array_elements(item -> 'hints') as hint(hint)
   where item ->> 'id' = 'chal-web-padlock'
     and hint ->> 'id' = 'hint-padlock-2';
  if v_text is not null then
    raise exception 'An unrevealed hint must not carry its text in get_progress.';
  end if;

  -- Another learner gets their own, empty progress — no cross-account leakage.
  set request.jwt.claim.sub = 'b2222222-2222-4222-8222-222222222222';
  v_other := public.get_progress();
  if v_other #>> '{profile,id}' <> 'b2222222-2222-4222-8222-222222222222' then
    raise exception 'get_progress returned another user''s profile.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_other -> 'lessons') as item(item)
     where (item ->> 'is_completed')::boolean
  ) or exists (
    select 1 from jsonb_array_elements(v_other -> 'challenges') as item(item)
     where (item ->> 'is_solved')::boolean
  ) then
    raise exception 'A fresh learner borrowed another account''s progress.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_other -> 'challenges') as item(item)
    cross join lateral jsonb_array_elements(item -> 'hints') as hint(hint)
     where hint ->> 'hint_text' is not null
  ) then
    raise exception 'A fresh learner borrowed another account''s paid hint text.';
  end if;

  -- Unpublished content is invisible through the same read.
  reset role;
  update public.lessons set is_published = false where id = 'les-phish-1';
  set role authenticated;
  if exists (
    select 1 from jsonb_array_elements(public.get_progress() -> 'lessons') as item(item)
     where item ->> 'id' = 'les-phish-1'
  ) then
    raise exception 'Unpublished lessons must not appear in get_progress.';
  end if;
  reset role;
  update public.lessons set is_published = true where id = 'les-phish-1';
end $$;

reset role;
reset request.jwt.claim.sub;

\echo 'PASS: supabase/tests/progress.sql'
