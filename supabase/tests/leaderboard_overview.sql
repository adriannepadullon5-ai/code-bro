-- CodeBro · M15 verification: leaderboard overview contract, ranking rules,
-- exclusions, privacy, privilege isolation and the legacy RPC.
-- Run against a throwaway database after schema.sql, seed.sql and
-- migrations through m15. Uses the auth stub from tests/stubs.sql.

\set ON_ERROR_STOP on

-- This suite runs last and is fully self-contained: earlier suites leave
-- learners with XP behind, so clear them all. Deleting auth.users cascades
-- through profiles and every progress table, including xp_events.
delete from auth.users;

insert into auth.users (id, email, raw_user_meta_data)
select id, email, jsonb_build_object('display_name', display_name)
  from (values
    ('b1000000-0000-4000-8000-000000000001'::uuid, 'lb-one@example.com', 'LB One'),
    ('b1000000-0000-4000-8000-000000000002'::uuid, 'lb-me@example.com', 'LB Me'),
    ('b1000000-0000-4000-8000-000000000003'::uuid, 'lb-tie@example.com', 'LB Tie'),
    ('b1000000-0000-4000-8000-000000000004'::uuid, 'lb-past@example.com', 'LB Past'),
    ('b1000000-0000-4000-8000-000000000005'::uuid, 'lb-admin@example.com', 'LB Admin'),
    ('b1000000-0000-4000-8000-000000000006'::uuid, 'lb-hidden@example.com', 'LB Hidden'),
    ('b1000000-0000-4000-8000-000000000007'::uuid, 'lb-new@example.com', 'LB New'),
    ('b1000000-0000-4000-8000-000000000008'::uuid, 'lb-future@example.com', 'LB Future'),
    ('b1000000-0000-4000-8000-000000000009'::uuid, 'lb-inside@example.com', 'LB Inside'),
    ('b1000000-0000-4000-8000-000000000010'::uuid, 'lb-outside@example.com', 'LB Outside')
  ) as users(id, email, display_name);

update public.profiles set is_admin = true
 where id = 'b1000000-0000-4000-8000-000000000005';
update public.profiles set leaderboard_visible = false
 where id = 'b1000000-0000-4000-8000-000000000006';
update public.profiles
   set xp = case id
     when 'b1000000-0000-4000-8000-000000000001' then 1000
     when 'b1000000-0000-4000-8000-000000000002' then 700
     when 'b1000000-0000-4000-8000-000000000003' then 700
     when 'b1000000-0000-4000-8000-000000000004' then 600
     when 'b1000000-0000-4000-8000-000000000005' then 9999
     when 'b1000000-0000-4000-8000-000000000006' then 800
     when 'b1000000-0000-4000-8000-000000000007' then 10
     when 'b1000000-0000-4000-8000-000000000008' then 100
     when 'b1000000-0000-4000-8000-000000000009' then 30
     when 'b1000000-0000-4000-8000-000000000010' then 30
   end,
   level = 1
 where id::text like 'b1000000-%';

-- Weekly now: #1 500, caller 320 (earlier tie), tie 320, new 10, boundary 30.
-- Weekly past (now-14d, now-7d): past user 300, #1 100, tie 50, caller 20.
insert into public.xp_events (user_id, source, source_id, amount, created_at)
values
  ('b1000000-0000-4000-8000-000000000001', 'lesson', 'm15-now-1', 500, now() - interval '2 days'),
  ('b1000000-0000-4000-8000-000000000002', 'lesson', 'm15-now-2', 320, now() - interval '1 day'),
  ('b1000000-0000-4000-8000-000000000003', 'lesson', 'm15-now-3', 320, now() - interval '3 days'),
  ('b1000000-0000-4000-8000-000000000004', 'lesson', 'm15-now-4', 1, now() - interval '1 day'),
  ('b1000000-0000-4000-8000-000000000005', 'lesson', 'm15-now-5', 900, now() - interval '1 day'),
  ('b1000000-0000-4000-8000-000000000006', 'lesson', 'm15-now-6', 400, now() - interval '1 day'),
  ('b1000000-0000-4000-8000-000000000007', 'lesson', 'm15-now-7', 10, now() - interval '1 day'),
  ('b1000000-0000-4000-8000-000000000008', 'lesson', 'm15-future', 250, now() + interval '1 day'),
  ('b1000000-0000-4000-8000-000000000009', 'lesson', 'm15-inside', 30, now() - interval '7 days' + interval '1 second'),
  ('b1000000-0000-4000-8000-000000000010', 'lesson', 'm15-outside', 30, now() - interval '7 days' - interval '1 second'),
  ('b1000000-0000-4000-8000-000000000001', 'lesson', 'm15-past-1', 100, now() - interval '10 days'),
  ('b1000000-0000-4000-8000-000000000002', 'lesson', 'm15-past-2', 20, now() - interval '10 days'),
  ('b1000000-0000-4000-8000-000000000003', 'lesson', 'm15-past-3', 50, now() - interval '10 days'),
  ('b1000000-0000-4000-8000-000000000004', 'lesson', 'm15-past-4', 300, now() - interval '10 days'),
  ('b1000000-0000-4000-8000-000000000001', 'lesson', 'm15-old-1', 800, now() - interval '30 days'),
  ('b1000000-0000-4000-8000-000000000002', 'lesson', 'm15-old-2', 300, now() - interval '30 days'),
  ('b1000000-0000-4000-8000-000000000003', 'lesson', 'm15-old-3', 600, now() - interval '30 days'),
  ('b1000000-0000-4000-8000-000000000004', 'lesson', 'm15-old-4', 900, now() - interval '30 days');

