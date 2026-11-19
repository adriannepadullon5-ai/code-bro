-- CodeBro · Supabase schema
-- Run this once in the Supabase SQL editor (or `supabase db reset`) before seed.sql.
-- All progress tables are protected by row level security; the RPCs below are the
-- only write paths for XP, streaks, quiz grading, flags and hints.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null,
  initials text not null default '?',
  skill_level text not null default 'beginner'
    check (skill_level in ('beginner', 'intermediate', 'advanced')),
  interests text[] not null default '{}',
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  streak_current integer not null default 0 check (streak_current >= 0),
  streak_longest integer not null default 0 check (streak_longest >= 0),
  last_active_on date,
  theme_preference text not null default 'system'
    check (theme_preference in ('system', 'light', 'dark')),
  notifications_enabled boolean not null default true,
  is_admin boolean not null default false,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now()
);

-- Existing databases created before M7 need the new column.
alter table public.profiles add column if not exists deletion_requested_at timestamptz;

-- ---------------------------------------------------------------------------
-- Learning content
-- ---------------------------------------------------------------------------
create table if not exists public.paths (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  icon text not null default 'shield-check',
  order_index integer not null default 0
);

create table if not exists public.modules (
  id text primary key,
  path_id text not null references public.paths (id) on delete cascade,
  slug text not null unique,
  title text not null,
  description text not null default '',
  icon text not null default 'book-open',
  order_index integer not null default 0,
  xp_reward integer not null default 150
);

create table if not exists public.lessons (
  id text primary key,
  module_id text not null references public.modules (id) on delete cascade,
  slug text not null unique,
  title text not null,
  summary text not null default '',
  content jsonb not null default '[]'::jsonb,
  order_index integer not null default 0,
  estimated_minutes integer not null default 5,
  xp_reward integer not null default 40
);

create table if not exists public.quizzes (
  id text primary key,
  module_id text references public.modules (id) on delete cascade,
  path_id text references public.paths (id) on delete cascade,
  slug text not null unique,
  title text not null,
  description text not null default '',
  kind text not null default 'module' check (kind in ('module', 'path')),
  time_limit_seconds integer,
  pass_score integer not null default 70 check (pass_score between 0 and 100),
  xp_reward integer not null default 100
);

create table if not exists public.quiz_questions (
  id text primary key,
  quiz_id text not null references public.quizzes (id) on delete cascade,
  type text not null
    check (type in ('multiple_choice', 'true_false', 'fill_blank', 'code_output')),
  prompt text not null,
  code_snippet text,
  options jsonb,
  points integer not null default 10,
  correct_answer jsonb not null,
  accepted_answers jsonb,
  explanation text not null default ''
);

create table if not exists public.challenges (
  id text primary key,
  slug text not null unique,
  title text not null,
  category text not null
    check (category in ('phishing', 'passwords', 'web', 'network', 'forensics', 'social')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  points integer not null default 100,
  prompt text not null,
  payload jsonb not null,
  flag text not null,
  accepted_flags text[] not null default '{}',
  explanation text not null default '',
  estimated_minutes integer not null default 3
);

create table if not exists public.challenge_hints (
  id text primary key,
  challenge_id text not null references public.challenges (id) on delete cascade,
  text text not null,
  point_cost integer not null default 10 check (point_cost >= 0)
);

create table if not exists public.exercises (
  id text primary key,
  module_id text not null references public.modules (id) on delete cascade,
  slug text not null unique,
  title text not null,
  language text not null default 'javascript',
  prompt text not null,
  starter_code text not null default '',
  hints jsonb not null default '[]'::jsonb,
  xp_reward integer not null default 60,
  validator jsonb not null default '{}'::jsonb
);

create table if not exists public.badges (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  icon text not null default 'award'
);

-- ---------------------------------------------------------------------------
-- Per-user progress
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_completions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id text not null references public.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_id text not null references public.quizzes (id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  score integer not null default 0,
  max_score integer not null default 0,
  passed boolean not null default false,
  answers jsonb not null default '[]'::jsonb
);

create table if not exists public.challenge_solves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id text not null references public.challenges (id) on delete cascade,
  solved_at timestamptz not null default now(),
  points_awarded integer not null default 0,
  primary key (user_id, challenge_id)
);

create table if not exists public.hint_reveals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id text not null references public.challenges (id) on delete cascade,
  hint_id text not null references public.challenge_hints (id) on delete cascade,
  points_spent integer not null default 0,
  revealed_at timestamptz not null default now(),
  primary key (user_id, hint_id)
);

create table if not exists public.exercise_submissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id text not null references public.exercises (id) on delete cascade,
  passed boolean not null default false,
  code text not null default '',
  submitted_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

create table if not exists public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id text not null references public.badges (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  source text not null
    check (source in ('lesson', 'quiz', 'exercise', 'challenge', 'streak', 'badge')),
  source_id text,
  amount integer not null,
  created_at timestamptz not null default now()
);

-- One row per local calendar day with activity. The client sends its own
-- `today` so the streak follows the device timezone, not the server clock.
create table if not exists public.activity_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  active_on date not null,
  primary key (user_id, active_on)
);

-- Wrong flag attempts back the 5-guesses-then-30-second cooldown.
create table if not exists public.challenge_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_id text not null references public.challenges (id) on delete cascade,
  attempted_at timestamptz not null default now(),
  is_correct boolean not null default false
);

