-- CodeBro M15 — leaderboard overview, privacy and nicknames.
-- Paste this whole file into the Supabase SQL Editor. It is one transaction,
-- self-contained, idempotent, and never updates or deletes user rows.
--
-- New functions get PUBLIC EXECUTE by default, so each one is explicitly
-- revoked from public/anon and granted to authenticated.

begin;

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
    raise exception 'Nickname must be 3 and 20 characters: letters, numbers, _ or -.';
  end if;

  if exists (
    select 1 from public.profiles p
     where p.id <> auth.uid()
       and lower(p.nickname) = lower(v_nickname)
  ) then
    raise exception 'Nickname is already taken.';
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

commit;