set request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
set role authenticated;

do $$
declare
  v jsonb;
  v_keys text[];
  v_me_keys text[];
  v_entry_keys text[];
  v_first jsonb;
begin
  v := public.get_leaderboard_overview('weekly', 25);

  select array_agg(k order by k) into v_keys from jsonb_object_keys(v) as k;
  if v_keys <> array['entries','me','participants','period_end','period_start'] then
    raise exception 'top-level keys drifted: %', v_keys;
  end if;

  select array_agg(k order by k) into v_me_keys from jsonb_object_keys(v -> 'me') as k;
  if v_me_keys <> array['level','rank','rank_change','visible','xp','xp_to_next'] then
    raise exception 'me keys drifted: %', v_me_keys;
  end if;

  select array_agg(distinct k order by k) into v_entry_keys
    from jsonb_array_elements(v -> 'entries') as e, jsonb_object_keys(e) as k;
  if v_entry_keys <> array[
       'display_name','initials','is_current_user','level','rank','rank_change','xp'
     ] then
    raise exception 'entry keys drifted: %', v_entry_keys;
  end if;

  if (v ->> 'participants')::integer <> 6 then
    raise exception 'participants must exclude admins, hidden and zero-XP users; got %', v ->> 'participants';
  end if;

  if (v -> 'me' ->> 'rank')::integer <> 2
     or (v -> 'me' ->> 'xp')::integer <> 320
     or (v -> 'me' ->> 'xp_to_next')::integer <> 180
     or (v -> 'me' ->> 'rank_change')::integer <> 3
     or (v -> 'me' ->> 'visible')::boolean is not true then
    raise exception 'me block is wrong: %', v -> 'me';
  end if;

  select e into v_first from jsonb_array_elements(v -> 'entries') as e limit 1;
  if (v_first ->> 'rank')::integer <> 1
     or (v_first ->> 'display_name') not like 'Learner-%' then
    raise exception 'rank 1 must be first with a generated nickname: %', v_first;
  end if;

  -- No email fragment is ever exposed.
  if v::text like '%@example.com%' then
    raise exception 'a private email leaked into the overview payload';
  end if;
end
$$;

do $$
declare
  v jsonb;
  v_names text[];
  v_baseline text[];
  i integer;
begin
  -- Competition ranking with ties: rank 2 appears twice, rank 4 follows.
  v := public.get_leaderboard_overview('weekly', 25);
  if (select count(*) from jsonb_array_elements(v -> 'entries') as e
       where (e ->> 'rank')::integer = 2) <> 2 then
    raise exception 'competition ranking must show two rank-2 entries';
  end if;

  -- Repeated calls must never flicker tie order.
  for i in 1..5 loop
    v := public.get_leaderboard_overview('weekly', 25);
    select array_agg(e ->> 'display_name' order by ord)
      into v_names
      from jsonb_array_elements(v -> 'entries') with ordinality as t(e, ord);
    if i = 1 then
      v_baseline := v_names;
    elsif v_names is distinct from v_baseline then
      raise exception 'tie order flickered: % vs %', v_baseline, v_names;
    end if;
  end loop;

  -- Future-dated events are excluded: 250 XP at now()+1d cannot rank #1.
  v := public.get_leaderboard_overview('weekly', 25);
  if exists (
    select 1 from jsonb_array_elements(v -> 'entries') as e
     where (e ->> 'xp')::integer = 250
  ) then
    raise exception 'future-dated XP leaked into the weekly ranking';
  end if;

  -- Window boundary: +1s inside is included, -1s outside is not.
  if not exists (
    select 1 from jsonb_array_elements(v -> 'entries') as e
     where (e ->> 'xp')::integer = 30
  ) then
    raise exception 'event inside the 7-day window was excluded';
  end if;