create index if not exists quiz_attempts_user_idx on public.quiz_attempts (user_id, quiz_id);
create index if not exists xp_events_user_created_idx on public.xp_events (user_id, created_at desc);
create index if not exists challenge_attempts_user_challenge_idx
  on public.challenge_attempts (user_id, challenge_id, attempted_at desc);

-- ---------------------------------------------------------------------------
-- New auth user → profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1));
  v_interests text[] := '{}';
begin
  if jsonb_typeof(new.raw_user_meta_data -> 'interests') = 'array' then
    select coalesce(array_agg(value), '{}')
      into v_interests
      from jsonb_array_elements_text(new.raw_user_meta_data -> 'interests') as value;
  end if;

  insert into public.profiles (id, email, display_name, initials, skill_level, interests)
  values (
    new.id,
    new.email,
    v_name,
    upper(left(v_name, 1) || coalesce(left(split_part(v_name, ' ', 2), 1), '')),
    coalesce(new.raw_user_meta_data ->> 'skill_level', 'beginner'),
    v_interests
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep gamification fields server-owned even though clients may update their profile.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('postgres', 'supabase_admin', 'service_role') then
    new.email := old.email;
    new.xp := old.xp;
    new.level := old.level;
    new.streak_current := old.streak_current;
    new.streak_longest := old.streak_longest;
    new.last_active_on := old.last_active_on;
    new.is_admin := old.is_admin;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ---------------------------------------------------------------------------
-- Progression helpers
-- ---------------------------------------------------------------------------
create or replace function public.module_completed(p_user uuid, p_module text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from lessons where module_id = p_module)
    and not exists (
      select 1 from lessons l
      where l.module_id = p_module
        and not exists (
          select 1 from lesson_completions c
          where c.user_id = p_user and c.lesson_id = l.id
        )
    );
$$;

create or replace function public.path_completed(p_user uuid, p_path text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from modules where path_id = p_path)
    and not exists (
      select 1 from modules m
      where m.path_id = p_path and not module_completed(p_user, m.id)
    );
$$;

create or replace function public.path_unlocked(p_user uuid, p_path text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select not exists (
    select 1 from paths p
    where p.order_index < (select order_index from paths where id = p_path)
      and not path_completed(p_user, p.id)
  );
$$;

create or replace function public.module_unlocked(p_user uuid, p_module text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select path_unlocked(p_user, m.path_id)
    and not exists (
      select 1 from modules sibling
      where sibling.path_id = m.path_id
        and sibling.order_index < m.order_index
        and not module_completed(p_user, sibling.id)
    )
  from modules m
  where m.id = p_module;
$$;

create or replace function public.lesson_unlocked(p_user uuid, p_lesson text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select module_unlocked(p_user, l.module_id)
    and not exists (
      select 1 from lessons sibling
      where sibling.module_id = l.module_id
        and sibling.order_index < l.order_index
        and not exists (
          select 1 from lesson_completions c
          where c.user_id = p_user and c.lesson_id = sibling.id
        )
    )
  from lessons l
  where l.id = p_lesson;
$$;

-- ---------------------------------------------------------------------------
-- XP, streak and badge helpers
-- ---------------------------------------------------------------------------
-- Single source of truth for level thresholds. Mirrors XP_PER_LEVEL = 500 in
-- src/lib/xp.ts; change both together.
create or replace function public.level_for_xp(p_xp integer)
returns integer
language sql immutable
as $$
  select floor(greatest(0, coalesce(p_xp, 0)) / 500.0)::integer + 1;
$$;

create or replace function public.award_xp(
  p_user uuid,
  p_amount integer,
  p_source text,
  p_source_id text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before integer;
  v_previous_level integer;
  v_after integer;
  v_applied integer;
  v_level integer;
begin
  select xp, level into v_before, v_previous_level
    from profiles
    where id = p_user
    for update;

  v_after := greatest(0, v_before + p_amount);
  v_applied := v_after - v_before;
  v_level := public.level_for_xp(v_after);

  update profiles
  set xp = v_after,
      level = v_level
  where id = p_user;

  -- Record only the applied delta. A clamped hint cost cannot create a phantom
  -- negative event or distort the weekly leaderboard.
  insert into xp_events (user_id, source, source_id, amount)
  values (p_user, p_source, p_source_id, v_applied);

  return jsonb_build_object(
    'xp_awarded', v_applied,
    'xp', v_after,
    'level', v_level,
    'previous_level', v_previous_level,
    'leveled_up', v_level > v_previous_level
  );
end;
$$;

-- A no-op award used when an action is valid but earns no XP (repeat submits).
create or replace function public.zero_award()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'xp_awarded', 0,
    'xp', coalesce(xp, 0),
    'level', coalesce(level, 1),
    'previous_level', coalesce(level, 1),
    'leveled_up', false
  )
  from public.profiles
  where id = auth.uid();
$$;

create or replace function public.touch_streak(p_user uuid, p_today date default current_date)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  v_last date;
  v_current integer;
  v_longest integer;
  v_next integer;
begin
  -- The client sends its own local calendar day; it cannot be more than one day
  -- away from the server clock or the streak math would drift arbitrarily.
  if p_today > current_date + 1 or p_today < current_date - 1 then
    raise exception 'Streak activity date cannot be more than one day from today.';
  end if;

  select last_active_on, streak_current, streak_longest
    into v_last, v_current, v_longest
    from profiles
    where id = p_user
    for update;

  if v_last is null then
    v_next := 1;
  elsif v_last = p_today then
    v_next := greatest(v_current, 1);
  elsif v_last = p_today - 1 then
    v_next := greatest(v_current, 0) + 1;
  else
    v_next := 1;
  end if;

  insert into activity_days (user_id, active_on)
  values (p_user, p_today)
  on conflict (user_id, active_on) do nothing;

  update profiles
  set streak_current = v_next,
      streak_longest = greatest(streak_longest, v_next),
      last_active_on = p_today
  where id = p_user;

  return v_next;
end;
$$;

create or replace function public.grant_badge(p_user uuid, p_badge text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into user_badges (user_id, badge_id)
  values (p_user, p_badge)
  on conflict (user_id, badge_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: complete a lesson
-- ---------------------------------------------------------------------------
create or replace function public.complete_lesson(
  p_lesson_id text,
  p_today date default current_date
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_lesson lessons%rowtype;
  v_streak integer;
  v_award jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lesson from lessons where id = p_lesson_id;
  if not found then
    raise exception 'Lesson not found';
  end if;

  if not lesson_unlocked(v_user, p_lesson_id) then
    raise exception 'Lesson is locked';
  end if;

  if exists (
    select 1 from lesson_completions where user_id = v_user and lesson_id = p_lesson_id
  ) then
    return public.zero_award();
  end if;

  insert into lesson_completions (user_id, lesson_id) values (v_user, p_lesson_id);

  v_streak := touch_streak(v_user, p_today);
  v_award := award_xp(v_user, v_lesson.xp_reward, 'lesson', p_lesson_id);
  perform grant_badge(v_user, 'badge-first-lesson');
  if module_completed(v_user, v_lesson.module_id) then
    perform grant_badge(v_user, 'badge-module-master');
  end if;
  if v_streak >= 7 then
    perform grant_badge(v_user, 'badge-streak-7');
  end if;

  return v_award;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: grade a quiz attempt
-- p_answers is an object map: { "<question_id>": <answer> }
-- ---------------------------------------------------------------------------
create or replace function public.submit_quiz_attempt(
  p_attempt_id uuid,
  p_answers jsonb,
  p_today date default current_date
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_attempt quiz_attempts%rowtype;
  v_quiz quizzes%rowtype;
  v_question quiz_questions%rowtype;
  v_answer text;
  v_norm text;
  v_expected text;
  v_correct boolean;
  v_score integer := 0;
  v_max integer := 0;
  v_pct integer;
  v_passed boolean;
  v_correct_count integer := 0;
  v_previous_pass boolean;
  v_streak integer;
  v_award jsonb;
  v_questions jsonb := '[]'::jsonb;
  v_explanations jsonb := '{}'::jsonb;
  v_correct_by_question jsonb := '{}'::jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_attempt
    from quiz_attempts
    where id = p_attempt_id and user_id = v_user
    for update;

  if not found then
    raise exception 'Quiz attempt not found';
  end if;
  if v_attempt.completed_at is not null then
    raise exception 'This quiz attempt was already submitted';
  end if;

  select * into v_quiz from quizzes where id = v_attempt.quiz_id;

  for v_question in
    select * from quiz_questions where quiz_id = v_attempt.quiz_id order by id
  loop
    v_answer := p_answers ->> v_question.id;
    v_norm := lower(btrim(regexp_replace(coalesce(v_answer, ''), '\s+', ' ', 'g')));

    if jsonb_typeof(v_question.correct_answer) = 'boolean' then
      v_correct := v_norm = lower(v_question.correct_answer::text);
    elsif v_question.accepted_answers is not null
      and jsonb_typeof(v_question.accepted_answers) = 'array'
      and jsonb_array_length(v_question.accepted_answers) > 0 then
      v_correct := v_norm <> '' and exists (
        select 1
        from jsonb_array_elements_text(v_question.accepted_answers) as accepted
        where lower(btrim(regexp_replace(accepted, '\s+', ' ', 'g'))) = v_norm
      );
    else
      v_expected := lower(btrim(regexp_replace(v_question.correct_answer #>> '{}', '\s+', ' ', 'g')));
      v_correct := v_norm <> '' and v_norm = v_expected;
    end if;

    v_max := v_max + v_question.points;
    if v_correct then
      v_score := v_score + v_question.points;
      v_correct_count := v_correct_count + 1;
    end if;

    v_questions := v_questions || jsonb_build_array(
      jsonb_build_object(
        'id', v_question.id,
        'quiz_id', v_question.quiz_id,
        'type', v_question.type,
        'prompt', v_question.prompt,
        'code_snippet', v_question.code_snippet,
        'options', v_question.options,
        'points', v_question.points
      )
    );
    v_explanations := v_explanations || jsonb_build_object(v_question.id, v_question.explanation);
    v_correct_by_question := v_correct_by_question || jsonb_build_object(v_question.id, v_correct);
  end loop;

  v_pct := case when v_max = 0 then 0 else round(v_score::numeric * 100 / v_max)::integer end;
  v_passed := v_max > 0 and v_pct >= v_quiz.pass_score;

  -- Timed quizzes auto-submit on expiry; an attempt submitted after the limit
  -- can no longer pass, so it cannot award XP or badges.
  if v_quiz.time_limit_seconds is not null and (extract(epoch from (now() - v_attempt.started_at)) * 1000) > (v_quiz.time_limit_seconds * 1000) then
    v_passed := false;
  end if;

  select exists (
    select 1 from quiz_attempts
    where user_id = v_user and quiz_id = v_quiz.id and passed and id <> p_attempt_id
  ) into v_previous_pass;

  update quiz_attempts
  set completed_at = now(),
      score = v_score,
      max_score = v_max,
      passed = v_passed,
      answers = p_answers
  where id = p_attempt_id
  returning * into v_attempt;

  v_streak := touch_streak(v_user, p_today);
  v_award := jsonb_build_object(
    'xp_awarded', 0,
    'xp', (select xp from profiles where id = v_user),
    'level', (select level from profiles where id = v_user),
    'previous_level', (select level from profiles where id = v_user),
    'leveled_up', false
  );

  if v_passed and not v_previous_pass then
    v_award := award_xp(v_user, v_quiz.xp_reward, 'quiz', v_quiz.id);
    if v_quiz.id = 'quiz-phishing' then
      perform grant_badge(v_user, 'badge-phish-spotter');
    end if;
  end if;
  if v_passed and v_pct = 100 then
    perform grant_badge(v_user, 'badge-quiz-ace');
  end if;
  if v_streak >= 7 then
    perform grant_badge(v_user, 'badge-streak-7');
  end if;

  return v_award || jsonb_build_object(
    'attempt', to_jsonb(v_attempt),
    'questions', v_questions,
    'explanations', v_explanations,
    'correct_count', v_correct_count,
    'correct_by_question', v_correct_by_question
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: grade one answer for instant feedback (never completes the attempt
-- and never returns the correct answer, only correctness + explanation)
-- ---------------------------------------------------------------------------
create or replace function public.check_quiz_answer(
  p_attempt_id uuid,
  p_question_id text,
  p_answer jsonb
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_attempt quiz_attempts%rowtype;
  v_question quiz_questions%rowtype;
  v_answer text;
  v_norm text;
  v_expected text;
  v_correct boolean;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_attempt
    from quiz_attempts
    where id = p_attempt_id and user_id = v_user;

  if not found then
    raise exception 'Quiz attempt not found';
  end if;
  if v_attempt.completed_at is not null then
    raise exception 'This quiz attempt was already submitted';
  end if;

  select * into v_question
    from quiz_questions
    where id = p_question_id and quiz_id = v_attempt.quiz_id;

  if not found then
    raise exception 'Question not found';
  end if;

  v_answer := p_answer #>> '{}';
  v_norm := lower(btrim(regexp_replace(coalesce(v_answer, ''), '\s+', ' ', 'g')));

  if jsonb_typeof(v_question.correct_answer) = 'boolean' then
    v_correct := v_norm = lower(v_question.correct_answer::text);
  elsif v_question.accepted_answers is not null
    and jsonb_typeof(v_question.accepted_answers) = 'array'
    and jsonb_array_length(v_question.accepted_answers) > 0 then
    v_correct := v_norm <> '' and exists (
      select 1
      from jsonb_array_elements_text(v_question.accepted_answers) as accepted
      where lower(btrim(regexp_replace(accepted, '\s+', ' ', 'g'))) = v_norm
    );
  else
    v_expected := lower(btrim(regexp_replace(v_question.correct_answer #>> '{}', '\s+', ' ', 'g')));
    v_correct := v_norm <> '' and v_norm = v_expected;
  end if;

  return jsonb_build_object(
    'correct', v_correct,
    'explanation', coalesce(v_question.explanation, '')
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: check an exercise by pattern (never executes submitted code)
-- ---------------------------------------------------------------------------
create or replace function public.submit_exercise(
  p_exercise_id text,
  p_code text,
  p_today date default current_date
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
      'message', 'Your solution looks too short. Keep the starter function and fill in the logic.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'forbidden', '[]'::jsonb)) as pattern
    where strpos(p_code, pattern) > 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'That approach is not allowed here. Re-read the prompt and keep the solution simple.'
    );
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(coalesce(v_exercise.validator -> 'required', '[]'::jsonb)) as pattern
    where strpos(p_code, pattern) = 0
  ) then
    return public.zero_award() || jsonb_build_object(
      'passed', false,
      'message', 'Your solution is missing a key part. Check the function name and the condition.'
    );
  end if;

  select exists (
    select 1 from exercise_submissions
    where user_id = v_user and exercise_id = p_exercise_id and passed
  ) into v_already;

  insert into exercise_submissions (user_id, exercise_id, passed, code)
  values (v_user, p_exercise_id, true, p_code)
  on conflict (user_id, exercise_id) do update
    set passed = true, code = excluded.code, submitted_at = now();

  if v_already then
    v_award := public.zero_award();
  else
    v_streak := touch_streak(v_user, p_today);
    v_award := award_xp(v_user, v_exercise.xp_reward, 'exercise', p_exercise_id);
    if v_streak >= 7 then
      perform grant_badge(v_user, 'badge-streak-7');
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
-- RPC: challenge flags and hints
-- ---------------------------------------------------------------------------
create or replace function public.submit_challenge_flag(
  p_challenge_id text,
  p_flag text,
  p_today date default current_date
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_challenge challenges%rowtype;
  v_norm text;
  v_match boolean;
  v_streak integer;
  v_wrong_count integer;
  v_last_wrong timestamptz;
  v_retry integer;
  v_award jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_challenge from challenges where id = p_challenge_id;
  if not found then
    raise exception 'Challenge not found';
  end if;

  if exists (
    select 1 from challenge_solves where user_id = v_user and challenge_id = p_challenge_id
  ) then
    return public.zero_award() || jsonb_build_object(
      'correct', true,
      'message', 'Already solved — nice work.',
      'explanation', v_challenge.explanation
    );
  end if;

  -- After five wrong guesses the challenge cools down for 30 seconds. Every
  -- further wrong guess restarts the window; a correct guess ends it for good.
  select count(*), max(attempted_at)
    into v_wrong_count, v_last_wrong
    from challenge_attempts
   where user_id = v_user
     and challenge_id = p_challenge_id
     and not is_correct;

  if v_wrong_count >= 5 and v_last_wrong is not null
    and now() - v_last_wrong < interval '30 seconds' then
    v_retry := ceil(
      extract(epoch from (interval '30 seconds' - (now() - v_last_wrong)))
    )::integer;
    return public.zero_award() || jsonb_build_object(
      'correct', false,
      'message', 'Too many wrong guesses. Try again in ' || v_retry || 's.',
      'throttled', true,
      'retry_after_seconds', v_retry
    );
  end if;

  v_norm := lower(btrim(regexp_replace(coalesce(p_flag, ''), '\s+', ' ', 'g')));
  v_match := v_norm <> '' and (
    v_norm = lower(btrim(regexp_replace(v_challenge.flag, '\s+', ' ', 'g')))
    or exists (
      select 1 from unnest(v_challenge.accepted_flags) as accepted
      where lower(btrim(regexp_replace(accepted, '\s+', ' ', 'g'))) = v_norm
    )
  );

  if not v_match then
    insert into challenge_attempts (user_id, challenge_id, is_correct)
    values (v_user, p_challenge_id, false);
    return public.zero_award() || jsonb_build_object(
      'correct', false,
      'message', 'Not quite. Re-read the evidence and try again.'
    );
  end if;

  insert into challenge_solves (user_id, challenge_id, points_awarded)
  values (v_user, p_challenge_id, v_challenge.points);

  insert into challenge_attempts (user_id, challenge_id, is_correct)
  values (v_user, p_challenge_id, true);

  v_streak := touch_streak(v_user, p_today);
  v_award := award_xp(v_user, v_challenge.points, 'challenge', p_challenge_id);
  if v_streak >= 7 then
    perform grant_badge(v_user, 'badge-streak-7');
  end if;
  perform grant_badge(v_user, 'badge-first-catch');

  return v_award || jsonb_build_object(
    'correct', true,
    'message', 'Flag accepted. +' || (v_award ->> 'xp_awarded') || ' XP',
    'explanation', v_challenge.explanation
  );
end;
$$;

create or replace function public.reveal_challenge_hint(p_challenge_id text, p_hint_id text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_hint challenge_hints%rowtype;
  v_spent integer := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_hint
    from challenge_hints
    where id = p_hint_id and challenge_id = p_challenge_id;

  if not found then
    raise exception 'Hint not found';
  end if;

  if not exists (
    select 1 from hint_reveals where user_id = v_user and hint_id = p_hint_id
  ) then
    -- XP never goes below zero, so a reveal that cannot be paid for is blocked
    -- with a clear error instead of silently charging a partial amount.
    if (select xp from profiles where id = v_user) < v_hint.point_cost then
      raise exception 'Not enough XP to reveal this hint. You need % XP.', v_hint.point_cost;
    end if;

    insert into hint_reveals (user_id, challenge_id, hint_id, points_spent)
    values (v_user, p_challenge_id, p_hint_id, v_hint.point_cost);

    perform award_xp(v_user, -v_hint.point_cost, 'challenge', p_challenge_id);
    v_spent := v_hint.point_cost;
  end if;

  return jsonb_build_object(
    'hint', jsonb_build_object(
      'id', v_hint.id,
      'text', v_hint.text,
      'point_cost', v_hint.point_cost
    ),
    'points_spent', v_spent
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: challenge hints (text stays hidden until the user pays to reveal it)
-- ---------------------------------------------------------------------------
create or replace function public.list_challenge_hints()
returns table (
  id text,
  challenge_id text,
  point_cost integer,
  hint_text text,
  is_revealed boolean
)
language sql stable security definer set search_path = public
as $$
  select h.id,
         h.challenge_id,
         h.point_cost,
         case when r.hint_id is not null then h.text else null end as hint_text,
         (r.hint_id is not null) as is_revealed
    from public.challenge_hints h
    left join public.hint_reveals r
      on r.hint_id = h.id and r.user_id = auth.uid()
   order by h.id;
$$;

-- ---------------------------------------------------------------------------
-- RPC: solved challenge explanation (only after the learner has solved it)
-- ---------------------------------------------------------------------------
create or replace function public.get_challenge_explanation(p_challenge_id text)
returns text
language sql stable security definer set search_path = public
as $$
  select c.explanation
    from public.challenges c
   where c.id = p_challenge_id
     and exists (
       select 1 from public.challenge_solves s
        where s.user_id = auth.uid() and s.challenge_id = c.id
     );
$$;

-- ---------------------------------------------------------------------------
-- RPC: streak summary for the device's local "today"
-- ---------------------------------------------------------------------------
create or replace function public.get_streak_summary(p_today date default current_date)
returns jsonb
language sql stable security definer set search_path = public
as $$
  with me as (
    select streak_current, streak_longest, last_active_on
      from public.profiles
     where id = auth.uid()
  ),
  week as (
    select generate_series(
             date_trunc('week', p_today)::date,
             date_trunc('week', p_today)::date + 6,
             interval '1 day'
           )::date as day
  ),
  days as (
    select w.day,
           (array['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])[extract(dow from w.day)::int + 1] as label,
           exists (
             select 1 from public.activity_days a
              where a.user_id = auth.uid() and a.active_on = w.day
           ) as completed,
           w.day = p_today as is_today
      from week w
  )
  select jsonb_build_object(
    'streakCurrent', me.streak_current,
    'streakLongest', me.streak_longest,
    'lastActiveOn', me.last_active_on,
    'today', p_today,
    'weekStart', date_trunc('week', p_today)::date,
    'weekEnd', (date_trunc('week', p_today)::date + 6),
    'weekCompleted', (select count(*) from days where completed),
    'weekDays', (
      select jsonb_agg(
               jsonb_build_object(
                 'date', d.day,
                 'label', d.label,
                 'completed', d.completed,
                 'isToday', d.is_today
               ) order by d.day
             )
        from days d
    ),
    'milestones', jsonb_build_array(
      jsonb_build_object('days', 3, 'earned', me.streak_current >= 3),
      jsonb_build_object('days', 7, 'earned', me.streak_current >= 7),
      jsonb_build_object('days', 14, 'earned', me.streak_current >= 14),
      jsonb_build_object('days', 30, 'earned', me.streak_current >= 30)
    ),
    'nextMilestone', case
      when me.streak_current < 3 then 3
      when me.streak_current < 7 then 7
      when me.streak_current < 14 then 14
      else 30
    end
  )
  from me;
$$;

-- ---------------------------------------------------------------------------
-- RPC: request account deletion (queued for support; no automatic erasure)
-- ---------------------------------------------------------------------------
create or replace function public.request_account_deletion()
returns timestamptz
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_at timestamptz;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
     set deletion_requested_at = coalesce(deletion_requested_at, now())
   where id = v_user
   returning deletion_requested_at into v_at;

  return v_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: leaderboard (only display name, initials and XP are exposed)
-- ---------------------------------------------------------------------------
create or replace function public.get_leaderboard(p_scope text default 'all_time')
returns table (
  rank integer,
  display_name text,
  initials text,
  xp integer,
  is_current_user boolean
)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if p_scope = 'weekly' then
    return query
      with scores as (
        select p.id,
               p.display_name,
               p.initials,
               greatest(coalesce(sum(e.amount), 0), 0)::integer as total
        from profiles p
        left join xp_events e
          on e.user_id = p.id
         and e.created_at >= now() - interval '7 days'
         and e.created_at <= now()
        group by p.id, p.display_name, p.initials
      ),
      ranked as (
        select row_number() over (order by total desc, display_name asc)::integer as position,
               id, display_name, initials, total
        from scores
      )
      select r.position,
             r.display_name,
             r.initials,
             r.total,
             r.id = auth.uid()
      from ranked r
      order by r.position;
  else
    return query
      with ranked as (
        select row_number() over (order by p.xp desc, p.display_name asc)::integer as position,
               p.id, p.display_name, p.initials, p.xp
        from profiles p
      )
      select r.position,
             r.display_name,
             r.initials,
             r.xp,
             r.id = auth.uid()
      from ranked r
      order by r.position;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.paths enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_hints enable row level security;
alter table public.exercises enable row level security;
alter table public.badges enable row level security;
alter table public.lesson_completions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.challenge_solves enable row level security;
alter table public.hint_reveals enable row level security;
alter table public.exercise_submissions enable row level security;
alter table public.user_badges enable row level security;
alter table public.xp_events enable row level security;
alter table public.activity_days enable row level security;
alter table public.challenge_attempts enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "content paths read" on public.paths;
create policy "content paths read" on public.paths for select to authenticated using (true);
drop policy if exists "content modules read" on public.modules;
create policy "content modules read" on public.modules for select to authenticated using (true);
drop policy if exists "content lessons read" on public.lessons;
create policy "content lessons read" on public.lessons for select to authenticated using (true);
drop policy if exists "content quizzes read" on public.quizzes;
create policy "content quizzes read" on public.quizzes for select to authenticated using (true);
drop policy if exists "content questions read" on public.quiz_questions;
create policy "content questions read" on public.quiz_questions for select to authenticated using (true);
drop policy if exists "content challenges read" on public.challenges;
create policy "content challenges read" on public.challenges for select to authenticated using (true);
drop policy if exists "content hints read" on public.challenge_hints;
create policy "content hints read" on public.challenge_hints for select to authenticated using (true);
drop policy if exists "content exercises read" on public.exercises;
create policy "content exercises read" on public.exercises for select to authenticated using (true);
drop policy if exists "content badges read" on public.badges;
create policy "content badges read" on public.badges for select to authenticated using (true);

drop policy if exists "completions read own" on public.lesson_completions;
create policy "completions read own" on public.lesson_completions
  for select using (auth.uid() = user_id);

drop policy if exists "attempts read own" on public.quiz_attempts;
create policy "attempts read own" on public.quiz_attempts
  for select using (auth.uid() = user_id);
drop policy if exists "attempts insert own" on public.quiz_attempts;
create policy "attempts insert own" on public.quiz_attempts
  for insert with check (auth.uid() = user_id);

drop policy if exists "solves read own" on public.challenge_solves;
create policy "solves read own" on public.challenge_solves
  for select using (auth.uid() = user_id);

drop policy if exists "reveals read own" on public.hint_reveals;
create policy "reveals read own" on public.hint_reveals
  for select using (auth.uid() = user_id);

drop policy if exists "submissions read own" on public.exercise_submissions;
create policy "submissions read own" on public.exercise_submissions
  for select using (auth.uid() = user_id);

drop policy if exists "badges read own" on public.user_badges;
create policy "badges read own" on public.user_badges
  for select using (auth.uid() = user_id);

drop policy if exists "xp read own" on public.xp_events;
create policy "xp read own" on public.xp_events
  for select using (auth.uid() = user_id);

-- Streak days and flag attempts are written only by security-definer RPCs.
drop policy if exists "activity days read own" on public.activity_days;
create policy "activity days read own" on public.activity_days
  for select using (auth.uid() = user_id);

drop policy if exists "flag attempts read own" on public.challenge_attempts;
create policy "flag attempts read own" on public.challenge_attempts
  for select using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Grants (RLS still applies)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
-- Answers stay server-side: clients read challenge columns but never the flag,
-- accepted answers or explanation, and hint text only arrives through the RPC
-- after the user has paid for the reveal.
revoke select on public.challenges, public.challenge_hints from authenticated;
grant select on public.paths, public.modules, public.lessons, public.quizzes,
  public.quiz_questions, public.exercises, public.badges to authenticated;
grant select (id, slug, title, category, difficulty, points, prompt, payload, estimated_minutes)
  on public.challenges to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.quiz_attempts to authenticated;
grant select on public.lesson_completions, public.challenge_solves,
  public.hint_reveals, public.exercise_submissions, public.user_badges,
  public.xp_events, public.activity_days, public.challenge_attempts to authenticated;
grant execute on all functions in schema public to authenticated;

-- Internal helpers are only callable from security-definer RPCs. Without this
-- a client could award itself XP, grant itself badges or move another user's
-- streak by calling the helpers directly.
revoke execute on function public.award_xp(uuid, integer, text, text)
  from public, authenticated, anon;
revoke execute on function public.zero_award() from public, authenticated, anon;
revoke execute on function public.touch_streak(uuid, date) from public, authenticated, anon;
revoke execute on function public.grant_badge(uuid, text) from public, authenticated, anon;

-- ===========================================================================
-- M9 — Admin suite: server-side admin enforcement, audit log, content writes
-- ===========================================================================
-- Admin access is enforced on the server: every admin RPC below is security
-- definer, resolves auth.uid() itself and raises `insufficient_privilege`
-- unless the caller has is_admin = true (checked via the protected
-- profiles.is_admin column). Hiding admin screens in the client is only a
-- convenience; these RPCs are the real boundary.

-- Content publish state (drafts are is_published = false).
alter table public.paths add column if not exists is_published boolean not null default true;
alter table public.modules add column if not exists is_published boolean not null default true;
alter table public.lessons add column if not exists is_published boolean not null default true;
alter table public.quizzes add column if not exists is_published boolean not null default true;
alter table public.challenges add column if not exists is_published boolean not null default true;
alter table public.exercises add column if not exists is_published boolean not null default true;
alter table public.badges add column if not exists is_published boolean not null default true;

-- Admin handling marker for queued deletion requests.
alter table public.profiles add column if not exists deletion_request_handled_at timestamptz;

-- order_index is unique within a parent (module scope for lessons).
create unique index if not exists lessons_module_order_uidx on public.lessons (module_id, order_index);

-- Admin audit log: append-only record of admin content and deletion actions.
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  entity text not null,
  entity_id text not null,
  "timestamp" timestamptz not null default now(),
  "before" jsonb,
  "after" jsonb
);

create index if not exists admin_audit_log_entity_idx
  on public.admin_audit_log (entity, entity_id, "timestamp" desc);
create index if not exists admin_audit_log_timestamp_idx
  on public.admin_audit_log ("timestamp" desc);

alter table public.admin_audit_log enable row level security;
-- The audit log is read only through the admin_get_audit_log RPC; no client
-- table access is granted (admins read via the security-definer RPC below).
revoke all on public.admin_audit_log from anon, authenticated;

-- Internal audit writer: only security-definer admin RPCs may call it.
create or replace function public.admin_audit(
  p_admin uuid,
  p_action text,
  p_entity text,
  p_entity_id text,
  p_before jsonb,
  p_after jsonb
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.admin_audit_log (admin_id, action, entity, entity_id, "before", "after")
  values (p_admin, p_action, p_entity, p_entity_id, p_before, p_after);
end;
$$;

revoke execute on function public.admin_audit(uuid, text, text, text, jsonb, jsonb)
  from public, authenticated, anon;

-- Server-side admin predicate: true only when auth.uid() is an admin.
-- Backed by the protected public.profiles.is_admin column.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin);
$$;

grant execute on function public.is_admin() to authenticated;

-- Admin dashboard stats: real counts from the database plus derived metrics.
create or replace function public.admin_dashboard_stats()
returns table (
  total_users integer,
  total_lessons integer,
  total_quizzes integer,
  total_challenges integer,
  active_learners integer,
  completion_rate_pct integer,
  pending_reviews integer
)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  return query
    select
      (select count(*)::integer from public.profiles),
      (select count(*)::integer from public.lessons),
      (select count(*)::integer from public.quizzes),
      (select count(*)::integer from public.challenges),
      (select count(distinct user_id)::integer from public.xp_events
         where created_at >= now() - interval '7 days'),
      (
        select coalesce(
          (100.0 * count(distinct user_id) / greatest((select count(*)::integer from public.profiles), 1))::integer,
          0
        )
        from public.lesson_completions
      ),
      (
        (select count(*)::integer from public.paths where is_published = false)
        + (select count(*)::integer from public.modules where is_published = false)
        + (select count(*)::integer from public.lessons where is_published = false)
        + (select count(*)::integer from public.quizzes where is_published = false)
        + (select count(*)::integer from public.challenges where is_published = false)
        + (select count(*)::integer from public.exercises where is_published = false)
        + (select count(*)::integer from public.badges where is_published = false)
        + (select count(*)::integer from public.profiles
             where deletion_requested_at is not null
               and deletion_request_handled_at is null)
      )::integer
    ;
end;
$$;

grant execute on function public.admin_dashboard_stats() to authenticated;

-- Admin audit log read: newest-first entries, limited.
create or replace function public.admin_get_audit_log(p_limit integer default 20)
returns table (
  id uuid,
  admin_id uuid,
  action text,
  entity text,
  entity_id text,
  "timestamp" timestamptz,
  "before" jsonb,
  "after" jsonb
)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  return query
    select a.id, a.admin_id, a.action, a.entity, a.entity_id, a."timestamp", a."before", a."after"
      from public.admin_audit_log a
     order by a."timestamp" desc
     limit greatest(p_limit, 1);
end;
$$;

grant execute on function public.admin_get_audit_log(integer) to authenticated;

-- Admin content write: create or update a lesson (with its publish state).
-- Every admin write appends an admin_audit_log row within the same transaction.
create or replace function public.admin_save_lesson(
  p_id text,
  p_module_id text,
  p_slug text,
  p_title text,
  p_summary text,
  p_content jsonb,
  p_order_index integer,
  p_estimated_minutes integer,
  p_xp_reward integer,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_lesson public.lessons%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_module_id is null or not exists (select 1 from public.modules m where m.id = p_module_id) then
    raise exception 'Lesson module not found';
  end if;
  if p_order_index is null or p_order_index < 1 then
    raise exception 'Lesson order_index must be a positive integer';
  end if;
  if p_estimated_minutes is null or p_estimated_minutes < 1 then
    raise exception 'Estimated minutes must be at least 1';
  end if;
  if p_xp_reward is null or p_xp_reward < 0 then
    raise exception 'XP reward cannot be negative';
  end if;

  select exists (select 1 from public.lessons l where l.id = p_id) into v_existed;
  v_before := null;
  if v_existed then
    select to_jsonb(l) into v_before from public.lessons l where l.id = p_id;
  end if;

  if v_existed then
    update public.lessons
       set module_id = p_module_id,
           slug = p_slug,
           title = p_title,
           summary = p_summary,
           content = coalesce(p_content, '[]'::jsonb),
           order_index = p_order_index,
           estimated_minutes = p_estimated_minutes,
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.lessons
      (id, module_id, slug, title, summary, content, order_index, estimated_minutes, xp_reward, is_published)
    values
      (p_id, p_module_id, p_slug, p_title, p_summary, coalesce(p_content, '[]'::jsonb), p_order_index, p_estimated_minutes, p_xp_reward, p_published);
  end if;

  select * into v_lesson from public.lessons where id = p_id;
  v_after := to_jsonb(v_lesson);
  v_action := case when v_existed then 'content_updated' else 'content_created' end;

  perform public.admin_audit(auth.uid(), v_action, 'lesson', p_id, v_before, v_after);

  return v_after;
end;
$$;

grant execute on function public.admin_save_lesson(
  text, text, text, text, text, jsonb, integer, integer, integer, boolean
) to authenticated;

-- Admin handles a queued account-deletion request (mark handled; no erasure).
create or replace function public.admin_handle_deletion_request(p_user uuid)
returns timestamptz
language plpgsql security definer set search_path = public
as $$
declare
  v_handled_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  update public.profiles
     set deletion_request_handled_at = now()
   where id = p_user
     and deletion_requested_at is not null;

  perform public.admin_audit(
    auth.uid(),
    'deletion_request_handled',
    'profile',
    p_user::text,
    null,
    jsonb_build_object('handled_at', now())
  );

  return now();
end;
$$;

grant execute on function public.admin_handle_deletion_request(uuid) to authenticated;

-- Admin content list: rows for one content entity with an optional status
-- filter ('all' | 'published' | 'draft'). Read-only for admins.
create or replace function public.admin_list_content(
  p_entity text,
  p_status text default 'all'
)
returns table (
  entity text,
  content_id text,
  title text,
  status text,
  jsonb_data jsonb
)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_table text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_entity = 'module' then
    v_table := 'modules';
  elsif p_entity = 'lesson' then
    v_table := 'lessons';
  elsif p_entity = 'quiz' then
    v_table := 'quizzes';
  elsif p_entity = 'challenge' then
    v_table := 'challenges';
  elsif p_entity = 'exercise' then
    v_table := 'exercises';
  elsif p_entity = 'badge' then
    v_table := 'badges';
  else
    raise exception 'Unknown content entity: %', p_entity;
  end if;

  return query
    execute format(
      'select $1::text as entity, to_jsonb(t) ->> ''id'' as content_id, t.title, (case when $2 = ''all'' then (case when t.is_published then ''published'' else ''draft'' end) else $2 end) as status, to_jsonb(t) as jsonb_data from public.%I t where ($2 = ''all'' or (case when $2 = ''published'' then t.is_published else not t.is_published end)) order by t.title',
      v_table
    )
    using p_entity, p_status;
end;
$$;

grant execute on function public.admin_list_content(text, text) to authenticated;
