-- CodeBro · LIVE read-only verification (after m9 + m11 + m12 + m13 + m14 + m15).
-- ONE SELECT only — no INSERT/UPDATE/DELETE, no DDL, no temp tables, no
-- SET/RESET, no role changes. Safe to paste into the Supabase SQL Editor.
-- Every row is a check; ok must be true for every row.

select name, ok
  from (
    values
      (
        'm15: get_leaderboard_overview(text,integer) exists',
        to_regprocedure('public.get_leaderboard_overview(text,integer)') is not null
      ),
      (
        'm15: get_leaderboard_overview returns jsonb',
        pg_get_function_result('public.get_leaderboard_overview(text,integer)'::regprocedure) = 'jsonb'
      ),
      (
        'm15: authenticated can execute get_leaderboard_overview',
        has_function_privilege('authenticated', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
      ),
      (
        'm15: anon cannot execute get_leaderboard_overview',
        not has_function_privilege('anon', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
      ),
      (
        'm15: public cannot execute get_leaderboard_overview',
        not has_function_privilege('public', 'public.get_leaderboard_overview(text,integer)', 'EXECUTE')
      ),
      (
        'm15: set_leaderboard_visibility(boolean) exists',
        to_regprocedure('public.set_leaderboard_visibility(boolean)') is not null
      ),
      (
        'm15: anon cannot execute set_leaderboard_visibility',
        not has_function_privilege('anon', 'public.set_leaderboard_visibility(boolean)', 'EXECUTE')
      ),
      (
        'm15: set_nickname(text) exists',
        to_regprocedure('public.set_nickname(text)') is not null
      ),
      (
        'm15: anon cannot execute set_nickname',
        not has_function_privilege('anon', 'public.set_nickname(text)', 'EXECUTE')
      ),
      (
        'm15: profiles.leaderboard_visible is boolean NOT NULL default true',
        exists (
          select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'profiles'
             and column_name = 'leaderboard_visible'
             and data_type = 'boolean'
             and is_nullable = 'NO'
             and column_default = 'true'
        )
      ),
      (
        'm15: profiles.nickname exists',
        exists (
          select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'profiles'
             and column_name = 'nickname'
        )
      ),
      (
        'm15: nickname uniqueness index exists',
        exists (
          select 1 from pg_indexes
           where schemaname = 'public' and tablename = 'profiles'
             and indexname = 'profiles_nickname_lower_key'
        )
      ),
      (
        'm15: xp_events window index exists',
        exists (
          select 1 from pg_indexes
           where schemaname = 'public' and tablename = 'xp_events'
             and indexname = 'xp_events_created_user_idx'
        )
      ),
      (
        'm15: protect_profile_fields trigger exists',
        exists (
          select 1 from pg_trigger
           where tgrelid = 'public.profiles'::regclass
             and tgname = 'protect_profile_fields'
             and not tgisinternal
        )
      ),
      (
        'm15: legacy get_leaderboard output unchanged',
        pg_get_function_result('public.get_leaderboard(text)'::regprocedure)
          = 'TABLE(rank integer, display_name text, initials text, xp integer, is_current_user boolean)'
      )
  ) as checks(name, ok)
 order by name;
