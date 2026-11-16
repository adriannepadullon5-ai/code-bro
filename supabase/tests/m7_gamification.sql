-- CodeBro · M7 verification: levels, streaks, hints, throttling, badges,
-- leaderboard, deletion requests and the new RLS rules.
-- Run against a throwaway database after applying supabase/schema.sql and
-- supabase/seed.sql, with the auth stub from supabase/tests/stubs.sql (or the
-- local validation stub).

\set ON_ERROR_STOP on

-- Fresh users every run. Deleting auth.users cascades through profiles and all
-- progress tables.
delete from auth.users
 where id in (
   'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7',
   'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7',
   'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7',
   'd7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7'
 );

insert into auth.users (id, email, raw_user_meta_data) values
  (
    'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7',
    'm7-main@example.com',
    '{"display_name": "M7 Main", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  ),
  (
    'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7',
    'm7-peer@example.com',
    '{"display_name": "M7 Peer", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  ),
  (
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7',
    'm7-streak@example.com',
    '{"display_name": "M7 Streak", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  ),
  (
    'd7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7',
    'm7-weekly@example.com',
    '{"display_name": "M7 Weekly", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  );

-- ---------------------------------------------------------------------------
-- Level thresholds mirror src/lib/xp.ts (XP_PER_LEVEL = 500) and the shared
-- TypeScript helper. Keep the expected values in sync between the SQL and TS
-- suites.
-- ---------------------------------------------------------------------------
do $$
begin
  if public.level_for_xp(0) <> 1
    or public.level_for_xp(499) <> 1
    or public.level_for_xp(500) <> 2
    or public.level_for_xp(999) <> 2
    or public.level_for_xp(1000) <> 3
    or public.level_for_xp(1250) <> 3
    or public.level_for_xp(1500) <> 4 then
    raise exception 'level_for_xp does not match the shared 500 XP threshold.';
  end if;

  if public.level_for_xp(-100) <> 1 or public.level_for_xp(null) <> 1 then
    raise exception 'level_for_xp must clamp negative and null XP to level 1.';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- User A: hint floor, charge-once, solves, badge de-duplication, secrecy,
-- throttle, streak and server-owned fields.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7';
set role authenticated;

do $$
declare
  v_result jsonb;
  v_xp integer;
  v_level integer;
  v_count integer;
  v_events integer;
  v_sum integer;
  v_text text;
begin
  -- A fresh user has 0 XP, so a paid hint is blocked instead of clamping XP.
  begin
    perform public.reveal_challenge_hint('chal-phish-invoice', 'hint-invoice-1');
    raise exception 'A hint must not be revealed without enough XP.';
  exception
    when others then
      if sqlerrm not like '%Not enough XP%' then
        raise;
      end if;
  end;

  select xp, level into v_xp, v_level from public.profiles where id = auth.uid();
  if v_xp <> 0 or v_level <> 1 then
    raise exception 'A blocked hint must leave XP at 0, got % XP / level %.', v_xp, v_level;
  end if;
  select count(*) into v_count from public.hint_reveals where user_id = auth.uid();
  if v_count <> 0 then
    raise exception 'A blocked hint must not record a reveal row.';
  end if;

  -- First solve awards the challenge and returns the full award payload.
  v_result := public.submit_challenge_flag(
    'chal-web-padlock', 'no', current_date - 1
  );
  if not (v_result ->> 'correct')::boolean
    or (v_result ->> 'xp_awarded')::integer <> 90
    or (v_result ->> 'xp')::integer <> 90
    or (v_result ->> 'level')::integer <> 1
    or (v_result ->> 'previous_level')::integer <> 1
    or (v_result ->> 'leveled_up')::boolean then
    raise exception 'First solve award payload is wrong: %', v_result;
  end if;

  -- Reveal the same hint twice: only the first one charges.
  v_result := public.reveal_challenge_hint('chal-phish-invoice', 'hint-invoice-1');
  if (v_result ->> 'points_spent')::integer <> 10 then
    raise exception 'First reveal must cost 10 XP, got %.', v_result ->> 'points_spent';
  end if;
  v_result := public.reveal_challenge_hint('chal-phish-invoice', 'hint-invoice-1');
  if (v_result ->> 'points_spent')::integer <> 0 then
    raise exception 'A repeated reveal must be free, got %.', v_result ->> 'points_spent';
  end if;
  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 80 then
    raise exception 'XP after one 10 XP hint is %, expected 80.', v_xp;
  end if;

  -- A second solve grants the same catch badge only once and accumulates XP.
  v_result := public.submit_challenge_flag(
    'chal-phish-invoice', 'acme-invoices.co', current_date
  );
  if not (v_result ->> 'correct')::boolean
    or (v_result ->> 'xp_awarded')::integer <> 100
    or (v_result ->> 'xp')::integer <> 180
    or (v_result ->> 'level')::integer <> 1
    or (v_result ->> 'previous_level')::integer <> 1
    or (v_result ->> 'leveled_up')::boolean then
    raise exception 'Second solve award payload is wrong: %', v_result;
  end if;
  select count(*) into v_count
    from public.user_badges
   where user_id = auth.uid() and badge_id = 'badge-first-catch';
  if v_count <> 1 then
    raise exception 'badge-first-catch must exist exactly once, found %.', v_count;
  end if;

  -- XP events record only applied deltas.
  select count(*), coalesce(sum(amount), 0) into v_events, v_sum
    from public.xp_events where user_id = auth.uid();
  if v_events <> 3 or v_sum <> 180 then
    raise exception 'Expected 3 XP events totalling 180, got % events / % XP.', v_events, v_sum;
  end if;

  -- The streak stores the local date the client sent, one row per day.
  select count(*) into v_count
    from public.activity_days
   where user_id = auth.uid() and active_on = current_date;
  if v_count <> 1 then
    raise exception 'The client date must be stored as one activity day.';
  end if;

  -- Explanations are readable only for challenges this user has solved.
  v_text := public.get_challenge_explanation('chal-phish-invoice');
  if v_text is null or length(v_text) = 0 then
    raise exception 'A solved challenge must expose its explanation.';
  end if;
  v_text := public.get_challenge_explanation('chal-pass-length');
  if v_text is not null then
    raise exception 'An unsolved challenge must not expose its explanation.';
  end if;

  -- Clients must not be able to call the XP, badge or streak helpers directly.
  begin
    perform public.award_xp(auth.uid(), 5000, 'lesson', 'forged');
    raise exception 'award_xp must not be callable by clients.';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.grant_badge(auth.uid(), 'badge-quiz-ace');
    raise exception 'grant_badge must not be callable by clients.';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.touch_streak(auth.uid(), current_date);
    raise exception 'touch_streak must not be callable by clients.';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.zero_award();
    raise exception 'zero_award must not be callable by clients.';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

-- ---------------------------------------------------------------------------
-- User A: five wrong flags trigger a 30 second cooldown, then release.
-- ---------------------------------------------------------------------------
do $$
declare
  v_result jsonb;
  v_attempts integer;
  v_index integer;
begin
  for v_index in 1..5 loop
    v_result := public.submit_challenge_flag(
      'chal-pass-length', 'definitely-wrong', current_date - 5
    );
    if (v_result ->> 'correct')::boolean then
      raise exception 'A wrong flag must never be accepted.';
    end if;
    if coalesce((v_result ->> 'throttled')::boolean, false) then
      raise exception 'The cooldown must not start before the fifth wrong guess.';
    end if;
  end loop;

  -- Even the correct flag is blocked while the cooldown runs.
  v_result := public.submit_challenge_flag(
    'chal-pass-length', 'correct-horse-battery-staple', current_date - 5
  );
  if (v_result ->> 'correct')::boolean then
    raise exception 'A throttled guess must not solve the challenge.';
  end if;
  if not coalesce((v_result ->> 'throttled')::boolean, false) then
    raise exception 'The sixth guess must be throttled.';
  end if;
  if (v_result ->> 'retry_after_seconds')::integer < 1
    or (v_result ->> 'retry_after_seconds')::integer > 30 then
    raise exception 'retry_after_seconds must be between 1 and 30, got %.',
      v_result ->> 'retry_after_seconds';
  end if;
  if (v_result ->> 'message') not like '%Too many wrong guesses%' then
    raise exception 'The throttle must explain itself, got %.', v_result ->> 'message';
  end if;

  select count(*) into v_attempts
    from public.challenge_attempts
   where user_id = auth.uid()
     and challenge_id = 'chal-pass-length'
     and not is_correct;
  if v_attempts <> 5 then
    raise exception 'Expected five logged wrong attempts, got %.', v_attempts;
  end if;
end
$$;

-- Backdate the attempts so the 30 second window has passed.
reset role;
update public.challenge_attempts
   set attempted_at = now() - interval '31 seconds'
 where user_id = 'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7'
   and challenge_id = 'chal-pass-length'
   and not is_correct;

set role authenticated;

do $$
declare
  v_result jsonb;
  v_xp integer;
  v_streak integer;
  v_days integer;
begin
  v_result := public.submit_challenge_flag(
    'chal-pass-length', 'correct-horse-battery-staple', current_date
  );
  if not (v_result ->> 'correct')::boolean then
    raise exception 'The correct flag must work after the cooldown.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 80 then
    raise exception 'The passphrase challenge must award 80 XP, got %.',
      v_result ->> 'xp_awarded';
  end if;

  select xp, streak_current into v_xp, v_streak
    from public.profiles where id = auth.uid();
  if v_xp <> 260 then
    raise exception 'XP after three solves and one hint is %, expected 260.', v_xp;
  end if;
  if v_streak <> 2 then
    raise exception 'Activity on consecutive local days must keep a 2-day streak, got %.', v_streak;
  end if;

  select count(*) into v_days from public.activity_days where user_id = auth.uid();
  if v_days <> 2 then
    raise exception 'Expected two activity days, got %.', v_days;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- User B: no access to A's explanations, attempts, hints or streak days,
-- and the deletion request is recorded once.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7';

do $$
declare
  v_count integer;
  v_text text;
  v_first timestamptz;
  v_second timestamptz;
begin
  if public.get_challenge_explanation('chal-phish-invoice') is not null then
    raise exception 'A peer must not read another user''s solved explanation.';
  end if;

  select count(*) into v_count from public.challenge_attempts;
  if v_count <> 0 then
    raise exception 'A peer must not see another user''s flag attempts, saw %.', v_count;
  end if;

  select count(*) into v_count from public.activity_days;
  if v_count <> 0 then
    raise exception 'A peer must not see another user''s activity days, saw %.', v_count;
  end if;

  select count(*) into v_count
    from public.list_challenge_hints()
   where hint_text is not null;
  if v_count <> 0 then
    raise exception 'A peer must not inherit paid hint text, saw %.', v_count;
  end if;

  v_first := public.request_account_deletion();
  v_second := public.request_account_deletion();
  if v_first is null then
    raise exception 'A deletion request must record a timestamp.';
  end if;
  if v_second <> v_first then
    raise exception 'A repeated deletion request must keep the first timestamp.';
  end if;
  select count(*) into v_count
    from public.profiles
   where id = auth.uid() and deletion_requested_at = v_first;
  if v_count <> 1 then
    raise exception 'The deletion request must persist on the profile.';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- User C: streak continue, same-day repeat, break and date validation.
-- ---------------------------------------------------------------------------
reset role;

do $$
declare
  v_streak integer;
  v_days integer;
begin
  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date - 1
  );
  if v_streak <> 1 then
    raise exception 'The first active day must start a 1-day streak, got %.', v_streak;
  end if;

  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date
  );
  if v_streak <> 2 then
    raise exception 'A consecutive day must continue the streak, got %.', v_streak;
  end if;

  -- A same-day repeat does not grow the streak and adds no activity day.
  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date
  );
  if v_streak <> 2 then
    raise exception 'A same-day repeat must not grow the streak, got %.', v_streak;
  end if;
  select count(*) into v_days
    from public.activity_days
   where user_id = 'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7';
  if v_days <> 2 then
    raise exception 'A same-day repeat must not add an activity day, got %.', v_days;
  end if;

  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date + 1
  );
  if v_streak <> 3 then
    raise exception 'A further consecutive day must continue the streak, got %.', v_streak;
  end if;

  -- A gap resets the current streak but keeps the longest one.
  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date
  );
  if v_streak <> 1 then
    raise exception 'A gap must reset the streak to 1, got %.', v_streak;
  end if;
  select streak_longest into v_days
    from public.profiles
   where id = 'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7';
  if v_days <> 3 then
    raise exception 'A reset must keep the longest streak at 3, got %.', v_days;
  end if;

  -- After the reset the learner continues again.
  v_streak := public.touch_streak(
    'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date + 1
  );
  if v_streak <> 2 then
    raise exception 'The streak must be continuable after a reset, got %.', v_streak;
  end if;

  -- Activity days more than one day from the server clock are rejected.
  begin
    perform public.touch_streak(
      'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date + 30
    );
    raise exception 'A future activity date must be rejected.';
  exception
    when others then
      if sqlerrm not like '%cannot be more than one day%' then
        raise;
      end if;
  end;
  begin
    perform public.touch_streak(
      'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', current_date - 30
    );
    raise exception 'A past activity date must be rejected.';
  exception
    when others then
      if sqlerrm not like '%cannot be more than one day%' then
        raise;
      end if;
  end;
