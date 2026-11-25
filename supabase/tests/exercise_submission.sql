-- CodeBro · M5 verification: exercises are checked by pattern or static answer
-- key, never executed. XP is awarded only on the first successful submission,
-- with a 20 XP bonus when no hint was opened.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '77777777-7777-4777-8777-777777777777';
delete from public.exercise_submissions where user_id = '77777777-7777-4777-8777-777777777777';
delete from public.xp_events where user_id = '77777777-7777-4777-8777-777777777777';
delete from auth.users where id = '77777777-7777-4777-8777-777777777777';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '77777777-7777-4777-8777-777777777777',
  'exercise-m5@example.com',
  '{"display_name": "Exercise Tester", "skill_level": "beginner", "interests": ["Safe browsing"]}'::jsonb
);

set request.jwt.claim.sub = '77777777-7777-4777-8777-777777777777';
set role authenticated;

do $$
declare
  v_result jsonb;
  v_xp integer;
  v_events integer;
  v_submissions integer;
  v_passed boolean;
begin
  -- Too short: rejected before pattern checks.
  v_result := public.submit_exercise('ex-url-safety', 'return');
  if (v_result ->> 'passed')::boolean then
    raise exception 'A too-short solution must not pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'A failed exercise must not award XP.';
  end if;

  -- Forbidden pattern: plain HTTP is rejected.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("http://"); }'
  );
  if (v_result ->> 'passed')::boolean then
    raise exception 'A forbidden pattern must not pass.';
  end if;

  -- First pass with no hints: 60 XP reward + 20 XP bonus.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("https://"); }'
  );
  if not (v_result ->> 'passed')::boolean then
    raise exception 'A valid solution must pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 80 then
    raise exception 'First pass must award 80 XP, got %.', v_result ->> 'xp_awarded';
  end if;

  -- Re-submitting the same exercise must not award XP again.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("https://"); }',
    p_hints_used => 0
  );
  if (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'A repeated pass must not re-award XP.';
  end if;

  -- Opening a hint removes the bonus but keeps the base reward.
  v_result := public.submit_exercise(
    'ex-pass-length',
    'function isStrongPassword(value) { return value.length >= 12; }',
    p_hints_used => 1
  );
  if not (v_result ->> 'passed')::boolean then
    raise exception 'The hinted solution must still pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 60 then
    raise exception 'A hinted pass must award 60 XP, got %.', v_result ->> 'xp_awarded';
  end if;

  -- Programming problems open only after their language lesson is complete.
  perform public.complete_lesson('les-prog-java');

  -- Fill-in-the-blank is checked as normalized static text, not executed.
  v_result := public.submit_exercise('ex-prog-java-fill', 'long');
  if (v_result ->> 'passed')::boolean then
    raise exception 'A wrong fill-in-the-blank answer must not pass.';
  end if;

  v_result := public.submit_exercise('ex-prog-java-fill', ' INT ');
  if not (v_result ->> 'passed')::boolean then
    raise exception 'A normalized static answer must pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 80 then
    raise exception 'A programming pass must award 80 XP, got %.', v_result ->> 'xp_awarded';
  end if;
  if not exists (
    select 1 from public.user_badges
    where user_id = auth.uid() and badge_id = 'badge-code-starter'
  ) then
    raise exception 'Solving a programming problem must award Code starter.';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 260 then
    raise exception 'Exercise XP total is %, expected 260.', v_xp;
  end if;

  select count(*) into v_events from public.xp_events where user_id = auth.uid();
  if v_events <> 4 then
    raise exception 'Expected 4 XP events after the lesson and three first passes, got %.', v_events;
  end if;

  select count(*), bool_and(passed) into v_submissions, v_passed
    from public.exercise_submissions
   where user_id = auth.uid() and exercise_id = 'ex-url-safety';
  if v_submissions <> 1 or not v_passed then
    raise exception 'Expected one passed submission row, got % rows (passed = %).', v_submissions, v_passed;
  end if;
end
$$;
