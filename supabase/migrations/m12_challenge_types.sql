-- CodeBro · Part 2 — challenge answer types
-- Safe delta on top of M8 + m9_admin.sql + m11_progress.sql.
-- Converts the ten seed challenges in place by id. No challenge_solves,
-- xp_events, hint_reveals, admin_audit_log or content_version writes are made
-- by a repeat application; only rows whose answer definition differs are
-- touched, and the version trigger is statement-level.

-- One transaction: paste the whole file into the SQL Editor as a single script.
-- Any failure rolls back every change made by this migration.
begin;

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
-- The conversion data is inlined in one DO block below: no temp table and no
-- session state, so the whole file can be pasted into the SQL Editor at once.
do $$
declare
  v_needs_update boolean;
begin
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
  -- Guard the UPDATE: a statement-level trigger fires even for zero rows.
  select exists (
    select 1
      from converted
      join public.challenges c on c.id = converted.id
     where c.answer_type is distinct from converted.answer_type
        or c.prompt is distinct from converted.prompt
        or c.options is distinct from converted.options
        or c.correct_option_id is distinct from converted.correct_option_id
        or c.flag_hash is distinct from converted.flag_hash
        or c.accepted_flag_hashes is distinct from converted.accepted_flag_hashes
  ) into v_needs_update;

  if v_needs_update then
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
    update public.challenges c
       set answer_type = converted.answer_type,
           prompt = converted.prompt,
           options = converted.options,
           correct_option_id = converted.correct_option_id,
           flag_hash = converted.flag_hash,
           accepted_flag_hashes = converted.accepted_flag_hashes
      from converted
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

commit;
