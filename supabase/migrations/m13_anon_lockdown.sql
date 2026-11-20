-- CodeBro · M13 — anon lockdown
--
-- Supabase grants anon/authenticated broad default privileges in `public`.
-- That includes column-level SELECT on every column of every new table and
-- EXECUTE on every new function. On the live project this left anon able to
-- read public.challenges.correct_option_id (and hidden answer/hash columns),
-- challenge hints, xp_events, profiles, and to call admin RPCs signed out.
--
-- The signed-out welcome/auth flow needs exactly ONE public RPC:
--   public.content_version() — RootNavigator calls useContentVersionCheck()
--   on mount (and on foreground/reconnect), including while signed out, to
--   invalidate the offline content cache. See src/app/_layout.tsx and
--   src/hooks/use-content-version.ts. No signed-out flow reads a table.
--
-- This file is one self-contained script: paste it into the SQL Editor as-is.
-- Single transaction, no psql meta-commands, no temp tables, no session state,
-- idempotent. A failure rolls back every change.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m13_anon_lockdown.sql

begin;

-- ---------------------------------------------------------------------------
-- 1. Table-level privileges. REVOKE on all tables also covers views, foreign
--    tables and partitioned tables. PUBLIC is included because PostgreSQL
--    applies PUBLIC grants to anon too (a direct revoke alone is not enough).
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from public;
revoke all on all sequences in schema public from anon;
revoke all on all sequences in schema public from public;

-- ---------------------------------------------------------------------------
-- 2. Column-level privileges live in pg_attribute.attacl, which a table-level
--    REVOKE does NOT clear. Revoke every column of every public relation.
-- ---------------------------------------------------------------------------
do $$
declare
  v_rel record;
  v_col record;
begin
  for v_rel in
    select c.oid, c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r', 'p', 'v', 'f')
  loop
    for v_col in
      select a.attname
        from pg_attribute a
       where a.attrelid = v_rel.oid
         and a.attnum > 0
         and not a.attisdropped
    loop
      execute format(
        'revoke select, insert, update, references (%I) on public.%I from anon',
        v_col.attname, v_rel.relname
      );
      execute format(
        'revoke select, insert, update, references (%I) on public.%I from public',
        v_col.attname, v_rel.relname
      );
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Function privileges. PostgreSQL grants EXECUTE to PUBLIC by default and
--    Supabase also grants it to anon via default privileges, so revoke both.
--    Internal helpers are already revoked from public/anon/authenticated; this
--    is a blanket guarantee that covers new and overloaded functions too.
-- ---------------------------------------------------------------------------
revoke all on all functions in schema public from anon;
revoke all on all functions in schema public from public;

-- ---------------------------------------------------------------------------
-- 4. Restore the ONE RPC required signed out (see header).
-- ---------------------------------------------------------------------------
grant execute on function public.content_version() to anon;

-- ---------------------------------------------------------------------------
-- 5. Stop future objects in `public` from being granted back to anon by
--    Supabase-style default privileges. This is what makes the fix permanent.
--    Defaults for authenticated are deliberately left intact.
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on tables from public;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on sequences from public;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges in schema public revoke execute on functions from public;

commit;