end
$$;

do $$
declare
  v jsonb;
begin
  -- all-time uses profile XP; admin and hidden users are excluded.
  v := public.get_leaderboard_overview('all_time', 25);
  if (v -> 'me' ->> 'xp')::integer <> 700
     or (v -> 'me' ->> 'rank')::integer <> 2
     or (v -> 'me' ->> 'rank_change')::integer <> 2 then
    raise exception 'all-time me block is wrong: %', v -> 'me';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v -> 'entries') as e
     where (e ->> 'display_name') like '%Admin%'
        or (e ->> 'display_name') like '%Hidden%'
  ) then
    raise exception 'admin or hidden user appeared in all-time entries: %', v -> 'entries';
  end if;
  if (v ->> 'participants')::integer <> 8 then
    raise exception 'all-time participants must exclude admin and hidden users; got %', v ->> 'participants';
  end if;
end
$$;

do $$
declare
  v jsonb;
begin
  -- Use the top learner so the around-me window is empty and the top-N clamp
  -- can be asserted exactly.
  set request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000001';

  -- p_limit clamp: 0 and negative become 1; huge values do not error.
  v := public.get_leaderboard_overview('weekly', 0);
  if jsonb_array_length(v -> 'entries') <> 1 then
    raise exception 'p_limit=0 must clamp to 1';
  end if;
  v := public.get_leaderboard_overview('weekly', -5);
  if jsonb_array_length(v -> 'entries') <> 1 then
    raise exception 'negative p_limit must clamp to 1';
  end if;
  v := public.get_leaderboard_overview('weekly', 999);
  if jsonb_array_length(v -> 'entries') > 50 then
    raise exception 'p_limit must never exceed 50';
  end if;

  set request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
end
$$;

do $$
declare
  v jsonb;
  v_hidden_before boolean;
begin
  select leaderboard_visible into v_hidden_before
    from public.profiles
   where id = 'b1000000-0000-4000-8000-000000000004';

  perform public.set_leaderboard_visibility(false);

  if exists (select 1 from public.profiles
              where id = 'b1000000-0000-4000-8000-000000000004'
                and leaderboard_visible is distinct from v_hidden_before) then
    raise exception 'set_leaderboard_visibility changed another user';
  end if;
  if exists (select 1 from public.profiles
              where id = auth.uid() and leaderboard_visible is not false) then
    raise exception 'set_leaderboard_visibility did not update the caller';
  end if;

  v := public.get_leaderboard_overview('weekly', 25);
  if (v -> 'me' ->> 'visible')::boolean is not false
     or (v -> 'me' ->> 'rank') is null then
    raise exception 'hidden caller must still see their own rank with visible=false';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v -> 'entries') as e
     where e ->> 'is_current_user' = 'true'
  ) then
    raise exception 'hidden caller appeared in the public entries';
  end if;

  perform public.set_leaderboard_visibility(true);
end
$$;

do $$
declare
  v jsonb;
begin
  -- Nickname RPC: validated, unique, and used for the public display name.
  perform public.set_nickname('MeNick');
  v := public.get_leaderboard_overview('weekly', 25);
  if not exists (
    select 1 from jsonb_array_elements(v -> 'entries') as e
     where e ->> 'is_current_user' = 'true' and e ->> 'display_name' = 'MeNick'
  ) then
    raise exception 'nickname was not used as the public display name';
  end if;

  if not exists (
    select 1 from public.profiles
     where id = auth.uid() and nickname = 'MeNick'
  ) then
    raise exception 'nickname was not persisted';
  end if;

  begin
    perform public.set_nickname('x');
    raise exception 'short nickname was accepted';
  exception
    when others then
      if sqlerrm not like '%3 and 20%' then
        raise;
      end if;
  end;
