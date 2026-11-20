-- CodeBro · anon lockdown verification.
-- Run after schema.sql + seed.sql + the migration chain, with Supabase-style
-- default grants emulated by run-sql-tests.sh.
-- Proves anon has no table, column or function privilege in public except
-- content_version(), and that real reads as anon fail or return no rows.

\set ON_ERROR_STOP on

-- 1. Privileges are checked as the owner, not as anon.
do $$
declare
  v_rel record;
  v_att record;
  v_func record;
begin
  for v_rel in
    select c.oid, c.relname
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    if has_table_privilege('anon', v_rel.oid, 'SELECT')
       or has_table_privilege('anon', v_rel.oid, 'INSERT')
       or has_table_privilege('anon', v_rel.oid, 'UPDATE')
       or has_table_privilege('anon', v_rel.oid, 'DELETE')
       or has_table_privilege('anon', v_rel.oid, 'TRUNCATE')
       or has_table_privilege('anon', v_rel.oid, 'REFERENCES')
       or has_table_privilege('anon', v_rel.oid, 'TRIGGER') then
      raise exception 'anon retains a table privilege on public.%', v_rel.relname;
    end if;

    for v_att in
      select a.attname
        from pg_attribute a
       where a.attrelid = v_rel.oid and a.attnum > 0 and not a.attisdropped
    loop
      if has_column_privilege('anon', v_rel.oid, v_att.attname, 'SELECT')
         or has_column_privilege('anon', v_rel.oid, v_att.attname, 'INSERT')
         or has_column_privilege('anon', v_rel.oid, v_att.attname, 'UPDATE')
         or has_column_privilege('anon', v_rel.oid, v_att.attname, 'REFERENCES') then
        raise exception 'anon retains a column privilege on public.%.%',
          v_rel.relname, v_att.attname;
      end if;
    end loop;
  end loop;

  -- 2. Signed-in clients still cannot read the hidden challenge answers.
  for v_att in
    select a.attname
      from pg_attribute a
      join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'challenges'
       and a.attnum > 0 and not a.attisdropped
       and a.attname in ('correct_option_id', 'flag_hash',
                         'accepted_flag_hashes', 'explanation')
  loop
    if has_column_privilege('authenticated', 'public.challenges', v_att.attname, 'SELECT') then
      raise exception 'authenticated can read hidden challenge column %', v_att.attname;
    end if;
  end loop;

  -- 3. content_version() is the only public function callable signed out.
  for v_func in
    select p.oid, p.proname
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
  loop
    if v_func.proname = 'content_version' then
      if not has_function_privilege('anon', v_func.oid, 'EXECUTE') then
        raise exception 'anon lost execute on content_version()';
      end if;
    elsif has_function_privilege('anon', v_func.oid, 'EXECUTE') then
      raise exception 'anon can execute public.%()', v_func.proname;
    end if;
  end loop;
end $$;

-- 4. Real reads as anon must fail or return no rows.
set role anon;

do $$
declare
  v_rows boolean;
begin
  begin
    select exists (
      select 1 from public.challenges
       where correct_option_id is not null or flag_hash is not null
          or accepted_flag_hashes <> '{}'::text[]
          or explanation is not null
    ) into v_rows;
  exception when insufficient_privilege then v_rows := false; end;
  if coalesce(v_rows, false) then
    raise exception 'anon read challenge answer columns';
  end if;

  begin
    select exists (select 1 from public.challenge_hints) into v_rows;
  exception when insufficient_privilege then v_rows := false; end;
  if coalesce(v_rows, false) then
    raise exception 'anon read challenge hints';
  end if;

  begin
    select exists (select 1 from public.xp_events) into v_rows;
  exception when insufficient_privilege then v_rows := false; end;
  if coalesce(v_rows, false) then
    raise exception 'anon read xp events';
  end if;

  begin
    select exists (select 1 from public.profiles) into v_rows;
  exception when insufficient_privilege then v_rows := false; end;
  if coalesce(v_rows, false) then
    raise exception 'anon read profiles';
  end if;

  if public.content_version() is null then
    raise exception 'content_version() returned null for anon';
  end if;
end $$;

reset role;

-- 5. RLS policy audit (informational): policies that use (true) or that have
--    no explicit role. Every row is reviewed in the migration report.
select schemaname, tablename, policyname, roles, qual
  from pg_policies
 where schemaname = 'public'
   and (qual = 'true' or roles is null or 'public' = any (roles))
 order by tablename, policyname;

\echo 'PASS: supabase/tests/anon_lockdown.sql'
