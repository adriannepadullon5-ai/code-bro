-- CodeBro · M17 verification: programming lessons are always open, but their
-- problems stay locked until that language's lesson is completed. Hints and
-- answers leave the server only through the guarded RPCs.

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '77777778-7777-4777-8777-777777777778';
delete from public.exercise_submissions where user_id = '77777778-7777-4777-8777-777777777778';
delete from public.xp_events where user_id = '77777778-7777-4777-8777-777777777778';
delete from public.lesson_completions where user_id = '77777778-7777-4777-8777-777777777778';
delete from auth.users where id = '77777778-7777-4777-8777-777777777778';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '77777778-7777-4777-8777-777777777778',
  'programming-m17@example.com',
  '{"display_name": "Programming M17 Tester", "skill_level": "beginner", "interests": []}'::jsonb
);

set request.jwt.claim.sub = '77777778-7777-4777-8777-777777777778';
set role authenticated;

do $$
declare
  v_result jsonb;
  v_text text;
  i integer;
begin
  -- Every programming write is rejected with the stable code before the lesson.
  begin
    perform public.submit_exercise('ex-prog-java-fill', 'int');
    raise exception 'Submitting a locked problem must fail.';
  exception when sqlstate 'PGR01' then null;
  end;
  begin
    perform public.reveal_exercise_hint('ex-prog-java-fill');
    raise exception 'Revealing a locked hint must fail.';
  exception when sqlstate 'PGR01' then null;
  end;
  begin
    perform public.reveal_exercise_solution('ex-prog-java-fill');
    raise exception 'Revealing a locked solution must fail.';
  exception when sqlstate 'PGR01' then null;
  end;

  -- The lesson itself is open even though earlier Learn paths are incomplete.
  v_result := public.complete_lesson('les-prog-java');
  if (v_result ->> 'xp_awarded')::integer <> 40 then
    raise exception 'Programming lesson must award 40 XP, got %.', v_result ->> 'xp_awarded';
  end if;

  -- Hints arrive one at a time from the server.
  v_text := public.reveal_exercise_hint('ex-prog-java-fill');
  if v_text is distinct from 'Whole numbers use a primitive Java type.' then
    raise exception 'Unexpected first hint: %', v_text;
  end if;
  v_text := public.reveal_exercise_hint('ex-prog-java-fill');
  if v_text is distinct from 'The missing word is int.' then
    raise exception 'Unexpected second hint: %', v_text;
  end if;
  if exists (
    select 1 from public.exercise_submissions
    where user_id = auth.uid() and exercise_id = 'ex-prog-java-fill'
      and hints_revealed <> 2
  ) then
    raise exception 'Hint count was not persisted on the server.';
  end if;

  -- The answer key is withheld until three failed checks.
  begin
    perform public.reveal_exercise_solution('ex-prog-java-fill');
    raise exception 'Solution must not be available before three failures.';
  exception when sqlstate 'PGR02' then null;
  end;

  for i in 1..3 loop
    v_result := public.submit_exercise('ex-prog-java-fill', 'long');
    if (v_result ->> 'passed')::boolean then
      raise exception 'A wrong static answer must not pass.';
    end if;
  end loop;

  v_text := public.reveal_exercise_solution('ex-prog-java-fill');
  if v_text is distinct from 'int' then
    raise exception 'Unexpected revealed solution: %', v_text;
  end if;

  -- Passing after a reveal keeps the base reward but loses the 20 XP bonus,
  -- even though the client sends hintsUsed = 0.
  v_result := public.submit_exercise('ex-prog-java-fill', 'int', current_date, 0);
  if not (v_result ->> 'passed')::boolean then
    raise exception 'The correct static answer must pass.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 60 then
    raise exception 'Server-owned hint count must remove the bonus; got %.',
      v_result ->> 'xp_awarded';
  end if;

  -- Completing Java does not unlock Python.
  begin
    perform public.submit_exercise('ex-prog-python-fill', '3');
    raise exception 'Python must stay locked after Java is completed.';
  exception when sqlstate 'PGR01' then null;
  end;

  -- The read catalog keeps programming answers and hints on the server.
  if exists (
    select 1 from public.exercise_catalog
    where id = 'ex-prog-java-fill'
      and (solution <> '' or jsonb_array_length(hints) <> 0)
  ) then
    raise exception 'Programming answers leaked through the catalog view.';
  end if;

  -- Non-programming exercises keep their original static-check behaviour.
  v_result := public.submit_exercise(
    'ex-url-safety',
    'function isSafeUrl(url) { return url.startsWith("https://"); }'
  );
  if not (v_result ->> 'passed')::boolean then
    raise exception 'A non-programming exercise must still pass static checks.';
  end if;
end
$$;