end
$$;

-- Push the caller outside the top three to exercise the around-me window.
-- Fixture setup needs the owner role again after the RPC checks above.
reset role;

insert into auth.users (id, email, raw_user_meta_data)
select ('b1000000-0000-5000-8000-' || lpad(i::text, 12, '0'))::uuid,
       'lb-extra-' || i || '@example.com',
       jsonb_build_object('display_name', 'Extra ' || i)
  from generate_series(1, 25) as i;

update public.profiles p set xp = 1000 + s.i
  from generate_series(1, 25) as s(i)
 where p.id = ('b1000000-0000-5000-8000-' || lpad(s.i::text, 12, '0'))::uuid;

insert into public.xp_events (user_id, source, source_id, amount, created_at)
select ('b1000000-0000-5000-8000-' || lpad(i::text, 12, '0'))::uuid,
       'lesson', 'm15-extra-' || i, 1000 + i, now() - interval '1 day'
  from generate_series(1, 25) as i;

do $$
declare
  v jsonb;
begin
  v := public.get_leaderboard_overview('weekly', 3);
  if (v -> 'me' ->> 'rank')::integer <= 3 then
    raise exception 'fixture must place the caller outside the top three';
  end if;
  if jsonb_array_length(v -> 'entries') <= 3 then
    raise exception 'caller outside top N must get an around-me window';
  end if;
  if not (v -> 'entries') @> '[{"is_current_user": true}]'::jsonb then
    raise exception 'around-me window omitted the caller';
  end if;
end
$$;

-- A brand-new user has no events and no rank.
set request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000007';
do $$
declare
  v jsonb;
begin
  v := public.get_leaderboard_overview('weekly', 25);
  if (v -> 'me' ->> 'xp')::integer <> 10
     or (v -> 'me' ->> 'rank_change') is not null then
    raise exception 'new participant must have no rank_change: %', v -> 'me';
  end if;
end
$$;

-- A user with no XP at all is unranked but still receives a me block.
insert into auth.users (id, email, raw_user_meta_data)
values ('b1000000-0000-4000-8000-000000000011', 'lb-zero@example.com', '{"display_name": "LB Zero"}');
set request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000011';
do $$
declare
  v jsonb;
begin
  v := public.get_leaderboard_overview('weekly', 25);
  if (v -> 'me' ->> 'rank') is not null
     or (v -> 'me' ->> 'xp')::integer <> 0
     or (v -> 'me' ->> 'xp_to_next') is not null then
    raise exception 'zero-XP caller must be unranked but present: %', v -> 'me';
  end if;
end
$$;

reset role;

do $$
begin
  if pg_get_function_result('public.get_leaderboard(text)'::regprocedure)
     <> 'TABLE(rank integer, display_name text, initials text, xp integer, is_current_user boolean)' then
    raise exception 'legacy get_leaderboard output changed';
  end if;
  if has_function_privilege('anon', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
     or has_function_privilege('public', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
     or has_function_privilege('anon', 'public.set_leaderboard_visibility(boolean)', 'EXECUTE')
     or has_function_privilege('anon', 'public.set_nickname(text)', 'EXECUTE') then
    raise exception 'new functions must not be executable by anon or public';
  end if;
  if not has_function_privilege('authenticated', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.set_leaderboard_visibility(boolean)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.set_nickname(text)', 'EXECUTE') then
    raise exception 'new functions must be executable by authenticated';
  end if;
  if not exists (
    select 1 from pg_indexes
     where schemaname = 'public' and tablename = 'xp_events'
       and indexdef like '%created_at%' and indexdef like '%user_id%'
  ) then
    raise exception 'missing xp_events window index';
  end if;
end
$$;

set role anon;
do $$
begin
  begin
    perform public.get_leaderboard_overview('weekly', 25);
    raise exception 'anon executed get_leaderboard_overview';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.set_leaderboard_visibility(false);
    raise exception 'anon executed set_leaderboard_visibility';
  exception
    when insufficient_privilege then null;
  end;
  begin
    perform public.set_nickname('Anon Nick');
    raise exception 'anon executed set_nickname';
  exception
    when insufficient_privilege then null;
  end;
end
$$;
reset role;
