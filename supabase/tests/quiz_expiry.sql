-- CodeBro · M4 verification: a timed attempt submitted after its limit must fail
-- and award no XP or badges, even with perfect answers.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '66666666-6666-4666-8666-666666666666';
delete from public.quiz_attempts where user_id = '66666666-6666-4666-8666-666666666666';
delete from public.xp_events where user_id = '66666666-6666-4666-8666-666666666666';
delete from auth.users where id = '66666666-6666-4666-8666-666666666666';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '66666666-6666-4666-8666-666666666666',
  'quizexpired@example.com',
  '{"display_name": "Quiz Expired", "skill_level": "beginner", "interests": ["Phishing"]}'::jsonb
);

set request.jwt.claim.sub = '66666666-6666-4666-8666-666666666666';

do $$
declare
  v_attempt uuid;
  v_result jsonb;
  v_xp integer;
  v_badges integer;
begin
  -- quiz-everyday has a 300 second limit; this attempt started six minutes ago.
  insert into public.quiz_attempts (quiz_id, user_id, started_at, max_score)
  values ('quiz-everyday', auth.uid(), now() - interval '6 minutes', 100)
  returning id into v_attempt;

  v_result := public.submit_quiz_attempt(
    v_attempt,
    '{
      "q-every-1": "The connection is encrypted, not that the site is trustworthy",
      "q-every-2": false,
      "q-every-3": "Close the tab and run your device''s own security check",
      "q-every-4": "domain",
      "q-every-5": "The official app store or vendor site",
      "q-every-6": false,
      "q-every-7": "http:",
      "q-every-8": "Deny the permission and consider a simpler app",
      "q-every-9": "stores",
      "q-every-10": true
    }'::jsonb
  );

  if (v_result #>> '{attempt,passed}')::boolean is not false then
    raise exception 'An expired attempt must not pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'An expired attempt must not award XP.';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 0 then
    raise exception 'Expired attempt changed profile XP to %.', v_xp;
  end if;

  select count(*) into v_badges from public.user_badges where user_id = auth.uid();
  if v_badges <> 0 then
    raise exception 'An expired attempt must not award badges (% granted).', v_badges;
  end if;
end
$$;
