-- CodeBro M17 — guided programming languages.
-- Paste this whole file into the Supabase SQL Editor. It is one transaction,
-- idempotent, and never updates or deletes user rows. Existing solved exercise
-- rows and XP are preserved.
--
-- A programming problem can only be checked, hinted or revealed after the
-- lesson in the SAME language module has been completed. The gate lives here,
-- not in the client. Answers and hint text leave the server only through the
-- two guarded RPCs below.

begin;

-- ---------------------------------------------------------------------------
-- Per-exercise reveal/failure state
-- ---------------------------------------------------------------------------
-- The catalog view below needs these M16 columns even on older databases.
alter table public.exercises
  add column if not exists kind text not null default 'code',
  add column if not exists solution text not null default '';

alter table public.exercise_submissions
  add column if not exists hints_revealed integer not null default 0,
  add column if not exists failed_attempts integer not null default 0,
  add column if not exists solution_revealed boolean not null default false;

-- ---------------------------------------------------------------------------
-- Programming lessons are always open. Learn paths keep their order.
-- ---------------------------------------------------------------------------
create or replace function public.path_unlocked(p_user uuid, p_path text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_path = 'path-programming'
      or not exists (
        select 1 from paths p
        where p.order_index < (select order_index from paths where id = p_path)
          and not path_completed(p_user, p.id)
      );
$$;

create or replace function public.module_unlocked(p_user uuid, p_module text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select m.path_id = 'path-programming'
      or (
        path_unlocked(p_user, m.path_id)
        and not exists (
          select 1 from modules sibling
          where sibling.path_id = m.path_id
            and sibling.order_index < m.order_index
            and not module_completed(p_user, sibling.id)
        )
      )
  from modules m
  where m.id = p_module;
$$;

create or replace function public.lesson_unlocked(p_user uuid, p_lesson text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select m.path_id = 'path-programming'
      or (
        module_unlocked(p_user, l.module_id)
        and not exists (
          select 1 from lessons sibling
          where sibling.module_id = l.module_id
            and sibling.order_index < l.order_index
            and not exists (
              select 1 from lesson_completions c
              where c.user_id = p_user and c.lesson_id = sibling.id
            )
        )
      )
  from lessons l
  join modules m on m.id = l.module_id
  where l.id = p_lesson;
$$;

-- ---------------------------------------------------------------------------
-- Language helpers
-- ---------------------------------------------------------------------------
create or replace function public.programming_exercise_language(p_exercise_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_exercise_id like 'ex-prog-java-%' then 'java'
    when p_exercise_id like 'ex-prog-python-%' then 'python'
    when p_exercise_id like 'ex-prog-css-%' then 'css'
    when p_exercise_id like 'ex-prog-html-%' then 'html'
    else null
  end;
$$;

create or replace function public.programming_language_label(p_language text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_language
    when 'css' then 'CSS'
    when 'html' then 'HTML'
    else initcap(coalesce(p_language, ''))
  end;
$$;

create or replace function public.assert_programming_lesson_unlocked(
  p_user uuid,
  p_exercise_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_language text := public.programming_exercise_language(p_exercise_id);
begin
  if v_language is null then
    return;
  end if;
  if exists (
    select 1 from public.lesson_completions
     where user_id = p_user and lesson_id = 'les-prog-' || v_language
  ) then
    return;
  end if;
  raise exception using
    errcode = 'PGR01',
    message = 'Finish the '
      || public.programming_language_label(v_language)
      || ' lesson to unlock these problems.';
end;
$$;

create or replace function public.record_exercise_failure(
  p_user uuid,
  p_exercise_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.programming_exercise_language(p_exercise_id) is null then
    return;
  end if;
  insert into public.exercise_submissions
    (user_id, exercise_id, passed, code, failed_attempts)
  values (p_user, p_exercise_id, false, '', 1)
  on conflict (user_id, exercise_id) do update
     set failed_attempts = public.exercise_submissions.failed_attempts + 1,
         submitted_at = now();
end;
$$;

-- ---------------------------------------------------------------------------
-- Static grading with the lesson gate and server-owned hint count
-- ---------------------------------------------------------------------------
create or replace function public.submit_exercise(
  p_exercise_id text,
  p_code text,
  p_today date default current_date,
  p_hints_used integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_exercise exercises%rowtype;
  v_min integer;
  v_already boolean;
  v_streak integer;
  v_award jsonb;
  v_answer text;
  v_solution text;
  v_fix_bugs integer;
  v_hint_free_bonus integer := 20;
  v_total_xp integer;
  v_failure jsonb;
  v_language text;
  v_hints_revealed integer := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_exercise from exercises where id = p_exercise_id;
  if not found then
    raise exception 'Exercise not found';
  end if;

  perform public.assert_programming_lesson_unlocked(v_user, p_exercise_id);

  v_language := public.programming_exercise_language(p_exercise_id);
  if v_language is not null then
    -- Clients cannot grant themselves the no-hint bonus by sending zero.
    select coalesce(hints_revealed, 0) into v_hints_revealed
      from public.exercise_submissions
     where user_id = v_user and exercise_id = p_exercise_id;
    v_hints_revealed := coalesce(v_hints_revealed, 0);
  else
    v_hints_revealed := greatest(coalesce(p_hints_used, 0), 0);
  end if;

  v_min := coalesce((v_exercise.validator ->> 'minLength')::integer, 0);
  if length(btrim(coalesce(p_code, ''))) < v_min then
    v_failure := jsonb_build_object(
      'message',
      'Your solution is too short. Keep the starter code and fill in the missing part.'
    );
  elsif exists (
    select 1 from jsonb_array_elements_text(
      coalesce(v_exercise.validator -> 'forbidden', '[]'::jsonb)
    ) as pattern
    where strpos(coalesce(p_code, ''), pattern) > 0
  ) then
    v_failure := jsonb_build_object(
      'message',
      'That approach is not allowed here. Re-read the prompt and keep the solution simple.'
    );
  elsif exists (
    select 1 from jsonb_array_elements_text(
      coalesce(v_exercise.validator -> 'required', '[]'::jsonb)
    ) as pattern
    where strpos(coalesce(p_code, ''), pattern) = 0
  ) then
    v_failure := jsonb_build_object(
      'message',
      'Your solution is missing a key part. Check the function name and the condition.'
    );
  elsif v_exercise.kind in ('fill-in-the-blank', 'arrange-code') then
    -- Fill-in-the-blank and arrange-code are graded by normalized text only.
    -- Nothing here parses, compiles or evaluates the submitted answer.
    v_answer := regexp_replace(
      lower(btrim(replace(coalesce(p_code, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    v_solution := regexp_replace(
      lower(btrim(replace(coalesce(v_exercise.solution, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    if coalesce(v_exercise.solution, '') = '' or v_answer is distinct from v_solution then
      v_failure := jsonb_build_object(
        'message',
        case
          when v_exercise.kind = 'arrange-code'
            then 'Not quite yet. Check the order of your lines and try again.'
          else 'Not quite yet. Check the missing word and try again.'
        end
      );
    end if;
  end if;

  if v_failure is not null then
    perform public.record_exercise_failure(v_user, p_exercise_id);
    return public.zero_award() || v_failure || jsonb_build_object('passed', false);
  end if;

  select exists (
    select 1 from exercise_submissions
    where user_id = v_user and exercise_id = p_exercise_id and passed
  ) into v_already;

  insert into exercise_submissions (user_id, exercise_id, passed, code)
  values (v_user, p_exercise_id, true, coalesce(p_code, ''))
  on conflict (user_id, exercise_id) do update
    set passed = true, code = excluded.code, submitted_at = now();

  if v_already then
    v_award := public.zero_award();
  else
    v_streak := touch_streak(v_user, p_today);
    v_total_xp := v_exercise.xp_reward + case
      when v_hints_revealed = 0 then v_hint_free_bonus
      else 0
    end;
    v_award := award_xp(v_user, v_total_xp, 'exercise', p_exercise_id);

    if v_streak >= 7 then
      perform grant_badge(v_user, 'badge-streak-7');
    end if;
    if v_exercise.id like 'ex-prog-%' then
      perform grant_badge(v_user, 'badge-code-starter');
    end if;

    select count(*) into v_fix_bugs
    from exercise_submissions s
    join exercises e on e.id = s.exercise_id
    where s.user_id = v_user and s.passed and e.kind = 'fix-the-bug';
    if v_fix_bugs >= 5 then
      perform grant_badge(v_user, 'badge-bug-squasher');
    end if;
  end if;

  return v_award || jsonb_build_object(
    'passed', true,
    'message', coalesce(v_exercise.validator ->> 'successMessage', 'Nice work.'),
    'output', 'Checks passed · no code was executed'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Guarded reveals: one hint at a time; answer only after three failed checks.
-- ---------------------------------------------------------------------------
create or replace function public.reveal_exercise_hint(p_exercise_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_exercise exercises%rowtype;
  v_language text;
  v_hints jsonb;
  v_count integer;
  v_hint jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_exercise from exercises where id = p_exercise_id;
  if not found then
    raise exception 'Exercise not found';
  end if;

  perform public.assert_programming_lesson_unlocked(v_user, p_exercise_id);

  v_language := public.programming_exercise_language(p_exercise_id);
  v_hints := coalesce(v_exercise.hints, '[]'::jsonb);
  if v_language is null then
    v_hint := v_hints -> 0;
    if jsonb_typeof(v_hint) = 'string' then
      return v_hint #>> '{}';
    end if;
    return coalesce(v_hint ->> 'text', '');
  end if;

  select coalesce(hints_revealed, 0) into v_count
    from public.exercise_submissions
   where user_id = v_user and exercise_id = p_exercise_id;
  v_count := coalesce(v_count, 0);
  if v_count >= jsonb_array_length(v_hints) then
    raise exception 'No more hints for this problem.';
  end if;

  insert into public.exercise_submissions
    (user_id, exercise_id, passed, code, hints_revealed)
  values (v_user, p_exercise_id, false, '', 1)
  on conflict (user_id, exercise_id) do nothing;
  if v_count > 0 then
    update public.exercise_submissions
       set hints_revealed = v_count + 1, submitted_at = now()
     where user_id = v_user and exercise_id = p_exercise_id;
  end if;

  v_hint := v_hints -> v_count;
  if jsonb_typeof(v_hint) = 'string' then
    return v_hint #>> '{}';
  end if;
  return coalesce(v_hint ->> 'text', '');
end;
$$;

create or replace function public.reveal_exercise_solution(p_exercise_id text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_exercise exercises%rowtype;
  v_language text;
  v_failures integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_exercise from exercises where id = p_exercise_id;
  if not found then
    raise exception 'Exercise not found';
  end if;

  perform public.assert_programming_lesson_unlocked(v_user, p_exercise_id);

  v_language := public.programming_exercise_language(p_exercise_id);
  if v_language is null then
    return coalesce(v_exercise.solution, '');
  end if;

  select coalesce(failed_attempts, 0) into v_failures
    from public.exercise_submissions
   where user_id = v_user and exercise_id = p_exercise_id;

  if coalesce(v_failures, 0) < 3 then
    raise exception using
      errcode = 'PGR02',
      message = 'Check your answer three times before revealing the solution.';
  end if;

  insert into public.exercise_submissions
    (user_id, exercise_id, passed, code, solution_revealed)
  values (v_user, p_exercise_id, false, '', true)
  on conflict (user_id, exercise_id) do update
     set solution_revealed = true, submitted_at = now();

  return coalesce(v_exercise.solution, '');
end;
$$;

-- ---------------------------------------------------------------------------
-- The client reads a catalog view: programming hints and answer keys never
-- leave the server through a table select.
-- ---------------------------------------------------------------------------
drop view if exists public.exercise_catalog;
create view public.exercise_catalog as
select
  e.id,
  e.module_id,
  e.slug,
  e.title,
  e.language,
  e.kind,
  e.prompt,
  e.starter_code,
  case when e.id like 'ex-prog-%' then ''::text else coalesce(e.solution, '') end as solution,
  case when e.id like 'ex-prog-%' then '[]'::jsonb else coalesce(e.hints, '[]'::jsonb) end as hints,
  e.xp_reward,
  e.validator,
  e.is_published
from public.exercises e
where e.is_published;

revoke select on public.exercises from authenticated;
grant select on public.exercise_catalog to authenticated;

-- New functions get PUBLIC EXECUTE by default. Hide internal helpers and the
-- guarded reveals from anon; authenticated callers reach them through RPC.
revoke all on function public.programming_exercise_language(text) from public, anon, authenticated;
revoke all on function public.programming_language_label(text) from public, anon, authenticated;
revoke all on function public.assert_programming_lesson_unlocked(uuid, text) from public, anon, authenticated;
revoke all on function public.record_exercise_failure(uuid, text) from public, anon, authenticated;
revoke all on function public.reveal_exercise_hint(text) from public, anon;
revoke all on function public.reveal_exercise_solution(text) from public, anon;
grant execute on function public.reveal_exercise_hint(text) to authenticated;
grant execute on function public.reveal_exercise_solution(text) to authenticated;

-- Recreating functions restores their default PUBLIC/anon grants, which the
-- anon-lockdown migration had removed. Close that hole again.
revoke all on function public.submit_exercise(text, text, date, integer) from public, anon;
grant execute on function public.submit_exercise(text, text, date, integer) to authenticated;
do $$
begin
  execute 'revoke all on function public.admin_save_exercise(text, text, text, text, text, text, text, jsonb, integer, boolean, text, text) from public, anon';
  execute 'grant execute on function public.admin_save_exercise(text, text, text, text, text, text, text, jsonb, integer, boolean, text, text) to authenticated';
exception when undefined_function then null;
end $$;
revoke all on function public.path_unlocked(uuid, text) from public, anon;
revoke all on function public.module_unlocked(uuid, text) from public, anon;
revoke all on function public.lesson_unlocked(uuid, text) from public, anon;

commit;
