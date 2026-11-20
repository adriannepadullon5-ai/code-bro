-- CodeBro · Part 1 migration — single progress/profile read
-- Safe, idempotent delta for an existing M8 database after m9_admin.sql.
-- Re-running this file only replaces the same function and grant; it never
-- touches user data. The same definition is appended to supabase/schema.sql for
-- fresh installs. Apply order: m9_admin.sql → m11_progress.sql → m12_*.

-- One RPC feeds Home, Profile, Learn, Challenges, Streak and the header, so the
-- numbers cannot drift between screens. It is security definer and resolves
-- auth.uid() itself; every progress subquery is scoped to that user. Challenge
-- answers (flag hashes and the solved-only explanation) are stripped, and hint
-- text stays hidden until the learner has paid for the reveal.

-- One transaction: paste the whole file into the SQL Editor as a single script.
-- Any failure rolls back every change made by this migration.
begin;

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

commit;
