-- CodeBro · LIVE read-only verification (after m9 + m11 + m12).
-- SELECT only: no INSERT/UPDATE/DELETE, no DDL, no temp tables, no SET/RESET,
-- no role changes. Safe to paste into the Supabase SQL editor.
-- Section 1: every row must show ok = true.
-- Section 2: informational counts; nothing here modifies your project.

-- 1. Migration presence, signatures and grants.
with checks(check_name, ok, detail) as (
  values
    (
      'm11: get_progress() exists',
      to_regprocedure('public.get_progress()') is not null,
      'public.get_progress()'
    ),
    (
      'm11: get_progress() returns jsonb',
      exists (
        select 1
          from pg_proc p
          join pg_namespace n on n.oid = p.pronamespace
          join pg_type t on t.oid = p.prorettype
         where n.nspname = 'public'
           and p.proname = 'get_progress'
           and p.pronargs = 0
           and t.typname = 'jsonb'
      ),
      'jsonb'
    ),
    (
      'm11: authenticated can execute get_progress()',
      has_function_privilege('authenticated', 'public.get_progress()', 'EXECUTE'),
      'grant execute'
    ),
    (
      'm12: challenges.answer_type is text NOT NULL',
      exists (
        select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'challenges'
           and column_name = 'answer_type'
           and udt_name = 'text' and is_nullable = 'NO'
      ),
      'text NOT NULL'
    ),
    (
      'm12: challenges.options is jsonb NOT NULL',
      exists (
        select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'challenges'
           and column_name = 'options'
           and udt_name = 'jsonb' and is_nullable = 'NO'
      ),
      'jsonb NOT NULL'
    ),
    (
      'm12: challenges.correct_option_id is text NOT NULL',
      exists (
        select 1 from information_schema.columns
         where table_schema = 'public' and table_name = 'challenges'
           and column_name = 'correct_option_id'
           and udt_name = 'text' and is_nullable = 'NO'
      ),
      'text NOT NULL'
    ),
    (
      'm12: answer_type check constraint exists',
      exists (
        select 1 from pg_constraint
         where conname = 'challenges_answer_type_check'
           and conrelid = 'public.challenges'::regclass
      ),
      'challenges_answer_type_check'
    ),
    (
      'm12: no unconverted challenge rows',
      (
        select count(*) from public.challenges
         where answer_type is null or options is null or correct_option_id is null
      ) = 0,
      'all rows have answer metadata'
    ),
    (
      'm12: submit_challenge_flag(text, text, date) exists',
      to_regprocedure('public.submit_challenge_flag(text, text, date)') is not null,
      '3-argument signature'
    ),
    (
      'm12: authenticated can execute submit_challenge_flag',
      has_function_privilege(
        'authenticated', 'public.submit_challenge_flag(text, text, date)', 'EXECUTE'
      ),
      'grant execute'
    ),
    (
      'm12: admin_save_challenge 16-argument overload exists',
      to_regprocedure(
        'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, jsonb, text, text, text[], text, integer, boolean)'
      ) is not null,
      'new signature'
    ),
    (
      'm12: admin_save_challenge 13-argument wrapper exists',
      to_regprocedure(
        'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, text[], text, integer, boolean)'
      ) is not null,
      'legacy signature'
    ),
    (
      'm12: authenticated can execute both admin_save_challenge overloads',
      has_function_privilege(
        'authenticated',
        'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, jsonb, text, text, text[], text, integer, boolean)',
        'EXECUTE'
      )
      and has_function_privilege(
        'authenticated',
        'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, text[], text, integer, boolean)',
        'EXECUTE'
      ),
      'grant execute'
    ),
    (
      'm12: correct_option_id hidden from authenticated',
      not has_column_privilege('authenticated', 'public.challenges', 'correct_option_id', 'SELECT')
      and not has_table_privilege('authenticated', 'public.challenges', 'SELECT'),
      'column-level security'
    )
)
select check_name, ok, detail
  from checks
 order by check_name;

-- 2. Informational row counts (read-only).
select 'challenges' as thing, count(*) as n from public.challenges
union all select 'multiple_choice challenges', count(*) from public.challenges where answer_type = 'multiple_choice'
union all select 'true_false challenges', count(*) from public.challenges where answer_type = 'true_false'
union all select 'identification challenges', count(*) from public.challenges where answer_type = 'identification'
union all select 'challenge_hints', count(*) from public.challenge_hints
union all select 'profiles', count(*) from public.profiles
union all select 'challenge_solves', count(*) from public.challenge_solves
union all select 'challenge_attempts', count(*) from public.challenge_attempts
union all select 'hint_reveals', count(*) from public.hint_reveals
union all select 'lesson_completions', count(*) from public.lesson_completions
union all select 'xp_events', count(*) from public.xp_events
union all select 'user_badges', count(*) from public.user_badges
union all select 'content_version', version from public.content_versions
order by thing;
