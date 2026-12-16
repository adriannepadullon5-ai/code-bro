-- CodeBro · LIVE read-only verification (after m9 + m11 + m12 + m13).
-- ONE SELECT only — no INSERT/UPDATE/DELETE, no DDL, no temp tables, no
-- SET/RESET, no role changes. Safe to paste into the Supabase SQL Editor.
-- Every row is a check: ok must be true. The anon rows verify the M13 lockdown
-- that closed the signed-out correct_option_id / hint / XP / admin-RPC gap.
-- Signed-out clients need exactly one RPC: public.content_version().

select name, ok
  from (
    values
      -- M11: progress RPC -------------------------------------------------
      (
        'm11: get_progress() exists',
        to_regprocedure('public.get_progress()') is not null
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
        )
      ),
      (
        'm11: authenticated can execute get_progress()',
        has_function_privilege('authenticated', 'public.get_progress()', 'EXECUTE')
      ),

      -- M12: challenge answer types ---------------------------------------
      (
        'm12: challenges.answer_type is text NOT NULL',
        exists (
          select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'challenges'
             and column_name = 'answer_type'
             and udt_name = 'text' and is_nullable = 'NO'
        )
      ),
      (
        'm12: challenges.options is jsonb NOT NULL',
        exists (
          select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'challenges'
             and column_name = 'options'
             and udt_name = 'jsonb' and is_nullable = 'NO'
        )
      ),
      (
        'm12: challenges.correct_option_id is text NOT NULL',
        exists (
          select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'challenges'
             and column_name = 'correct_option_id'
             and udt_name = 'text' and is_nullable = 'NO'
        )
      ),
      (
        'm12: answer_type check constraint exists',
        exists (
          select 1 from pg_constraint
           where conname = 'challenges_answer_type_check'
             and conrelid = 'public.challenges'::regclass
        )
      ),
      (
        'm12: no unconverted challenge rows',
        (
          select count(*) from public.challenges
           where answer_type is null or options is null or correct_option_id is null
        ) = 0
      ),
      (
        'm12: submit_challenge_flag(text, text, date) exists',
        to_regprocedure('public.submit_challenge_flag(text, text, date)') is not null
      ),
      (
        'm12: authenticated can execute submit_challenge_flag',
        has_function_privilege(
          'authenticated', 'public.submit_challenge_flag(text, text, date)', 'EXECUTE'
        )
      ),
      (
        'm12: admin_save_challenge 16-argument overload exists',
        to_regprocedure(
          'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, jsonb, text, text, text[], text, integer, boolean)'
        ) is not null
      ),
      (
        'm12: admin_save_challenge 13-argument wrapper exists',
        to_regprocedure(
          'public.admin_save_challenge(text, text, text, text, text, integer, text, jsonb, text, text[], text, integer, boolean)'
        ) is not null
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
        )
      ),
      (
        'm12: hidden answer columns hidden from authenticated',
        not has_column_privilege('authenticated', 'public.challenges', 'correct_option_id', 'SELECT')
        and not has_column_privilege('authenticated', 'public.challenges', 'flag_hash', 'SELECT')
        and not has_column_privilege('authenticated', 'public.challenges', 'accepted_flag_hashes', 'SELECT')
        and not has_column_privilege('authenticated', 'public.challenges', 'explanation', 'SELECT')
      ),

      -- M13: anon lockdown -------------------------------------------------
      (
        'm13: anon has no privilege on any public table or view',
        not exists (
          select 1
            from pg_class c
            join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public'
             and c.relkind in ('r', 'p', 'v', 'f')
             and (
               has_table_privilege('anon', c.oid, 'SELECT')
               or has_table_privilege('anon', c.oid, 'INSERT')
               or has_table_privilege('anon', c.oid, 'UPDATE')
               or has_table_privilege('anon', c.oid, 'DELETE')
               or has_table_privilege('anon', c.oid, 'TRUNCATE')
               or has_table_privilege('anon', c.oid, 'REFERENCES')
               or has_table_privilege('anon', c.oid, 'TRIGGER')
             )
        )
      ),
      (
        'm13: anon has no column privilege anywhere in public',
        not exists (
          select 1
            from pg_attribute a
            join pg_class c on c.oid = a.attrelid
            join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public'
             and c.relkind in ('r', 'p', 'v', 'f')
             and a.attnum > 0 and not a.attisdropped
             and (
               has_column_privilege('anon', c.oid, a.attname, 'SELECT')
               or has_column_privilege('anon', c.oid, a.attname, 'INSERT')
               or has_column_privilege('anon', c.oid, a.attname, 'UPDATE')
               or has_column_privilege('anon', c.oid, a.attname, 'REFERENCES')
             )
        )
      ),
      (
        'm13: anon cannot execute any public function except content_version()',
        not exists (
          select 1
            from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and p.proname <> 'content_version'
             and has_function_privilege('anon', p.oid, 'EXECUTE')
        )
      ),
      (
        'm13: anon CAN execute content_version() (signed-out flow)',
        has_function_privilege('anon', 'public.content_version()', 'EXECUTE')
      ),
      (
        'm13: reported gap closed (challenges.correct_option_id hidden from anon)',
        not has_column_privilege('anon', 'public.challenges', 'correct_option_id', 'SELECT')
      ),
      (
        'm13: anon cannot read challenge answer/hash columns',
        not has_column_privilege('anon', 'public.challenges', 'flag_hash', 'SELECT')
        and not has_column_privilege('anon', 'public.challenges', 'accepted_flag_hashes', 'SELECT')
        and not has_column_privilege('anon', 'public.challenges', 'explanation', 'SELECT')
      ),
      (
        'm13: anon has no access to challenge_hints, xp_events or profiles',
        not has_table_privilege('anon', 'public.challenge_hints', 'SELECT')
        and not has_table_privilege('anon', 'public.xp_events', 'SELECT')
        and not has_table_privilege('anon', 'public.profiles', 'SELECT')
      ),
      (
        'm13: anon cannot call admin or grader RPCs',
        not has_function_privilege(
          'anon', 'public.submit_challenge_flag(text, text, date)', 'EXECUTE'
        )
        and not has_function_privilege('anon', 'public.get_progress()', 'EXECUTE')
        and not exists (
          select 1
            from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and p.proname in ('admin_save_challenge', 'admin_get_audit_log',
                               'request_account_deletion', 'check_quiz_answer')
             and has_function_privilege('anon', p.oid, 'EXECUTE')
        )
      ),

      -- Content sanity -----------------------------------------------------
      (
        'content: challenges are seeded (22 rows)',
        (select count(*) from public.challenges) = 22
      ),
      (
        'content: content_version counter exists',
        exists (select 1 from public.content_versions where id = 1)
      )
  ) as checks(name, ok)
 order by name;
