-- CodeBro · M4 verification: quiz XP must only be awarded on the first pass.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '44444444-4444-4444-8444-444444444444';
delete from public.quiz_attempts where user_id = '44444444-4444-4444-8444-444444444444';
delete from public.xp_events where user_id = '44444444-4444-4444-8444-444444444444';
delete from auth.users where id = '44444444-4444-4444-8444-444444444444';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '44444444-4444-4444-8444-444444444444',
  'quizidem@example.com',
  '{"display_name": "Quiz Idem", "skill_level": "beginner", "interests": ["Phishing"]}'::jsonb
);

set request.jwt.claim.sub = '44444444-4444-4444-8444-444444444444';
set local role authenticated;

insert into public.quiz_attempts (quiz_id, user_id, started_at, max_score)
values ('quiz-phishing', '44444444-4444-4444-8444-444444444444', now() - interval '20 minutes', 100);

insert into public.quiz_attempts (quiz_id, user_id, started_at, max_score)
values ('quiz-phishing', '44444444-4444-4444-8444-444444444444', now() - interval '10 minutes', 100);

do $$
declare
  v_attempt_1 uuid;
  v_attempt_2 uuid;
  v_first_result jsonb;
  v_second_result jsonb;
  v_first_xp integer;
  v_second_xp integer;
  v_xp integer;
  v_xp_events integer;
begin
  select id into v_attempt_1
    from public.quiz_attempts
   where user_id = auth.uid() and quiz_id = 'quiz-phishing'
   order by started_at asc
   limit 1;

  select id into v_attempt_2
    from public.quiz_attempts
   where user_id = auth.uid() and quiz_id = 'quiz-phishing'
   order by started_at desc
   limit 1;

  -- Perfect first pass: every phishing question answered correctly.
  v_first_result := public.submit_quiz_attempt(
    v_attempt_1,
    '{
      "q-phish-1": "An urgent deadline and a login link",
      "q-phish-2": false,
      "q-phish-3": "Open the courier''s official app or website yourself",
      "q-phish-4": "url",
      "q-phish-5": "https://paypa1.com",
      "q-phish-6": false,
      "q-phish-7": "login.paypa1.com",
      "q-phish-8": "Change that password and turn on two-factor authentication",
      "q-phish-9": "suspicious",
      "q-phish-10": true
    }'::jsonb
  );
  v_first_xp := (v_first_result ->> 'xp_awarded')::integer;

  -- The learner passes again with a second attempt; XP must not be awarded twice.
  v_second_result := public.submit_quiz_attempt(
    v_attempt_2,
    '{
      "q-phish-1": "An urgent deadline and a login link",
      "q-phish-2": false,
      "q-phish-3": "Open the courier''s official app or website yourself",
      "q-phish-4": "url",
      "q-phish-5": "https://paypa1.com",
      "q-phish-6": false,
      "q-phish-7": "login.paypa1.com",
      "q-phish-8": "Change that password and turn on two-factor authentication",
      "q-phish-9": "suspicious",
      "q-phish-10": true
    }'::jsonb
  );
  v_second_xp := (v_second_result ->> 'xp_awarded')::integer;

  if (v_first_result ->> 'correct_count')::integer <> 10 then
    raise exception 'A perfect attempt must report 10 correct answers, got %.',
      v_first_result ->> 'correct_count';
  end if;
  if (v_second_result ->> 'correct_count')::integer <> 10 then
    raise exception 'The second perfect attempt must also report 10 correct answers, got %.',
      v_second_result ->> 'correct_count';
  end if;

  if (v_first_xp)::integer <> 100 then
    raise exception 'First passing quiz attempt must award the full XP reward.';
  end if;

  if (v_second_xp)::integer <> 0 then
    raise exception 'Second passing quiz attempt must not re-award XP.';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 100 then
    raise exception 'Quiz XP idempotency broken: XP after two passes is %, expected 100.', v_xp;
  end if;

  select count(*) into v_xp_events
    from public.xp_events
   where user_id = auth.uid();
  if v_xp_events <> 1 then
    raise exception 'Quiz XP idempotency broken: % XP events after two passes, expected 1.', v_xp_events;
  end if;
end
$$;
