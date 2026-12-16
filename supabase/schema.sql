-- CodeBro · Supabase schema
-- Run this once in the Supabase SQL editor (or `supabase db reset`) before seed.sql.
-- All progress tables are protected by row level security; the RPCs below are the
-- only write paths for XP, streaks, quiz grading, flags and hints.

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
  flag_hash text not null default '',
  accepted_flag_hashes text[] not null default '{}',
  explanation text not null default '',
  estimated_minutes integer not null default 3
);

-- M9: challenge flags are stored as SHA-256 hashes of the normalised answer
-- (lowercase, trimmed, whitespace collapsed — the same normalisation the
-- answer check uses). Existing databases are migrated in place.
alter table public.challenges add column if not exists flag_hash text;
alter table public.challenges add column if not exists accepted_flag_hashes text[] not null default '{}';

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'challenges'
       and column_name = 'flag'
  ) then
    update public.challenges
       set flag_hash = encode(
             sha256(convert_to(lower(btrim(regexp_replace(flag, '\s+', ' ', 'g'))), 'UTF8')),
             'hex'
           ),
           accepted_flag_hashes = coalesce((
             select array_agg(distinct encode(
                      sha256(convert_to(lower(btrim(regexp_replace(f, '\s+', ' ', 'g'))), 'UTF8')),
                      'hex'
                    ))
               from unnest(accepted_flags) as f
              where btrim(f) <> ''
           ), '{}');

    alter table public.challenges drop column flag;
    alter table public.challenges drop column accepted_flags;
  end if;
end $$;

update public.challenges set flag_hash = '' where flag_hash is null;
alter table public.challenges alter column flag_hash set not null;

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

-- Safe exercise kinds and their static answer key. `solution` is only compared
-- as normalized text; it is never compiled or executed.
alter table public.exercises add column if not exists kind text not null default 'code';
alter table public.exercises add column if not exists solution text not null default '';
do $$
begin
  alter table public.exercises add constraint exercises_kind_check
    check (kind in ('code', 'fill-in-the-blank', 'fix-the-bug', 'arrange-code'));
