-- CodeBro · M5 verification: exercises are checked by pattern, never executed,
-- and XP is awarded only on the first successful submission.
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

  -- Valid solution: passes and awards the exercise reward once.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("https://"); }'
  );
  if not (v_result ->> 'passed')::boolean then
    raise exception 'A valid solution must pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 60 then
    raise exception 'First pass must award 60 XP, got %.', v_result ->> 'xp_awarded';
  end if;

  -- Re-submitting the same exercise must not award XP again.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("https://"); }'
  );
  if (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'A repeated pass must not re-award XP.';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 60 then
    raise exception 'Exercise XP idempotency broken: XP is %, expected 60.', v_xp;
  end if;

  select count(*) into v_events from public.xp_events where user_id = auth.uid();
  if v_events <> 1 then
    raise exception 'Expected 1 XP event after two passes, got %.', v_events;
  end if;

  select count(*), bool_and(passed) into v_submissions, v_passed
    from public.exercise_submissions
   where user_id = auth.uid() and exercise_id = 'ex-url-safety';
  if v_submissions <> 1 or not v_passed then
    raise exception 'Expected one passed submission row, got % rows (passed = %).', v_submissions, v_passed;
  end if;
end
$$;
