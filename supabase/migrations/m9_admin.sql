-- CodeBro · M9 admin suite migration
--
-- Applies the M9 changes on top of an existing M8 database that already has
-- supabase/schema.sql and supabase/seed.sql from M8 applied.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m9_admin.sql
--
-- The migration is idempotent (safe to re-run).
--
-- M9 adds a `content_versions` table and a `content_version()` RPC (see the
-- end of this file). Every content-table write bumps the counter through a
-- trigger, and the app checks the RPC on launch, foreground and reconnect to
-- invalidate its offline cache. Client-side invalidation after an admin write
-- remains in src/lib/admin-cache.ts.

-- One transaction: paste the whole file into the SQL Editor as a single script.
-- Any failure rolls back every change made by this migration.
begin;

-- ---------------------------------------------------------------------------
-- 1. Challenge flags become SHA-256 hashes (existing rows are migrated in place)
-- ---------------------------------------------------------------------------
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
alter table public.challenges alter column flag_hash set default '';

-- ---------------------------------------------------------------------------
-- 2. Flag submission compares hashes instead of plain text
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

-- ---------------------------------------------------------------------------
-- 3. Content ordering and quiz answer secrecy
-- ---------------------------------------------------------------------------
-- Modules unlock in order inside a path, so two modules cannot share a slot.
create unique index if not exists modules_path_order_idx
  on public.modules (path_id, order_index);

-- Quiz answers stay server-side: clients only read the question presentation
-- columns. Correct answers are editable through the admin-only RPC.
revoke select on public.quiz_questions from authenticated;
grant select (id, quiz_id, type, prompt, code_snippet, options, points)
  on public.quiz_questions to authenticated;

-- ===========================================================================
-- 4. Admin suite: audit log, server-side admin enforcement, content writes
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
  if p_language is null or p_language not in ('javascript', 'typescript', 'tsx', 'json', 'sql', 'bash', 'python', 'text') then
    raise exception 'Unknown exercise language: %', p_language;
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
           prompt = p_prompt,
           starter_code = coalesce(p_starter_code, ''),
           hints = coalesce(p_hints, '[]'::jsonb),
           xp_reward = p_xp_reward,
           is_published = p_published
     where id = p_id;
  else
    insert into public.exercises
      (id, module_id, slug, title, language, prompt, starter_code, hints, xp_reward, is_published)
    values
      (p_id, p_module_id, p_slug, p_title, p_language, p_prompt,
       coalesce(p_starter_code, ''), coalesce(p_hints, '[]'::jsonb), p_xp_reward, p_published);
  end if;

  select to_jsonb(e) into v_after from public.exercises e where e.id = p_id;
  v_action := case when v_existed then 'content_updated' else 'content_created' end;
  perform public.admin_audit(auth.uid(), v_action, 'exercise', p_id, v_before, v_after);
  return v_after;
end;
$$;

grant execute on function public.admin_save_exercise(
  text, text, text, text, text, text, text, jsonb, integer, boolean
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

commit;