exception when duplicate_object then null;
end $$;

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
  if v_lesson.module_id = 'mod-mobile-safety'
     and module_completed(v_user, v_lesson.module_id) then
    perform grant_badge(v_user, 'badge-device-defender');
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
    if v_quiz.id = 'quiz-social-engineering' then
      perform grant_badge(v_user, 'badge-social-spotter');
    end if;
    if v_quiz.id = 'quiz-malware-defense' then
      perform grant_badge(v_user, 'badge-clean-machine');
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
-- Replaced by the hint-aware, kind-aware version below. Keeping both overloads
-- would make a two-argument call ambiguous for queued writes.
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
  v_flag_hash text;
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
  v_flag_hash := encode(sha256(convert_to(v_norm, 'UTF8')), 'hex');
  v_match := v_norm <> '' and (
    v_flag_hash = v_challenge.flag_hash
    or v_flag_hash = any (v_challenge.accepted_flag_hashes)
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

-- Modules unlock in order inside a path, so two modules cannot share a slot.
create unique index if not exists modules_path_order_idx
  on public.modules (path_id, order_index);

-- ---------------------------------------------------------------------------
-- Grants (RLS still applies)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
-- Answers stay server-side: clients read challenge columns but never the flag,
-- accepted answers or explanation, and hint text only arrives through the RPC
-- after the user has paid for the reveal.
revoke select on public.challenges, public.challenge_hints from authenticated;
grant select on public.paths, public.modules, public.lessons, public.quizzes,
  public.exercises, public.badges to authenticated;
-- Quiz answers stay server-side: clients only read the question presentation
-- columns. Correct answers are editable through the admin-only RPC.
revoke select on public.quiz_questions from authenticated;
grant select (id, quiz_id, type, prompt, code_snippet, options, points)
  on public.quiz_questions to authenticated;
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

-- Admin learner list: display name, level, XP, streak, lesson progress, join
-- date and the deletion-request state. Deliberately no email or XP editing:
-- admins can see and handle requests, never impersonate a learner.
create or replace function public.admin_list_users(p_search text default '')
returns table (
  id uuid,
  display_name text,
  level integer,
  xp integer,
  streak_current integer,
  lessons_completed integer,
  lessons_total integer,
  joined_at timestamptz,
  deletion_requested_at timestamptz,
  deletion_request_handled_at timestamptz,
  is_admin boolean
)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  return query
    select
      p.id,
      p.display_name,
      p.level,
      p.xp,
      p.streak_current,
      (select count(*)::integer
         from public.lesson_completions lc
        where lc.user_id = p.id),
      (select count(*)::integer from public.lessons l where l.is_published),
      p.created_at,
      p.deletion_requested_at,
      p.deletion_request_handled_at,
      p.is_admin
    from public.profiles p
    where v_search is null
       or p.display_name ilike '%' || v_search || '%'
    order by
      (p.deletion_requested_at is not null
        and p.deletion_request_handled_at is null) desc,
      p.display_name asc;
end;
$$;

grant execute on function public.admin_list_users(text) to authenticated;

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
  v_json_expr text := 'to_jsonb(t)';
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
    -- Flag hashes are never returned, even to admins.
    v_json_expr := 'to_jsonb(t) - ''flag_hash'' - ''accepted_flag_hashes''';
  elsif p_entity = 'exercise' then
    v_table := 'exercises';
  elsif p_entity = 'badge' then
    v_table := 'badges';
  else
    raise exception 'Unknown content entity: %', p_entity;
  end if;

  return query
    execute format(
      'select $1::text as entity, to_jsonb(t) ->> ''id'' as content_id, t.title, (case when $2 = ''all'' then (case when t.is_published then ''published'' else ''draft'' end) else $2 end) as status, %s as jsonb_data from public.%I t where ($2 = ''all'' or (case when $2 = ''published'' then t.is_published else not t.is_published end)) order by t.title',
      v_json_expr,
      v_table
    )
    using p_entity, p_status;
end;
$$;

grant execute on function public.admin_list_content(text, text) to authenticated;

-- Normalisation + hashing shared by flag submission and admin flag edits.
-- Internal only: clients never see the hash.
create or replace function public.challenge_flag_hash(p_flag text)
returns text
language sql immutable set search_path = public
as $$
  select encode(
    sha256(convert_to(lower(btrim(regexp_replace(coalesce(p_flag, ''), '\s+', ' ', 'g'))), 'UTF8')),
    'hex'
  );
$$;

revoke execute on function public.challenge_flag_hash(text)
  from public, authenticated, anon;

-- Admin content write: create or update a module. Order slots are unique per
-- path so the unlock sequence stays unambiguous.
create or replace function public.admin_save_module(
  p_id text,
  p_path_id text,
  p_slug text,
  p_title text,
  p_description text,
  p_icon text,
  p_order_index integer,
  p_xp_reward integer,
  p_published boolean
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
    raise exception 'Module id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_path_id is null or not exists (select 1 from public.paths p where p.id = p_path_id) then
    raise exception 'Module path not found';
  end if;
  if p_order_index is null or p_order_index < 1 then
    raise exception 'Module order_index must be a positive integer';
  end if;
  if p_xp_reward is null or p_xp_reward < 0 then
    raise exception 'XP reward cannot be negative';
  end if;
  if exists (
    select 1 from public.modules m
     where m.path_id = p_path_id
       and m.order_index = p_order_index
       and m.id <> p_id
  ) then
    raise exception 'Another module already uses order % in this path', p_order_index
      using errcode = 'unique_violation';
  end if;

  select exists (select 1 from public.modules m where m.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(m) into v_before from public.modules m where m.id = p_id;
  end if;

  if v_existed then
    update public.modules
       set path_id = p_path_id,
           slug = p_slug,
           title = p_title,
           description = coalesce(p_description, ''),
           icon = coalesce(p_icon, 'book-open'),
           order_index = p_order_index,
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.modules
      (id, path_id, slug, title, description, icon, order_index, xp_reward, is_published)
    values
      (p_id, p_path_id, p_slug, p_title, coalesce(p_description, ''),
       coalesce(p_icon, 'book-open'), p_order_index, p_xp_reward, p_published);
  end if;

  select to_jsonb(m) into v_after from public.modules m where m.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'module', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_module(
  text, text, text, text, text, text, integer, integer, boolean
) to authenticated;

-- Admin content write: create or update a quiz. A quiz can only be published
-- once it has at least one question.
create or replace function public.admin_save_quiz(
  p_id text,
  p_module_id text,
  p_path_id text,
  p_slug text,
  p_title text,
  p_description text,
  p_kind text,
  p_time_limit_seconds integer,
  p_pass_score integer,
  p_xp_reward integer,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
  v_module_id text := p_module_id;
  v_path_id text := p_path_id;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Quiz id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_kind is null or p_kind not in ('module', 'path') then
    raise exception 'Quiz kind must be module or path';
  end if;

  if p_kind = 'module' then
    if p_module_id is null or not exists (select 1 from public.modules m where m.id = p_module_id) then
      raise exception 'Quiz module not found';
    end if;
    v_path_id := null;
  else
    if p_path_id is null or not exists (select 1 from public.paths p where p.id = p_path_id) then
      raise exception 'Quiz path not found';
    end if;
    v_module_id := null;
  end if;

  if p_time_limit_seconds is not null and p_time_limit_seconds < 1 then
    raise exception 'Time limit must be a positive number of seconds';
  end if;
  if p_pass_score is null or p_pass_score < 0 or p_pass_score > 100 then
    raise exception 'Pass score must be between 0 and 100';
  end if;
  if p_xp_reward is null or p_xp_reward < 0 then
    raise exception 'XP reward cannot be negative';
  end if;

  select exists (select 1 from public.quizzes q where q.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(q) into v_before from public.quizzes q where q.id = p_id;
  end if;

  if p_published and not exists (
    select 1 from public.quiz_questions qq where qq.quiz_id = p_id
  ) then
    raise exception 'A quiz needs at least one question before publishing';
  end if;

  if v_existed then
    update public.quizzes
       set module_id = v_module_id,
           path_id = v_path_id,
           slug = p_slug,
           title = p_title,
           description = coalesce(p_description, ''),
           kind = p_kind,
           time_limit_seconds = p_time_limit_seconds,
           pass_score = p_pass_score,
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.quizzes
      (id, module_id, path_id, slug, title, description, kind,
       time_limit_seconds, pass_score, xp_reward, is_published)
    values
      (p_id, v_module_id, v_path_id, p_slug, p_title, coalesce(p_description, ''),
       p_kind, p_time_limit_seconds, p_pass_score, p_xp_reward, p_published);
  end if;

  select to_jsonb(q) into v_after from public.quizzes q where q.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'quiz', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_quiz(
  text, text, text, text, text, text, text, integer, integer, integer, boolean
) to authenticated;

-- Admin read: full question rows, including answers, for the question editor.
create or replace function public.admin_get_quiz_questions(p_quiz_id text)
returns table (
  id text,
  quiz_id text,
  type text,
  prompt text,
  code_snippet text,
  options jsonb,
  points integer,
  correct_answer jsonb,
  accepted_answers jsonb,
  explanation text
)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  return query
    select q.id, q.quiz_id, q.type, q.prompt, q.code_snippet, q.options,
           q.points, q.correct_answer, q.accepted_answers, q.explanation
      from public.quiz_questions q
     where q.quiz_id = p_quiz_id
     order by q.id;
end;
$$;

grant execute on function public.admin_get_quiz_questions(text) to authenticated;

-- Admin content write: create or update a quiz question with answer validation.
-- Answers are not copied into the audit log.
create or replace function public.admin_save_quiz_question(
  p_id text,
  p_quiz_id text,
  p_type text,
  p_prompt text,
  p_code_snippet text,
  p_options jsonb,
  p_points integer,
  p_correct_answer jsonb,
  p_accepted_answers jsonb,
  p_explanation text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_safe jsonb;
  v_existed boolean;
  v_action text;
  v_answer text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Question id is required';
  end if;
  if p_quiz_id is null or not exists (select 1 from public.quizzes q where q.id = p_quiz_id) then
    raise exception 'Question quiz not found';
  end if;
  if p_type is null or p_type not in ('multiple_choice', 'true_false', 'fill_blank', 'code_output') then
    raise exception 'Unknown question type: %', p_type;
  end if;
  if p_prompt is null or btrim(p_prompt) = '' then
    raise exception 'Question prompt is required';
  end if;
  if p_points is null or p_points < 1 then
    raise exception 'Question points must be at least 1';
  end if;

  if p_type = 'multiple_choice' then
    if p_options is null or jsonb_typeof(p_options) <> 'array'
       or jsonb_array_length(p_options) < 2 then
      raise exception 'Multiple choice questions need at least two options';
    end if;
    if p_correct_answer is null or jsonb_typeof(p_correct_answer) <> 'string' then
      raise exception 'Choose one of the options as the correct answer';
    end if;
    v_answer := p_correct_answer #>> '{}';
    if not exists (
      select 1 from jsonb_array_elements_text(p_options) as option
       where option = v_answer
    ) then
      raise exception 'The correct answer must match one of the options';
    end if;
  elsif p_type = 'true_false' then
    if p_correct_answer is null or jsonb_typeof(p_correct_answer) <> 'boolean' then
      raise exception 'True/false questions need a boolean correct answer';
    end if;
  else
    v_answer := coalesce(p_correct_answer #>> '{}', '');
    if btrim(v_answer) = ''
       and (
         p_accepted_answers is null
         or jsonb_typeof(p_accepted_answers) <> 'array'
         or jsonb_array_length(p_accepted_answers) = 0
       ) then
      raise exception 'Add a correct answer or at least one accepted answer';
    end if;
  end if;

  select exists (select 1 from public.quiz_questions q where q.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(q) - 'correct_answer' - 'accepted_answers'
      into v_before from public.quiz_questions q where q.id = p_id;
  end if;

  if v_existed then
    update public.quiz_questions
       set quiz_id = p_quiz_id,
           type = p_type,
           prompt = p_prompt,
           code_snippet = p_code_snippet,
           options = p_options,
           points = p_points,
           correct_answer = p_correct_answer,
           accepted_answers = p_accepted_answers,
           explanation = coalesce(p_explanation, '')
     where id = p_id;
  else
    insert into public.quiz_questions
      (id, quiz_id, type, prompt, code_snippet, options, points,
       correct_answer, accepted_answers, explanation)
    values
      (p_id, p_quiz_id, p_type, p_prompt, p_code_snippet, p_options, p_points,
       p_correct_answer, p_accepted_answers, coalesce(p_explanation, ''));
  end if;

  select to_jsonb(q) into v_safe from public.quiz_questions q where q.id = p_id;
  v_after := v_safe - 'correct_answer' - 'accepted_answers';
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'question', p_id, v_before, v_after);
  return v_safe;
end;
$$;

grant execute on function public.admin_save_quiz_question(
  text, text, text, text, text, jsonb, integer, jsonb, jsonb, text
) to authenticated;

-- Admin content write: create or update an exercise.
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

-- Admin content write: create or update a challenge. Flags arrive in plain text
-- from the admin form, are hashed immediately, and are never returned or
-- audited. Leaving the flag blank on edit keeps the existing hash.
create or replace function public.admin_save_challenge(
  p_id text,
  p_slug text,
  p_title text,
  p_category text,
  p_difficulty text,
  p_points integer,
  p_prompt text,
  p_payload jsonb,
  p_flag text,
  p_accepted_flags text[],
  p_explanation text,
  p_estimated_minutes integer,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
  v_flag_hash text;
  v_hashes text[];
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Challenge id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_category is null or p_category not in ('phishing', 'passwords', 'web', 'network', 'forensics', 'social') then
    raise exception 'Unknown challenge category: %', p_category;
  end if;
  if p_difficulty is null or p_difficulty not in ('beginner', 'intermediate', 'advanced') then
    raise exception 'Unknown challenge difficulty: %', p_difficulty;
  end if;
  if p_points is null or p_points < 0 then
    raise exception 'Challenge points cannot be negative';
  end if;
  if p_prompt is null or btrim(p_prompt) = '' then
    raise exception 'Challenge prompt is required';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Challenge payload must be a JSON object';
  end if;
  if p_estimated_minutes is null or p_estimated_minutes < 1 then
    raise exception 'Estimated minutes must be at least 1';
  end if;

  select exists (select 1 from public.challenges c where c.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes'
      into v_before from public.challenges c where c.id = p_id;
    select c.flag_hash into v_flag_hash from public.challenges c where c.id = p_id;
  end if;

  if p_flag is not null and btrim(p_flag) <> '' then
    v_flag_hash := public.challenge_flag_hash(p_flag);
  elsif not v_existed then
    raise exception 'A challenge needs at least one accepted flag';
  end if;

  if p_accepted_flags is null then
    if v_existed then
      select c.accepted_flag_hashes into v_hashes from public.challenges c where c.id = p_id;
    else
      v_hashes := '{}';
    end if;
  else
    select coalesce(array_agg(distinct public.challenge_flag_hash(f)), '{}')
      into v_hashes
      from unnest(p_accepted_flags) as f
     where btrim(f) <> '';
  end if;

  if coalesce(v_flag_hash, '') = '' then
    raise exception 'A challenge needs at least one accepted flag';
  end if;

  if v_existed then
    update public.challenges
       set slug = p_slug,
           title = p_title,
           category = p_category,
           difficulty = p_difficulty,
           points = p_points,
           prompt = p_prompt,
           payload = p_payload,
           flag_hash = v_flag_hash,
           accepted_flag_hashes = coalesce(v_hashes, '{}'),
           explanation = coalesce(p_explanation, ''),
           estimated_minutes = p_estimated_minutes,
           is_published = p_published
     where id = p_id;
  else
    insert into public.challenges
      (id, slug, title, category, difficulty, points, prompt, payload,
       flag_hash, accepted_flag_hashes, explanation, estimated_minutes, is_published)
    values
      (p_id, p_slug, p_title, p_category, p_difficulty, p_points, p_prompt, p_payload,
       v_flag_hash, coalesce(v_hashes, '{}'), coalesce(p_explanation, ''),
       p_estimated_minutes, p_published);
  end if;

  select to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes'
    into v_after from public.challenges c where c.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'challenge', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_challenge(
  text, text, text, text, text, integer, text, jsonb, text, text[], text, integer, boolean
) to authenticated;

-- Admin content write: create or update a badge.
create or replace function public.admin_save_badge(
  p_id text,
  p_slug text,
  p_title text,
  p_description text,
  p_icon text,
  p_published boolean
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
    raise exception 'Badge id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;

  select exists (select 1 from public.badges b where b.id = p_id) into v_existed;
  if v_existed then
    select to_jsonb(b) into v_before from public.badges b where b.id = p_id;
  end if;

  if v_existed then
    update public.badges
       set slug = p_slug,
           title = p_title,
           description = coalesce(p_description, ''),
           icon = coalesce(p_icon, 'award'),
           is_published = p_published
     where id = p_id;
  else
    insert into public.badges (id, slug, title, description, icon, is_published)
    values (p_id, p_slug, p_title, coalesce(p_description, ''),
            coalesce(p_icon, 'award'), p_published);
  end if;

  select to_jsonb(b) into v_after from public.badges b where b.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'badge', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_badge(
  text, text, text, text, text, boolean
) to authenticated;

-- Admin publish toggle. Unpublishing is the preferred way to withdraw content
-- because learner progress references stay intact.
create or replace function public.admin_set_published(
  p_entity text,
  p_id text,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_table text;
  v_json_expr text := 'to_jsonb(t)';
  v_before jsonb;
  v_after jsonb;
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
    v_json_expr := 'to_jsonb(t) - ''flag_hash'' - ''accepted_flag_hashes''';
  elsif p_entity = 'exercise' then
    v_table := 'exercises';
  elsif p_entity = 'badge' then
    v_table := 'badges';
  else
    raise exception 'Unknown content entity: %', p_entity;
  end if;

  execute format('select %s from public.%I t where t.id = $1', v_json_expr, v_table)
    into v_before using p_id;
  if v_before is null then
    raise exception 'Content not found';
  end if;

  execute format('update public.%I set is_published = $2 where id = $1', v_table)
    using p_id, p_published;

  execute format('select %s from public.%I t where t.id = $1', v_json_expr, v_table)
    into v_after using p_id;

  perform public.admin_audit(
    auth.uid(),
    case when p_published then 'content_published' else 'content_unpublished' end,
    p_entity,
    p_id,
    v_before,
    v_after
  );
  return v_after;
end;
$$;

grant execute on function public.admin_set_published(text, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Content version: a single counter bumped by every content-table write.
-- ---------------------------------------------------------------------------
-- Students' offline caches are invalidated when this counter changes. The app
-- reads it through content_version() on launch, foreground and reconnect.
create table if not exists public.content_versions (
  id smallint primary key default 1 check (id = 1),
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.content_versions (id)
values (1)
on conflict (id) do nothing;

alter table public.content_versions enable row level security;
-- Clients read the counter only through content_version(); no table access.
revoke all on public.content_versions from anon, authenticated;

-- Trigger body: one bump per statement, regardless of rows changed.
create or replace function public.bump_content_version()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.content_versions
     set version = version + 1,
         updated_at = now()
   where id = 1;
  return null;
end;
$$;

revoke execute on function public.bump_content_version()
  from public, authenticated, anon;

-- Read RPC used by the app. Public content means anon can read it too.
create or replace function public.content_version()
returns bigint
language sql stable security definer set search_path = public
as $$
  select coalesce((select version from public.content_versions where id = 1), 0);
$$;

revoke execute on function public.content_version() from public;
grant execute on function public.content_version() to anon, authenticated;

-- Any insert, update or delete of learner-visible content bumps the counter.
drop trigger if exists content_version_paths on public.paths;
create trigger content_version_paths
  after insert or update or delete on public.paths
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_modules on public.modules;
create trigger content_version_modules
  after insert or update or delete on public.modules
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_lessons on public.lessons;
create trigger content_version_lessons
  after insert or update or delete on public.lessons
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_quizzes on public.quizzes;
create trigger content_version_quizzes
  after insert or update or delete on public.quizzes
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_quiz_questions on public.quiz_questions;
create trigger content_version_quiz_questions
  after insert or update or delete on public.quiz_questions
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_challenges on public.challenges;
create trigger content_version_challenges
  after insert or update or delete on public.challenges
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_challenge_hints on public.challenge_hints;
create trigger content_version_challenge_hints
  after insert or update or delete on public.challenge_hints
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_exercises on public.exercises;
create trigger content_version_exercises
  after insert or update or delete on public.exercises
  for each statement execute function public.bump_content_version();

drop trigger if exists content_version_badges on public.badges;
create trigger content_version_badges
  after insert or update or delete on public.badges
  for each statement execute function public.bump_content_version();

-- ===========================================================================
-- Part 1 — single progress/profile read for both clients
-- ===========================================================================
-- One RPC feeds Home, Profile, Learn, Challenges, Streak and the header, so the
-- numbers cannot drift between screens. It is security definer and resolves
-- auth.uid() itself; every progress subquery is scoped to that user. Challenge
-- answers (flag hashes and the solved-only explanation) are stripped, and hint
-- text stays hidden until the learner has paid for the reveal.
create or replace function public.get_progress()
returns jsonb
language sql stable security definer set search_path = public
as $$
  with
  me as (
    select p.* from public.profiles p where p.id = auth.uid()
  ),
  path_rows as (
    select coalesce(jsonb_agg(to_jsonb(p) order by p.order_index, p.id), '[]'::jsonb) as items
      from public.paths p where p.is_published
  ),
  module_rows as (
    select coalesce(jsonb_agg(to_jsonb(m) order by m.order_index, m.id), '[]'::jsonb) as items
      from public.modules m where m.is_published
  ),
  lesson_rows as (
    select coalesce(jsonb_agg(
             to_jsonb(l) || jsonb_build_object('is_completed', lc.lesson_id is not null)
             order by l.order_index, l.id), '[]'::jsonb) as items
      from public.lessons l
      left join public.lesson_completions lc
        on lc.lesson_id = l.id and lc.user_id = auth.uid()
     where l.is_published
  ),
  hint_rows as (
    select h.challenge_id,
           jsonb_agg(jsonb_build_object(
             'id', h.id,
             'challenge_id', h.challenge_id,
             'point_cost', h.point_cost,
             'hint_text', case when r.hint_id is not null then h.text else null end,
             'is_revealed', r.hint_id is not null
           ) order by h.id) as items
      from public.challenge_hints h
      left join public.hint_reveals r
        on r.hint_id = h.id and r.user_id = auth.uid()
     group by h.challenge_id
  ),
  challenge_rows as (
    select coalesce(jsonb_agg(
             (to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes' - 'explanation')
               || jsonb_build_object(
                    'is_solved', s.challenge_id is not null,
                    'hints', coalesce(h.items, '[]'::jsonb)
                  )
             order by c.id), '[]'::jsonb) as items
      from public.challenges c
      left join public.challenge_solves s
        on s.challenge_id = c.id and s.user_id = auth.uid()
      left join hint_rows h on h.challenge_id = c.id
     where c.is_published
  ),
  badge_rows as (
    select coalesce(jsonb_agg(
             to_jsonb(b) || jsonb_build_object('earned_at', ub.earned_at)
             order by b.id), '[]'::jsonb) as items
      from public.badges b
      left join public.user_badges ub
        on ub.badge_id = b.id and ub.user_id = auth.uid()
     where b.is_published
  ),
  day_rows as (
    select coalesce(jsonb_agg(to_char(a.active_on, 'YYYY-MM-DD') order by a.active_on), '[]'::jsonb) as items
      from public.activity_days a where a.user_id = auth.uid()
  )
  select jsonb_build_object(
    'profile', to_jsonb(me),
    'paths', path_rows.items,
    'modules', module_rows.items,
    'lessons', lesson_rows.items,
    'challenges', challenge_rows.items,
    'badges', badge_rows.items,
    'activity_days', day_rows.items
  )
    from me, path_rows, module_rows, lesson_rows, challenge_rows, badge_rows, day_rows;
$$;

grant execute on function public.get_progress() to authenticated;

-- ===========================================================================
-- Part 2 — challenge answer types (final fresh-install definition)
-- ===========================================================================
-- CodeBro · Part 2 — challenge answer types
-- Safe delta on top of M8 + m9_admin.sql + m11_progress.sql.
-- Converts the ten seed challenges in place by id. No challenge_solves,
-- xp_events, hint_reveals, admin_audit_log or content_version writes are made
-- by a repeat application; only rows whose answer definition differs are
-- touched, and the version trigger is statement-level.

-- ---------------------------------------------------------------------------
-- Public answer metadata + hidden correct option id
-- ---------------------------------------------------------------------------
alter table public.challenges add column if not exists answer_type text;
alter table public.challenges add column if not exists options jsonb;
alter table public.challenges add column if not exists correct_option_id text;

-- Statement-level content-version triggers fire even for zero-row UPDATEs, so
-- every backfill is guarded by an existence check to keep re-application a
-- true no-op.
do $$
begin
  if exists (select 1 from public.challenges where answer_type is null) then
    update public.challenges set answer_type = 'identification' where answer_type is null;
  end if;
  if exists (select 1 from public.challenges where options is null) then
    update public.challenges set options = '[]'::jsonb where options is null;
  end if;
  if exists (select 1 from public.challenges where correct_option_id is null) then
    update public.challenges set correct_option_id = '' where correct_option_id is null;
  end if;
end $$;

alter table public.challenges alter column answer_type set default 'identification';
alter table public.challenges alter column options set default '[]'::jsonb;
alter table public.challenges alter column correct_option_id set default '';
alter table public.challenges alter column answer_type set not null;
alter table public.challenges alter column options set not null;
alter table public.challenges alter column correct_option_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'challenges_answer_type_check'
       and conrelid = 'public.challenges'::regclass
  ) then
    alter table public.challenges
      add constraint challenges_answer_type_check
      check (answer_type in ('multiple_choice', 'true_false', 'identification'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- In-place conversion of the ten seeded challenges. Points are never changed.
-- ---------------------------------------------------------------------------
drop table if exists pg_temp.m12_challenge_conversion;
create temp table m12_challenge_conversion as
with converted(id, answer_type, prompt, options, correct_option_id, flag_hash, accepted_flag_hashes) as (
  values
    (
      'chal-phish-invoice', 'identification',
      'Which domain is this message really sending you to? Enter it exactly.',
      '[]'::jsonb, '',
      encode(sha256(convert_to('acme-invoices.co', 'UTF8')), 'hex'),
      array[
        encode(sha256(convert_to('acme-invoices.co', 'UTF8')), 'hex'),
        encode(sha256(convert_to('https://acme-invoices.co', 'UTF8')), 'hex')
      ]::text[]
    ),
    (
      'chal-phish-lookalike', 'multiple_choice',
      'Which hostname is the link really sending you to?',
      '[{"id":"opt-a","label":"secure-paypal.com"},{"id":"opt-b","label":"secure-paypa1.com"},{"id":"opt-c","label":"secure-paypall.com"},{"id":"opt-d","label":"paypal-secure.com"}]'::jsonb,
      'opt-b', '', '{}'::text[]
    ),
    (
      'chal-pass-reuse', 'multiple_choice',
      'What habit let one breach turn into several account takeovers?',
      '[{"id":"opt-a","label":"Using the same password on several sites"},{"id":"opt-b","label":"Choosing a password with symbols"},{"id":"opt-c","label":"Writing the password down"},{"id":"opt-d","label":"Changing the password every decade"}]'::jsonb,
      'opt-a', '', '{}'::text[]
    ),
    (
      'chal-pass-length', 'multiple_choice',
      'Which option is the strongest passphrase?',
      '[{"id":"opt-a","label":"Summer2026!"},{"id":"opt-b","label":"P@ssw0rd"},{"id":"opt-c","label":"correct-horse-battery-staple"},{"id":"opt-d","label":"maya1234"}]'::jsonb,
      'opt-c', '', '{}'::text[]
    ),
    (
      'chal-web-url', 'identification',
      'Which domain will the browser actually visit? Enter the hostname.',
      '[]'::jsonb, '',
      encode(sha256(convert_to('evil.example', 'UTF8')), 'hex'),
      '{}'::text[]
    ),
    (
      'chal-web-padlock', 'true_false',
      'A page shows a padlock. Does that prove the site is legitimate?',
      '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb,
      'tf-false', '', '{}'::text[]
    ),
    (
      'chal-net-hotspot', 'identification',
      'The airport portal asks for your email password to “activate” the Wi-Fi. What should you never enter? One word.',
      '[]'::jsonb, '',
      encode(sha256(convert_to('password', 'UTF8')), 'hex'),
      array[
        encode(sha256(convert_to('password', 'UTF8')), 'hex'),
        encode(sha256(convert_to('passphrase', 'UTF8')), 'hex'),
        encode(sha256(convert_to('credentials', 'UTF8')), 'hex')
      ]::text[]
    ),
    (
      'chal-net-dns', 'identification',
      'Which queried domain is a lookalike? Enter it exactly.',
      '[]'::jsonb, '',
      encode(sha256(convert_to('updates.micros0ft.com', 'UTF8')), 'hex'),
      '{}'::text[]
    ),
    (
      'chal-forensics-header', 'multiple_choice',
      'Which header is most trustworthy for tracing the real sender?',
      '[{"id":"opt-a","label":"Reply-To"},{"id":"opt-b","label":"From"},{"id":"opt-c","label":"Return-Path"},{"id":"opt-d","label":"Subject"}]'::jsonb,
      'opt-c', '', '{}'::text[]
    ),
    (
      'chal-social-otp', 'true_false',
      'A caller says they are from IT support and asks you to read out the code you just received. Should you read it?',
      '[{"id":"tf-true","label":"True"},{"id":"tf-false","label":"False"}]'::jsonb,
      'tf-false', '', '{}'::text[]
    )
)
select * from converted;

do $$
begin
  if exists (
    select 1
      from public.challenges c
      join m12_challenge_conversion converted on converted.id = c.id
     where c.answer_type is distinct from converted.answer_type
        or c.prompt is distinct from converted.prompt
        or c.options is distinct from converted.options
        or c.correct_option_id is distinct from converted.correct_option_id
        or c.flag_hash is distinct from converted.flag_hash
        or c.accepted_flag_hashes is distinct from converted.accepted_flag_hashes
  ) then
    update public.challenges c
       set answer_type = converted.answer_type,
           prompt = converted.prompt,
           options = converted.options,
           correct_option_id = converted.correct_option_id,
           flag_hash = converted.flag_hash,
           accepted_flag_hashes = converted.accepted_flag_hashes
      from m12_challenge_conversion converted
     where c.id = converted.id
       and (
            c.answer_type is distinct from converted.answer_type
         or c.prompt is distinct from converted.prompt
         or c.options is distinct from converted.options
         or c.correct_option_id is distinct from converted.correct_option_id
         or c.flag_hash is distinct from converted.flag_hash
         or c.accepted_flag_hashes is distinct from converted.accepted_flag_hashes
       );
  end if;
end $$;

drop table m12_challenge_conversion;

-- ---------------------------------------------------------------------------
-- Column-level security. correct_option_id is readable only by admins through
-- their own security-definer RPC; a non-admin cannot select it from the table.
-- ---------------------------------------------------------------------------
revoke select on public.challenges from authenticated;
grant select (
  id, slug, title, category, difficulty, answer_type, points, prompt, payload,
  options, estimated_minutes
) on public.challenges to authenticated;
revoke select (correct_option_id) on public.challenges from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Grading: identification hashes text; choice types accept only option ids.
-- The RPC name is unchanged so older clients keep working.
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
  v_answer_norm text;
  v_flag_hash text;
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
  -- further wrong guess restarts the window; a correct answer ends it for good.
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

  v_answer_norm := lower(btrim(regexp_replace(coalesce(p_flag, ''), '\s+', ' ', 'g')));
  v_flag_hash := encode(sha256(convert_to(v_answer_norm, 'UTF8')), 'hex');

  if v_challenge.answer_type = 'identification' then
    v_match := v_answer_norm <> '' and (
      v_flag_hash = v_challenge.flag_hash
      or v_flag_hash = any (v_challenge.accepted_flag_hashes)
    );
  else
    -- Option ids are opaque. Labels (including old flag text) never grade.
    v_match := btrim(coalesce(p_flag, '')) <> ''
      and btrim(coalesce(p_flag, '')) = btrim(coalesce(v_challenge.correct_option_id, ''));
  end if;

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
    'message', 'Answer accepted. +' || (v_award ->> 'xp_awarded') || ' XP',
    'explanation', v_challenge.explanation
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Shared progress read: expose public answer metadata, never the hidden id.
-- ---------------------------------------------------------------------------
create or replace function public.get_progress()
returns jsonb
language sql stable security definer set search_path = public
as $$
  with
  me as (
    select p.* from public.profiles p where p.id = auth.uid()
  ),
  path_rows as (
    select coalesce(jsonb_agg(to_jsonb(p) order by p.order_index, p.id), '[]'::jsonb) as items
      from public.paths p where p.is_published
  ),
  module_rows as (
    select coalesce(jsonb_agg(to_jsonb(m) order by m.order_index, m.id), '[]'::jsonb) as items
      from public.modules m where m.is_published
  ),
  lesson_rows as (
    select coalesce(jsonb_agg(
             to_jsonb(l) || jsonb_build_object('is_completed', lc.lesson_id is not null)
             order by l.order_index, l.id), '[]'::jsonb) as items
      from public.lessons l
      left join public.lesson_completions lc
        on lc.lesson_id = l.id and lc.user_id = auth.uid()
     where l.is_published
  ),
  hint_rows as (
    select h.challenge_id,
           jsonb_agg(jsonb_build_object(
             'id', h.id,
             'challenge_id', h.challenge_id,
             'point_cost', h.point_cost,
             'hint_text', case when r.hint_id is not null then h.text else null end,
             'is_revealed', r.hint_id is not null
           ) order by h.id) as items
      from public.challenge_hints h
      left join public.hint_reveals r
        on r.hint_id = h.id and r.user_id = auth.uid()
     group by h.challenge_id
  ),
  challenge_rows as (
    select coalesce(jsonb_agg(
             (to_jsonb(c)
                - 'flag_hash'
                - 'accepted_flag_hashes'
                - 'explanation'
                - 'correct_option_id')
               || jsonb_build_object(
                    'is_solved', s.challenge_id is not null,
                    'hints', coalesce(h.items, '[]'::jsonb)
                  )
             order by c.id), '[]'::jsonb) as items
      from public.challenges c
      left join public.challenge_solves s
        on s.challenge_id = c.id and s.user_id = auth.uid()
      left join hint_rows h on h.challenge_id = c.id
     where c.is_published
  ),
  badge_rows as (
    select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('earned_at', ub.earned_at)
             order by b.id), '[]'::jsonb) as items
      from public.badges b
      left join public.user_badges ub
        on ub.badge_id = b.id and ub.user_id = auth.uid()
     where b.is_published
  ),
  day_rows as (
    select coalesce(jsonb_agg(to_char(a.active_on, 'YYYY-MM-DD') order by a.active_on), '[]'::jsonb) as items
      from public.activity_days a where a.user_id = auth.uid()
  )
  select jsonb_build_object(
    'profile', to_jsonb(me),
    'paths', path_rows.items,
    'modules', module_rows.items,
    'lessons', lesson_rows.items,
    'challenges', challenge_rows.items,
    'badges', badge_rows.items,
    'activity_days', day_rows.items
  )
    from me, path_rows, module_rows, lesson_rows, challenge_rows, badge_rows, day_rows;
$$;

-- ---------------------------------------------------------------------------
-- Admin save with answer type. The 13-argument M9 signature remains as an
-- identification-only wrapper so existing admin callers keep working.
-- ---------------------------------------------------------------------------
create or replace function public.admin_save_challenge(
  p_id text,
  p_slug text,
  p_title text,
  p_category text,
  p_difficulty text,
  p_points integer,
  p_prompt text,
  p_payload jsonb,
  p_answer_type text,
  p_options jsonb,
  p_correct_option_id text,
  p_flag text,
  p_accepted_flags text[],
  p_explanation text,
  p_estimated_minutes integer,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_existed boolean;
  v_action text;
  v_flag_hash text;
  v_hashes text[];
  v_options jsonb;
  v_correct text := btrim(coalesce(p_correct_option_id, ''));
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_id is null or btrim(p_id) = '' then
    raise exception 'Challenge id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'Slug is required';
  end if;
  if p_title is null or btrim(p_title) = '' then
    raise exception 'Title is required';
  end if;
  if p_category is null or p_category not in ('phishing', 'passwords', 'web', 'network', 'forensics', 'social') then
    raise exception 'Unknown challenge category: %', p_category;
  end if;
  if p_difficulty is null or p_difficulty not in ('beginner', 'intermediate', 'advanced') then
    raise exception 'Unknown challenge difficulty: %', p_difficulty;
  end if;
  if p_points is null or p_points < 0 then
    raise exception 'Challenge points cannot be negative';
  end if;
  if p_prompt is null or btrim(p_prompt) = '' then
    raise exception 'Challenge prompt is required';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Challenge payload must be a JSON object';
  end if;
  if p_answer_type is null or p_answer_type not in ('multiple_choice', 'true_false', 'identification') then
    raise exception 'Unknown challenge answer type: %', p_answer_type;
  end if;
  if p_estimated_minutes is null or p_estimated_minutes < 1 then
    raise exception 'Estimated minutes must be at least 1';
  end if;

  -- Public options are rebuilt from id/label only; a caller cannot smuggle a
  -- correctness marker into the learner-facing JSON.
  if p_options is null then
    v_options := '[]'::jsonb;
  elsif jsonb_typeof(p_options) <> 'array' then
    raise exception 'Challenge options must be a JSON array';
  else
    select coalesce(
      jsonb_agg(jsonb_build_object(
        'id', btrim(item->>'id'),
        'label', btrim(item->>'label')
      ) order by ord), '[]'::jsonb)
      into v_options
      from jsonb_array_elements(p_options) with ordinality as x(item, ord)
     where jsonb_typeof(item) = 'object'
       and btrim(coalesce(item->>'id', '')) <> ''
       and btrim(coalesce(item->>'label', '')) <> '';
    if jsonb_array_length(v_options) <> jsonb_array_length(p_options) then
      raise exception 'Every option needs a non-empty id and label';
    end if;
  end if;

  if (select count(distinct item->>'id') from jsonb_array_elements(v_options) as item)
       <> jsonb_array_length(v_options) then
    raise exception 'Option ids must be unique';
  end if;

  select exists (select 1 from public.challenges c where c.id = p_id) into v_existed;
  if v_existed then
    select c.flag_hash, c.accepted_flag_hashes
      into v_flag_hash, v_hashes
      from public.challenges c where c.id = p_id;
  end if;

  if p_answer_type = 'identification' then
    v_options := '[]'::jsonb;
    v_correct := '';

    if p_flag is not null and btrim(p_flag) <> '' then
      v_flag_hash := public.challenge_flag_hash(p_flag);
    elsif not v_existed then
      raise exception 'A challenge needs at least one accepted flag';
    end if;

    if p_accepted_flags is null then
      if not v_existed then
        v_hashes := '{}';
      end if;
    else
      select coalesce(array_agg(distinct public.challenge_flag_hash(f)), '{}')
        into v_hashes
        from unnest(p_accepted_flags) as f
       where btrim(f) <> '';
    end if;

    if coalesce(v_flag_hash, '') = '' then
      raise exception 'A challenge needs at least one accepted flag';
    end if;
  else
    -- Choice types never retain hash-based keys.
    v_flag_hash := '';
    v_hashes := '{}';

    if jsonb_array_length(v_options) < 2 then
      raise exception 'A choice challenge needs at least two options';
    end if;
    if p_answer_type = 'true_false'
       and not (
         jsonb_array_length(v_options) = 2
         and exists (select 1 from jsonb_array_elements(v_options) item where item->>'id' = 'tf-true')
         and exists (select 1 from jsonb_array_elements(v_options) item where item->>'id' = 'tf-false')
       ) then
      raise exception 'True/false challenges need tf-true and tf-false option ids';
    end if;
    if not exists (
      select 1 from jsonb_array_elements(v_options) item where item->>'id' = v_correct
    ) then
      raise exception 'Choose a valid correct option';
    end if;
  end if;

  if v_existed then
    select to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes' - 'correct_option_id'
      into v_before
      from public.challenges c where c.id = p_id;

    update public.challenges
       set slug = p_slug,
           title = p_title,
           category = p_category,
           difficulty = p_difficulty,
           points = p_points,
           prompt = p_prompt,
           payload = p_payload,
           answer_type = p_answer_type,
           options = v_options,
           correct_option_id = v_correct,
           flag_hash = v_flag_hash,
           accepted_flag_hashes = coalesce(v_hashes, '{}'),
           explanation = coalesce(p_explanation, ''),
           estimated_minutes = p_estimated_minutes,
           is_published = p_published
     where id = p_id;
  else
    insert into public.challenges
      (id, slug, title, category, difficulty, points, prompt, payload,
       answer_type, options, correct_option_id,
       flag_hash, accepted_flag_hashes, explanation, estimated_minutes, is_published)
    values
      (p_id, p_slug, p_title, p_category, p_difficulty, p_points, p_prompt, p_payload,
       p_answer_type, v_options, v_correct,
       v_flag_hash, coalesce(v_hashes, '{}'), coalesce(p_explanation, ''),
       p_estimated_minutes, p_published);
  end if;

  -- The audit log never stores hidden answer columns. The return value keeps
  -- the correct option id so the admin editor can round-trip it.
  select to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes' - 'correct_option_id'
    into v_after from public.challenges c where c.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'challenge', p_id, v_before, v_after);

  select to_jsonb(c) - 'flag_hash' - 'accepted_flag_hashes'
    into v_after from public.challenges c where c.id = p_id;
  return v_after;
end;
$$;

create or replace function public.admin_save_challenge(
  p_id text,
  p_slug text,
  p_title text,
  p_category text,
  p_difficulty text,
  p_points integer,
  p_prompt text,
  p_payload jsonb,
  p_flag text,
  p_accepted_flags text[],
  p_explanation text,
  p_estimated_minutes integer,
  p_published boolean
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  return public.admin_save_challenge(
    p_id, p_slug, p_title, p_category, p_difficulty, p_points, p_prompt, p_payload,
    'identification', '[]'::jsonb, '', p_flag, p_accepted_flags, p_explanation,
    p_estimated_minutes, p_published
  );
end;
$$;

grant execute on function public.submit_exercise(text, text, date, integer) to authenticated;
grant execute on function public.submit_challenge_flag(text, text, date) to authenticated;
grant execute on function public.get_progress() to authenticated;
grant execute on function public.admin_save_challenge(
  text, text, text, text, text, integer, text, jsonb,
  text, jsonb, text, text, text[], text, integer, boolean
) to authenticated;
grant execute on function public.admin_save_challenge(
  text, text, text, text, text, integer, text, jsonb,
  text, text[], text, integer, boolean
) to authenticated;

-- ===========================================================================
-- M13 — anon lockdown (keep in sync with supabase/migrations/m13_anon_lockdown.sql)
-- ===========================================================================
-- Supabase grants anon/authenticated broad default privileges in `public`,
-- including column-level SELECT and function EXECUTE. The signed-out welcome/
-- auth flow needs exactly one public RPC: content_version(). Revoke everything
-- else from anon (and PUBLIC, since PUBLIC grants apply to anon too), then
-- restore that single function. PUBLIC is included deliberately: PostgreSQL
-- grants EXECUTE on functions to PUBLIC by default.

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from public;
revoke all on all sequences in schema public from anon;
revoke all on all sequences in schema public from public;

-- Column ACLs live in pg_attribute.attacl; a table-level REVOKE does not clear
-- them, so revoke every column of every public relation explicitly.
do $$
declare
  v_rel record;
  v_col record;
begin
  for v_rel in
    select c.oid, c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r', 'p', 'v', 'f')
  loop
    for v_col in
      select a.attname
        from pg_attribute a
       where a.attrelid = v_rel.oid
         and a.attnum > 0
         and not a.attisdropped
    loop
      execute format(
        'revoke select, insert, update, references (%I) on public.%I from anon',
        v_col.attname, v_rel.relname
      );
      execute format(
        'revoke select, insert, update, references (%I) on public.%I from public',
        v_col.attname, v_rel.relname
      );
    end loop;
  end loop;
end $$;

revoke all on all functions in schema public from anon;
revoke all on all functions in schema public from public;

grant execute on function public.content_version() to anon;

-- Prevent future objects from being granted back to anon by Supabase defaults.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on tables from public;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on sequences from public;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges in schema public revoke execute on functions from public;

-- ===========================================================================
-- M14 — real admin user deletion
-- ===========================================================================
-- Hard-deletes a non-admin account. Re-checks is_admin(), blocks self/admin
-- targets, audits before deleting auth.users, and relies on profile cascades.
-- Executed after M13, so PUBLIC/anon EXECUTE is revoked before the grant.
create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_is_admin boolean;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_user = auth.uid() then
    raise exception 'You cannot delete your own account.';
  end if;

  select to_jsonb(p), p.is_admin
    into v_before, v_is_admin
    from public.profiles p
   where p.id = p_user;

  if not found then
    raise exception 'User not found.';
  end if;

  if v_is_admin then
    raise exception 'Admin accounts cannot be deleted here.';
  end if;

  perform public.admin_audit(
    auth.uid(),
    'user_deleted',
    'profile',
    p_user::text,
    v_before,
    null
  );

  delete from auth.users where id = p_user;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- M15 — leaderboard overview, privacy and nicknames (mirrors m15_leaderboard.sql).
-- ---------------------------------------------------------------------------

-- CodeBro M15 — leaderboard overview, privacy and nicknames.
-- Paste this whole file into the Supabase SQL Editor. It is one transaction,
-- self-contained, idempotent, and never updates or deletes user rows.
--
-- New functions get PUBLIC EXECUTE by default, so each one is explicitly
-- revoked from public/anon and granted to authenticated.


alter table public.profiles
  add column if not exists leaderboard_visible boolean not null default true;

alter table public.profiles
  add column if not exists nickname text;

create unique index if not exists profiles_nickname_lower_key
  on public.profiles (lower(nickname))
  where nickname is not null;

create index if not exists xp_events_created_user_idx
  on public.xp_events (created_at, user_id);

-- The client may still update its own profile, but privacy and identity fields
-- are server-owned. SECURITY DEFINER RPCs run as the owner and bypass this pin.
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
    new.leaderboard_visible := old.leaderboard_visible;
    new.nickname := old.nickname;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Internal read model shared by the overview snapshots. Ranking uses
-- competition ranks (1,2,2,4); ties are ordered by first XP, then a stable
-- hash so the order never flickers between calls.
create or replace function public.leaderboard_snapshot(
  p_scope text,
  p_as_of timestamptz,
  p_use_profile_xp boolean default false
)
returns table (
  user_id uuid,
  xp integer,
  first_at timestamptz,
  is_admin boolean,
  visible boolean,
  display_name text,
  initials text,
  level integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select p.id,
         (case
            when p_use_profile_xp then p.xp
            when p_scope = 'weekly' then
              greatest(
                coalesce(sum(e.amount) filter (
                  where e.created_at > p_as_of - interval '7 days'
                    and e.created_at <= p_as_of
                ), 0), 0)
            else
              greatest(coalesce(sum(e.amount) filter (
                where e.created_at <= p_as_of
              ), 0), 0)
          end)::integer,
         min(e.created_at) filter (
           where e.amount > 0
             and e.created_at <= p_as_of
             and (p_scope <> 'weekly' or e.created_at > p_as_of - interval '7 days')
         ),
         p.is_admin,
         coalesce(p.leaderboard_visible, true),
         coalesce(nullif(btrim(p.nickname), ''), 'Learner-' || upper(substring(md5(p.id::text) from 1 for 4))),
         upper(left(coalesce(nullif(btrim(p.nickname), ''), 'L'), 1)),
         p.level,
         p.created_at
    from public.profiles p
    left join public.xp_events e on e.user_id = p.id
   group by p.id;
end;
$$;

create or replace function public.get_leaderboard_overview(
  p_scope text,
  p_limit integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_now timestamptz := now();
  v_week_start timestamptz := now() - interval '7 days';
  v_scope text := case when p_scope = 'weekly' then 'weekly' else 'all_time' end;
  v_limit integer := least(greatest(coalesce(p_limit, 25), 1), 50);
  v_me_position integer;
  v_me_xp integer;
  v_me_rank integer;
  v_me_visible boolean := false;
  v_me_rank_change integer;
  v_xp_to_next integer;
  v_entries jsonb;
  v_participants integer;
begin
  select count(*) into v_participants
    from public.leaderboard_snapshot(v_scope, v_now, v_scope = 'all_time') s
   where not s.is_admin
     and s.visible
     and (v_scope <> 'weekly' or s.xp > 0);

  with cur_scores as materialized (
    select * from public.leaderboard_snapshot(v_scope, v_now, v_scope = 'all_time')
  ),
  past_scores as materialized (
    select * from public.leaderboard_snapshot(v_scope, v_week_start, false)
  ),
  me_raw as (
    select s.* from cur_scores s
     where s.user_id = auth.uid() and not s.is_admin
  ),
  -- Hidden learners are absent from everybody else's board, but still get a
  -- virtual row here so they can see their own standing if they reappear.
  pool_raw as (
    select s.*, false as virtual from cur_scores s
     where not s.is_admin and s.visible
       and (v_scope <> 'weekly' or s.xp > 0)
    union all
    select m.*, true from me_raw m
     where not m.visible and (v_scope <> 'weekly' or m.xp > 0)
  ),
  past_pool as (
    select p.* from past_scores p
     where not p.is_admin and p.visible
       and (v_scope <> 'weekly' or p.xp > 0)
  ),
  past_virtual as (
    select p.* from past_scores p
     where p.user_id = auth.uid() and not p.is_admin
       and (select visible from me_raw) = false
       and (v_scope <> 'weekly' or p.xp > 0)
  ),
  past_ranked as (
    select p.*, (select count(*) from past_pool o where o.xp > p.xp) + 1 as rank
      from past_pool p
    union all
    select p.*, (select count(*) from past_pool o where o.xp > p.xp) + 1 as rank
      from past_virtual p
  ),
  ranked as (
    select p.*,
           (select count(*) from pool_raw o where o.xp > p.xp) + 1 as rank,
           row_number() over (
             order by p.xp desc, p.first_at asc nulls last, md5(p.user_id::text)
           ) as position
      from pool_raw p
  ),
  with_change as (
    select r.*,
           case
             when pp.user_id is null then null
             else pp.rank - r.rank
           end as rank_change
      from ranked r
      left join past_ranked pp on pp.user_id = r.user_id
  ),
  me_base as (
    select * from with_change where user_id = auth.uid()
  ),
  around as (
    select e.*
      from with_change e, me_base m
     where not e.virtual
       and m.position > v_limit
       and e.position between greatest(m.position - 2, 1) and m.position + 2
  ),
  selected as (
    select * from with_change where not virtual and position <= v_limit
    union
    select * from around
  ),
  entry_list as (
    select coalesce(jsonb_agg(
             jsonb_build_object(
               'rank', s.rank,
               'display_name', s.display_name,
               'initials', s.initials,
               'xp', s.xp,
               'level', s.level,
               'rank_change', s.rank_change,
               'is_current_user', s.user_id = auth.uid()
             )
             order by s.position
           ), '[]'::jsonb) as entries
      from selected s
  )
  select m.position, m.xp, m.rank, m.visible, m.rank_change,
         (select min(o.xp) from with_change o where o.xp > m.xp) - m.xp,
         (select entries from entry_list)
    into v_me_position, v_me_xp, v_me_rank, v_me_visible,
         v_me_rank_change, v_xp_to_next, v_entries
    from me_base m;

  -- An admin has no learner rank; a weekly zero-XP caller is unranked but
  -- still receives a me block with their XP and level.
  if v_me_position is null then
    select greatest(coalesce(sum(e.amount), 0), 0)::integer
      into v_me_xp
      from public.xp_events e
     where e.user_id = auth.uid()
       and (v_scope <> 'weekly' or (e.created_at > v_week_start and e.created_at <= v_now));
    v_me_rank := null;
    v_me_rank_change := null;
    v_xp_to_next := null;
  elsif v_scope = 'weekly' and v_me_xp = 0 then
    v_me_rank := null;
    v_me_rank_change := null;
    v_xp_to_next := null;
  end if;

  return jsonb_build_object(
    'period_start', case when v_scope = 'weekly' then v_week_start else null end,
    'period_end', case when v_scope = 'weekly' then v_now else null end,
    'participants', coalesce(v_participants, 0),
    'me', jsonb_build_object(
      'rank', v_me_rank,
      'xp', coalesce(v_me_xp, 0),
      'level', coalesce((select level from public.profiles where id = auth.uid()), 1),
      'xp_to_next', v_xp_to_next,
      'rank_change', v_me_rank_change,
      'visible', coalesce(v_me_visible, false)
    ),
    'entries', coalesce(v_entries, '[]'::jsonb)
  );
end;
$$;

create or replace function public.set_leaderboard_visibility(p_visible boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
     set leaderboard_visible = coalesce(p_visible, false)
   where id = auth.uid();
end;
$$;

create or replace function public.set_nickname(p_nickname text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nickname text := btrim(p_nickname);
begin
  if v_nickname is null
     or char_length(v_nickname) not between 3 and 20
     or v_nickname !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'Username must be 3 to 20 characters: letters, numbers, _ or -.';
  end if;

  if exists (
    select 1 from public.profiles p
     where p.id <> auth.uid()
       and lower(p.nickname) = lower(v_nickname)
  ) then
    raise exception 'Username is already taken.';
  end if;

  update public.profiles set nickname = v_nickname where id = auth.uid();
end;
$$;

revoke all on function public.leaderboard_snapshot(text, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.get_leaderboard_overview(text, integer) from public, anon;
revoke all on function public.set_leaderboard_visibility(boolean) from public, anon;
revoke all on function public.set_nickname(text) from public, anon;

grant execute on function public.get_leaderboard_overview(text, integer) to authenticated;
grant execute on function public.set_leaderboard_visibility(boolean) to authenticated;
grant execute on function public.set_nickname(text) to authenticated;


-- ---------------------------------------------------------------------------
-- M17 — guided programming languages (mirrors m17_programming_unlock.sql).
-- ---------------------------------------------------------------------------
-- CodeBro M17 — guided programming languages.
-- Paste this whole file into the Supabase SQL Editor. It is one transaction,
-- idempotent, and never updates or deletes user rows. Existing solved exercise
-- rows and XP are preserved.
--
-- A programming problem can only be checked, hinted or revealed after the
-- lesson in the SAME language module has been completed. The gate lives here,
-- not in the client. Answers and hint text leave the server only through the
-- two guarded RPCs below.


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
