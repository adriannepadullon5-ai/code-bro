-- CodeBro · M4 verification: checking one answer must not complete the attempt,
-- and must never expose the correct answer.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '55555555-5555-4555-8555-555555555555';
delete from public.quiz_attempts where user_id = '55555555-5555-4555-8555-555555555555';
delete from public.xp_events where user_id = '55555555-5555-4555-8555-555555555555';
delete from auth.users where id = '55555555-5555-4555-8555-555555555555';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '55555555-5555-4555-8555-555555555555',
  'quizcheck@example.com',
  '{"display_name": "Quiz Check", "skill_level": "beginner", "interests": ["Phishing"]}'::jsonb
);

set request.jwt.claim.sub = '55555555-5555-4555-8555-555555555555';

do $$
declare
  v_attempt uuid;
  v_right jsonb;
  v_wrong jsonb;
  v_completed timestamptz;
begin
  insert into public.quiz_attempts (quiz_id, user_id, started_at, max_score)
  values ('quiz-phishing', auth.uid(), now(), 100)
  returning id into v_attempt;

  v_right := public.check_quiz_answer(
    v_attempt,
    'q-phish-1',
    to_jsonb('An urgent deadline and a login link'::text)
  );

  if (v_right ->> 'correct')::boolean is not true then
    raise exception 'A correct answer must grade as correct.';
  end if;
  if coalesce(v_right ->> 'explanation', '') = '' then
    raise exception 'Checking an answer must return the explanation.';
  end if;
  if v_right ? 'correct_answer' then
    raise exception 'Checking an answer must never expose the correct answer.';
  end if;

  v_wrong := public.check_quiz_answer(
    v_attempt,
    'q-phish-1',
    to_jsonb('A polite greeting'::text)
  );

  if (v_wrong ->> 'correct')::boolean is not false then
    raise exception 'A wrong answer must grade as incorrect.';
  end if;

  select completed_at into v_completed from public.quiz_attempts where id = v_attempt;
  if v_completed is not null then
    raise exception 'Checking an answer must not complete the attempt.';
  end if;

  -- The attempt is still submittable after per-answer checks.
  perform public.submit_quiz_attempt(
    v_attempt,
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

  select completed_at into v_completed from public.quiz_attempts where id = v_attempt;
  if v_completed is null then
    raise exception 'Submitting after per-answer checks must complete the attempt.';
  end if;
end
$$;
