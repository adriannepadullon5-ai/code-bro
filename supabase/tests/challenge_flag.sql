-- CodeBro · M6 verification: challenge flags, hint costs and answer secrecy.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id in ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999');
delete from public.hint_reveals where user_id in ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999');
delete from public.challenge_solves where user_id in ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999');
delete from public.xp_events where user_id in ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999');
delete from auth.users where id in ('88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999');

insert into auth.users (id, email, raw_user_meta_data)
values (
  '88888888-8888-4888-8888-888888888888',
  'challenge-m6@example.com',
  '{"display_name": "Challenge Tester", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
);

insert into auth.users (id, email, raw_user_meta_data)
values (
  '99999999-9999-4999-8999-999999999999',
  'challenge-m6-peer@example.com',
  '{"display_name": "Peer Tester", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
);

set request.jwt.claim.sub = '88888888-8888-4888-8888-888888888888';
set role authenticated;

do $$
declare
  v_result jsonb;
  v_xp integer;
  v_events integer;
  v_solves integer;
  v_reveals integer;
  v_hint_count integer;
  v_revealed_texts integer;
  v_value text;
  v_payload jsonb;
begin
  -- A wrong flag changes nothing.
  v_result := public.submit_challenge_flag('chal-web-padlock', 'maybe');
  if (v_result ->> 'correct')::boolean then
    raise exception 'A wrong flag must not be accepted.';
  end if;
  if v_result ->> 'xp_awarded' is null
    or (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'A wrong flag must not award XP.';
  end if;
  if v_result ? 'explanation' then
    raise exception 'A wrong flag must not leak the explanation.';
  end if;

  -- The first correct flag pays once, records the solve and grants the badge.
  v_result := public.submit_challenge_flag('chal-web-padlock', 'tf-false');
  if not (v_result ->> 'correct')::boolean then
    raise exception 'A correct flag must be accepted.';
  end if;
  if (v_result ->> 'xp_awarded')::integer <> 90 then
    raise exception 'First solve must award 90 XP, got %.', v_result ->> 'xp_awarded';
  end if;
  if (v_result ->> 'xp')::integer <> 90 or (v_result ->> 'level')::integer <> 1 then
    raise exception 'First solve must return the new XP and level.';
  end if;
  if v_result ? 'points_awarded' then
    raise exception 'The legacy points_awarded field must be gone.';
  end if;
  if v_result ->> 'explanation' is null then
    raise exception 'A solved challenge must return its explanation.';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 90 then
    raise exception 'First solve XP is %, expected 90.', v_xp;
  end if;

  select count(*) into v_solves from public.challenge_solves where user_id = auth.uid();
  if v_solves <> 1 then
    raise exception 'Expected one solve row, got %.', v_solves;
  end if;

  if not exists (
    select 1 from public.user_badges
     where user_id = auth.uid() and badge_id = 'badge-first-catch'
  ) then
    raise exception 'Solving the first challenge must grant badge-first-catch.';
  end if;

  -- Repeating the flag stays correct but pays nothing.
  v_result := public.submit_challenge_flag('chal-web-padlock', 'tf-false');
  if not (v_result ->> 'correct')::boolean
    or v_result ->> 'xp_awarded' is null
    or (v_result ->> 'xp_awarded')::integer <> 0 then
    raise exception 'A repeated flag must be correct with 0 XP.';
  end if;
  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 90 then
    raise exception 'A repeated flag changed XP to %.', v_xp;
  end if;

  -- Hints cost their price once.
  v_result := public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-1');
  if (v_result ->> 'points_spent')::integer <> 10 then
    raise exception 'First hint reveal must cost 10 XP, got %.', v_result ->> 'points_spent';
  end if;
  if v_result #>> '{hint,text}' is null then
    raise exception 'A paid hint must return its text.';
  end if;

  v_result := public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-1');
  if (v_result ->> 'points_spent')::integer <> 0 then
    raise exception 'Revealing the same hint again must be free.';
  end if;

  v_result := public.reveal_challenge_hint('chal-web-padlock', 'hint-padlock-2');
  if (v_result ->> 'points_spent')::integer <> 20 then
    raise exception 'Second hint reveal must cost 20 XP, got %.', v_result ->> 'points_spent';
  end if;

  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 60 then
    raise exception 'XP after two hints is %, expected 60.', v_xp;
  end if;

  select count(*) into v_reveals from public.hint_reveals where user_id = auth.uid();
  if v_reveals <> 2 then
    raise exception 'Expected two hint reveal rows, got %.', v_reveals;
  end if;

  select count(*) into v_events from public.xp_events where user_id = auth.uid();
  if v_events <> 3 then
    raise exception 'Expected 3 XP events (solve + two hints), got %.', v_events;
  end if;

  -- The hint RPC returns every hint but only the paid text.
  select count(*) into v_hint_count
    from public.list_challenge_hints() h
   where h.challenge_id = 'chal-web-padlock';
  select count(*) filter (where hint_text is not null) into v_revealed_texts
    from public.list_challenge_hints() h
   where h.challenge_id = 'chal-web-padlock';
  if v_hint_count <> 2 then
    raise exception 'Expected two hints for chal-web-padlock, got %.', v_hint_count;
  end if;
  if v_revealed_texts <> 2 then
    raise exception 'Expected exactly 2 unlocked hint texts, got %.', v_revealed_texts;
  end if;

  -- Clients may read the evidence but never the answer columns.
  select payload into v_payload from public.challenges where id = 'chal-web-padlock';
  if v_payload is null then
    raise exception 'Challenge evidence must stay readable.';
  end if;

  begin
    select flag_hash into v_value from public.challenges where id = 'chal-web-padlock';
    raise exception 'Reading challenge flag hashes must be denied.';
  exception
    when insufficient_privilege then null;
  end;

  begin
    select accepted_flag_hashes::text into v_value from public.challenges where id = 'chal-web-padlock';
    raise exception 'Reading accepted flag hashes must be denied.';
  exception
    when insufficient_privilege then null;
  end;

  begin
    select explanation into v_value from public.challenges where id = 'chal-web-padlock';
    raise exception 'Reading challenge explanations must be denied.';
  exception
    when insufficient_privilege then null;
  end;

  begin
    select text into v_value from public.challenge_hints limit 1;
    raise exception 'Reading hint text directly must be denied.';
  exception
    when insufficient_privilege then null;
  end;
end
$$;

-- A second user must not inherit the first user's paid hints or solve.
set request.jwt.claim.sub = '99999999-9999-4999-8999-999999999999';

do $$
declare
  v_hint_count integer;
  v_revealed_texts integer;
  v_solves integer;
  v_reveals integer;
begin
  select count(*) into v_hint_count
    from public.list_challenge_hints() h
   where h.challenge_id = 'chal-web-padlock';
  select count(*) filter (where hint_text is not null) into v_revealed_texts
    from public.list_challenge_hints() h
   where h.challenge_id = 'chal-web-padlock';
  if v_hint_count <> 2 then
    raise exception 'Peer should still see the chal-web-padlock hints, got %.', v_hint_count;
  end if;
  if v_revealed_texts <> 0 then
    raise exception 'Peer must not see another user''s hint text, saw %.', v_revealed_texts;
  end if;

  select count(*) into v_solves from public.challenge_solves where user_id = auth.uid();
  if v_solves <> 0 then
    raise exception 'Peer must not inherit another user''s solves, got %.', v_solves;
  end if;

  select count(*) into v_reveals from public.hint_reveals where user_id = auth.uid();
  if v_reveals <> 0 then
    raise exception 'Peer must not inherit another user''s reveals, got %.', v_reveals;
  end if;
end
$$;