end
$$;

set request.jwt.claim.sub = 'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7';
set role authenticated;

do $$
declare
  v_summary jsonb;
  v_days jsonb;
  v_week_completed integer;
  v_today_index integer;
begin
  v_summary := public.get_streak_summary(current_date);

  if (v_summary ->> 'streakCurrent')::integer <> 2
    or (v_summary ->> 'streakLongest')::integer <> 3 then
    raise exception 'Streak summary reported % current / % longest.',
      v_summary ->> 'streakCurrent', v_summary ->> 'streakLongest';
  end if;
  if (v_summary ->> 'today')::date <> current_date
    or (v_summary ->> 'weekStart')::date <> (date_trunc('week', current_date))::date
    or (v_summary ->> 'weekEnd')::date <> (date_trunc('week', current_date))::date + 6 then
    raise exception 'Streak summary week is wrong: %', v_summary;
  end if;

  select count(*) into v_week_completed
    from public.activity_days
   where user_id = auth.uid()
     and active_on between (date_trunc('week', current_date))::date
                       and (date_trunc('week', current_date))::date + 6;
  if (v_summary ->> 'weekCompleted')::integer <> v_week_completed then
    raise exception 'Streak week completion does not match activity days.';
  end if;

  v_days := v_summary -> 'weekDays';
  if jsonb_array_length(v_days) <> 7 then
    raise exception 'The week must always have seven days.';
  end if;
  if (v_days -> 0 ->> 'label') <> 'Mon'
    or (v_days -> 6 ->> 'label') <> 'Sun' then
    raise exception 'The week must run Monday to Sunday: %', v_days;
  end if;
  v_today_index := (extract(dow from current_date)::int + 6) % 7;
  if not (jsonb_array_element(v_days, v_today_index) ->> 'completed')::boolean
    or not (jsonb_array_element(v_days, v_today_index) ->> 'isToday')::boolean then
    raise exception 'The today row must be completed and flagged today.';
  end if;

  if (v_summary -> 'milestones' -> 0 ->> 'earned')::boolean then
    raise exception 'The 3-day milestone must not be earned yet.';
  end if;
  if (v_summary -> 'milestones' -> 1 ->> 'earned')::boolean then
    raise exception 'The 7-day milestone must still be locked.';
  end if;
  if (v_summary ->> 'nextMilestone')::integer <> 3 then
    raise exception 'The next milestone must be 3, got %.', v_summary ->> 'nextMilestone';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- User D: weekly leaderboard window, clamping and column exposure.
