-- CodeBro · Part 2 verification: in-place challenge answer types.
-- Run after schema.sql + seed.sql + m9_admin.sql + m11_progress.sql + m12.
-- This suite recreates live progress, re-applies the idempotent migration and
-- proves that answers, XP, audits and content versions survive untouched.

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.hint_reveals where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.challenge_solves where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.challenge_attempts where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.xp_events where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.activity_days where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from public.lesson_completions where user_id = 'c1111111-1111-4111-8111-111111111111';
delete from auth.users where id = 'c1111111-1111-4111-8111-111111111111';

insert into auth.users (id, email, raw_user_meta_data)
values (
  'c1111111-1111-4111-8111-111111111111',
  'challenge-types@example.com',
  '{"display_name": "Challenge Types", "skill_level": "beginner"}'::jsonb
);

set request.jwt.claim.sub = 'c1111111-1111-4111-8111-111111111111';
set role authenticated;

do $$
begin
  -- Existing progress on a challenge that m12 converts in place.
  perform public.submit_challenge_flag('chal-web-padlock', 'tf-false');
  perform public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-1');
  perform public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-2');
end $$;

reset role;

-- Snapshot the live data, then re-apply the migration exactly as an operator
-- would on an existing project. A safe delta must be a no-op here.
create temp table challenge_types_before as
select
  (select xp from public.profiles where id = 'c1111111-1111-4111-8111-111111111111') as xp,
  (select count(*) from public.challenge_solves
    where user_id = 'c1111111-1111-4111-8111-111111111111') as solves,
  (select count(*) from public.hint_reveals
    where user_id = 'c1111111-1111-4111-8111-111111111111') as reveals,
  (select count(*) from public.xp_events
    where user_id = 'c1111111-1111-4111-8111-111111111111') as xp_events,
  (select count(*) from public.admin_audit_log) as audit_rows,
  public.content_version() as content_version,
  (select jsonb_object_agg(id, points) from public.challenges) as points;

\ir ../migrations/m12_challenge_types.sql

do $$
declare
  v_before challenge_types_before%rowtype;
begin
  select * into v_before from challenge_types_before;

  if (select xp from public.profiles where id = 'c1111111-1111-4111-8111-111111111111')
       <> v_before.xp then
    raise exception 'Re-applying m12 changed the learner''s XP.';
  end if;
  if (select count(*) from public.challenge_solves
       where user_id = 'c1111111-1111-4111-8111-111111111111') <> v_before.solves then
    raise exception 'Re-applying m12 changed challenge solves.';
  end if;
  if (select count(*) from public.hint_reveals
       where user_id = 'c1111111-1111-4111-8111-111111111111') <> v_before.reveals then
    raise exception 'Re-applying m12 changed hint reveals.';
  end if;
  if (select count(*) from public.xp_events
       where user_id = 'c1111111-1111-4111-8111-111111111111') <> v_before.xp_events then
    raise exception 'Re-applying m12 changed XP events.';
  end if;
  if (select count(*) from public.admin_audit_log) <> v_before.audit_rows then
    raise exception 'Re-applying m12 wrote audit rows.';
  end if;
  if public.content_version() <> v_before.content_version then
    raise exception 'Re-applying m12 bumped the content version.';
  end if;
  if (select jsonb_object_agg(id, points) from public.challenges) <> v_before.points then
    raise exception 'Re-applying m12 changed challenge points.';
  end if;
end $$;

set role authenticated;

do $$
declare
  v_result jsonb;
  v_value text;
  v_options jsonb;
begin
  -- Every seeded challenge carries one of the three answer types.
  if exists (
    select 1 from public.challenges
    where answer_type not in ('multiple_choice', 'true_false', 'identification')
  ) then
    raise exception 'Every seeded challenge needs a valid answer type.';
  end if;

  -- Public options carry only presentation data, never a correctness marker.
  select options into v_options from public.challenges where id = 'chal-pass-length';
  if exists (
    select 1 from jsonb_array_elements(v_options) as option(item)
     where item ?| array['correct', 'isCorrect', 'correct_option_id', 'correctOptionId']
  ) then
    raise exception 'Public options must not mark the correct answer.';
  end if;

  -- Multiple choice grades by option id. Option text is never accepted.
  v_result := public.submit_challenge_flag('chal-pass-length', 'correct-horse-battery-staple');
  if coalesce((v_result ->> 'correct')::boolean, false) then
    raise exception 'Multiple choice must not grade by option text.';
  end if;
  v_result := public.submit_challenge_flag('chal-pass-length', 'opt-a');
  if coalesce((v_result ->> 'correct')::boolean, false) then
    raise exception 'A wrong option id must not solve the challenge.';
  end if;
  v_result := public.submit_challenge_flag('chal-pass-length', 'opt-c');
  if not (v_result ->> 'correct')::boolean
     or (v_result ->> 'xp_awarded')::integer <> 80 then
    raise exception 'The correct option id must award 80 XP.';
  end if;

  -- True/false also grades by id, using ids that differ from the label text.
  v_result := public.submit_challenge_flag('chal-social-otp', 'no');
  if coalesce((v_result ->> 'correct')::boolean, false) then
    raise exception 'True/false must not grade by yes/no text.';
  end if;
  v_result := public.submit_challenge_flag('chal-social-otp', 'tf-false');
  if not (v_result ->> 'correct')::boolean
     or (v_result ->> 'xp_awarded')::integer <> 120 then
    raise exception 'The correct true/false option id must award 120 XP.';
  end if;

  -- The hidden correct option id is unreadable from every client surface.
  begin
    select correct_option_id into v_value
      from public.challenges where id = 'chal-pass-length';
    raise exception 'A learner must not read correct_option_id from challenges.';
  exception when insufficient_privilege then null;
  end;

  if public.get_progress()::text like '%correct_option_id%' then
    raise exception 'get_progress leaked correct_option_id.';
  end if;
  if public.get_progress()::text like '%correctOptionId%' then
    raise exception 'get_progress leaked a camel-case correct option id.';
  end if;
  if public.submit_challenge_flag('chal-net-dns', 'wrong')::text like '%correct_option_id%' then
    raise exception 'A grading result leaked correct_option_id.';
  end if;

  begin
    perform public.admin_save_challenge(
      'chal-m12-nope', 'm12-nope', 'Nope', 'web', 'beginner', 10, 'Nope',
      '{"type":"text","content":"nope"}'::jsonb,
      'multiple_choice',
      '[{"id":"opt-a","label":"A"},{"id":"opt-b","label":"B"}]'::jsonb,
      'opt-b', '', array[]::text[], '', 3, true
    );
    raise exception 'A non-admin must not save challenges.';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
drop table challenge_types_before;
reset request.jwt.claim.sub;

\echo 'PASS: supabase/tests/challenge_types.sql'
