-- CodeBro · programming schema + RPCs only (safe to re-run).
-- Run this BEFORE supabase/programming-content.sql.

-- ===========================================================================
-- 1. Exercise schema: safe kind + static answer key
-- ===========================================================================
alter table public.exercises add column if not exists kind text not null default 'code';
alter table public.exercises add column if not exists solution text not null default '';

do $$
begin
  alter table public.exercises add constraint exercises_kind_check
    check (kind in ('code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code'));
exception when duplicate_object then null;
end $$;

-- ===========================================================================
-- 2. submit_exercise: kind-aware, hint-aware, never executes submitted code
-- ===========================================================================
-- Drop the old 3-argument overload. Leaving it in place makes a short RPC call
-- ambiguous with the new signature (both have optional trailing arguments).
drop function if exists public.submit_exercise(text, text, date);

create or replace function public.submit_exercise(
  p_exercise_id text,
  p_code text,
  p_today date default current_date,
  p_hints_used integer default 0
)
returns jsonb
language plpgsql security definer set search_path = public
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
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_exercise from exercises where id = p_exercise_id;
  if not found then
    raise exception 'Exercise not found';
  end if;

  v_min := coalesce((v_exercise.validator ->> 'minLength')::integer, 0);
  if length(btrim(coalesce(p_code, ''))) < v_min then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'Your solution is too short. Keep the starter code and fill in the missing part.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'forbidden', '[]'::jsonb)) as pattern
    where strpos(coalesce(p_code, ''), pattern) > 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'That approach is not allowed here. Re-read the prompt and keep the solution simple.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'required', '[]'::jsonb)) as pattern
    where strpos(coalesce(p_code, ''), pattern) = 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'Your solution is missing a key part. Check the function name and the condition.'
    );
  end if;

  -- Fill-in-the-blank and arrange-code are graded by normalized text only.
  -- Nothing here parses, compiles or evaluates the submitted answer.
  if v_exercise.kind in ('fill-in-the-blank', 'arrange-code') then
    v_answer := regexp_replace(
      lower(btrim(replace(coalesce(p_code, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    v_solution := regexp_replace(
      lower(btrim(replace(coalesce(v_exercise.solution, ''), E'\r\n', E'\n'))), '[[:space:]]+', ' ', 'g'
    );
    if coalesce(v_exercise.solution, '') = '' or v_answer is distinct from v_solution then
      return public.zero_award() || jsonb_build_object(
        'passed', false,
        'message', case
          when v_exercise.kind = 'arrange-code'
            then 'Not quite yet. Check the order of your lines and try again.'
          else 'Not quite yet. Check the missing word and try again.'
        end
      );
    end if;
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
      when greatest(coalesce(p_hints_used, 0), 0) = 0 then v_hint_free_bonus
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

grant execute on function public.submit_exercise(text, text, date, integer) to authenticated;

-- ===========================================================================
-- 3. Admin exercise writes preserve kind/solution when the form omits them
-- ===========================================================================
drop function if exists public.admin_save_exercise(
  text, text, text, text, text, text, text, jsonb, integer, boolean
);

create or replace function public.admin_save_exercise(
  p_id text,
  p_module_id text,
  p_slug text,
  p_title text,
  p_language text,
  p_prompt text,
  p_starter_code text,
  p_hints jsonb,
  p_xp_reward integer,
  p_published boolean,
  -- NULL means "keep the existing value" on update, or "use the default" on insert.
  p_kind text default null,
  p_solution text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Exercise id is required';
  end if;
  if p_module_id is null or not exists (select 1 from public.modules m where m.id = p_module_id) then
    raise exception 'Exercise module not found';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_language is null or p_language not in ('javascript', 'typescript', 'tsx', 'json', 'sql', 'bash', 'python', 'java', 'css', 'html', 'text') then
    raise exception 'Unknown exercise language: %', p_language;
  end if;
  if p_kind is not null and p_kind not in ('code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code') then
    raise exception 'Unknown exercise kind: %', p_kind;
  end if;
  if p_prompt is null or btrim(p_prompt) = '' then
    raise exception 'Exercise prompt is required';
  end if;
  if p_hints is not null and jsonb_typeof(p_hints) <> 'array' then
    raise exception 'Exercise hints must be an array';
  end if;
  if p_xp_reward is null or p_xp_reward < 0 then
    raise exception 'XP reward cannot be negative';
  end if;

  select exists (select 1 from public.exercises e where e.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(e) into v_before from public.exercises e where e.id = p_id;
  end if;

  if v_existed then
    update public.exercises
       set module_id = p_module_id,
           slug = p_slug,
           title = p_title,
           language = p_language,
           kind = coalesce(p_kind, v_before ->> 'kind', 'code'),
           prompt = p_prompt,
           starter_code = coalesce(p_starter_code, ''),
           solution = coalesce(p_solution, v_before ->> 'solution', ''),
           hints = coalesce(p_hints, '[]'::jsonb),
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.exercises
      (id, module_id, slug, title, language, kind, prompt, starter_code, solution, hints, xp_reward, is_published)
    values
      (p_id, p_module_id, p_slug, p_title, p_language, coalesce(p_kind, 'code'),
       p_prompt, coalesce(p_starter_code, ''), coalesce(p_solution, ''),
       coalesce(p_hints, '[]'::jsonb), p_xp_reward, p_published);
  end if;

  select to_jsonb(e) into v_after from public.exercises e where e.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'exercise', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_exercise(
  text, text, text, text, text, text, text, jsonb, integer, boolean, text, text
) to authenticated;