-- ---------------------------------------------------------------------------
reset role;

-- Lifetime XP is server-owned and different from the weekly total.
update public.profiles
   set xp = 777, level = public.level_for_xp(777)
 where id = 'd7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7';

insert into public.xp_events (user_id, source, source_id, amount, created_at) values
  ('d7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7', 'lesson', 'recent', 100, now() - interval '6 days'),
  ('d7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7', 'lesson', 'old', 500, now() - interval '8 days'),
  ('d7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7', 'challenge', 'hint', -30, now() - interval '1 day'),
  ('d7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7', 'lesson', 'future', 5000, now() + interval '1 day'),
  -- A peer with a strong week but no lifetime XP.
  ('b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7', 'lesson', 'peer-week', 900, now() - interval '2 days'),
  -- A negative-only week must clamp to zero.
  ('c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', 'challenge', 'negative-week', -50, now() - interval '2 days');

set request.jwt.claim.sub = 'd7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7';
set role authenticated;

do $$
declare
  v_weekly integer;
  v_weekly_peer integer;
  v_weekly_clamped integer;
  v_all_time integer;
  v_me boolean;
  v_result text;
begin
  select xp, is_current_user into v_weekly, v_me
    from public.get_leaderboard('weekly')
   where display_name = 'M7 Weekly';
  if v_weekly <> 70 then
    raise exception 'Weekly XP must sum only the last seven days (100 - 30), got %.', v_weekly;
  end if;
  if not v_me then
    raise exception 'The current user must be flagged on their own row.';
  end if;

  select xp into v_weekly_peer
    from public.get_leaderboard('weekly')
   where display_name = 'M7 Peer';
  if v_weekly_peer <> 900 then
    raise exception 'The peer weekly total must be 900, got %.', v_weekly_peer;
  end if;

  select xp into v_weekly_clamped
    from public.get_leaderboard('weekly')
   where display_name = 'M7 Streak';
  if v_weekly_clamped <> 0 then
    raise exception 'A negative week must clamp to 0, got %.', v_weekly_clamped;
  end if;

  select xp into v_all_time
    from public.get_leaderboard('all_time')
   where display_name = 'M7 Weekly';
  if v_all_time <> 777 then
    raise exception 'All-time XP must use profile XP (777), got %.', v_all_time;
  end if;

  -- Only the five public fields may leave the database.
  v_result := pg_get_function_result('public.get_leaderboard(text)'::regprocedure);
  v_result := regexp_replace(v_result, '\s+', ' ', 'g');
  if v_result <> 'TABLE(rank integer, display_name text, initials text, xp integer, is_current_user boolean)' then
    raise exception 'get_leaderboard exposes unexpected columns: %', v_result;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- User A: server-owned profile fields and no client writes to M7 tables.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7';

do $$
declare
  v_xp integer;
  v_level integer;
  v_count integer;
begin
  update public.profiles set xp = 99999, level = 99 where id = auth.uid();
  select xp, level into v_xp, v_level from public.profiles where id = auth.uid();
  if v_xp <> 260 or v_level <> 1 then
    raise exception 'Clients must not rewrite XP or level, got % XP / level %.', v_xp, v_level;
  end if;

  begin
    insert into public.activity_days (user_id, active_on)
    values (auth.uid(), current_date);
    raise exception 'Clients must not insert activity days directly.';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.challenge_attempts (user_id, challenge_id, is_correct)
    values (auth.uid(), 'chal-web-padlock', false);
    raise exception 'Clients must not insert flag attempts directly.';
  exception
    when insufficient_privilege then null;
  end;

  -- Streak rows from other users stay hidden.
  select count(*) into v_count
    from public.activity_days
   where active_on = current_date - 10;
  if v_count <> 0 then
    raise exception 'Another user''s activity day leaked into the client view.';
  end if;

  select count(*) into v_count from public.activity_days;
  if v_count <> 2 then
    raise exception 'The client should see its own two activity days, saw %.', v_count;
  end if;
end
$$;

reset role;
