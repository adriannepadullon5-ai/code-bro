-- CodeBro · M9 verification: admin RPCs, audit log, content publish state.
-- Run against a throwaway database after applying supabase/schema.sql and
-- supabase/seed.sql, with the auth stub from supabase/tests/stubs.sql (or the
-- local validation stub).

\set ON_ERROR_STOP on

delete from public.admin_audit_log;
delete from auth.users
 where id in ('e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7', 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7');

insert into auth.users (id, email, raw_user_meta_data) values
  (
    'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7',
    'm9-admin@example.com',
    '{"display_name": "M9 Admin", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  ),
  (
    'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7',
    'm9-student@example.com',
    '{"display_name": "M9 Student", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  );

update public.profiles set is_admin = true where id = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';

-- Start from a clean deletion queue so pending-review counts are deterministic.
update public.profiles
   set deletion_requested_at = null,
       deletion_request_handled_at = null;

-- ---------------------------------------------------------------------------
-- Non-admins are denied on every admin RPC (server-side enforcement).
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
set role authenticated;

do $$
declare
  v_result jsonb;
begin
  begin
    execute 'select * from public.admin_dashboard_stats()';
    raise exception 'Admin dashboard stats must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    execute 'select * from public.admin_get_audit_log(20)';
    raise exception 'Admin audit log read must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_lesson(
      'les-m9-nope', 'mod-phishing', 'm9-nope', 'Nope', 'Nope',
      '[]'::jsonb, 98, 5, 40, true
    ) into v_result;
    raise exception 'Admin lesson save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_handle_deletion_request('f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7') into v_result;
    raise exception 'Admin deletion handling must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;
end
$$;

-- ---------------------------------------------------------------------------
-- Admin flows: create draft, publish, ordering validation, audit rows.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

-- Admin creates a new draft lesson; the write must be audited.
do $$
declare
  v_result jsonb;
  v_stats record;
  v_rows integer;
begin
  select public.admin_save_lesson(
    'les-m9-admin-1', 'mod-phishing', 'm9-admin-lesson', 'M9 Admin Lesson',
    'Admin draft', '[]'::jsonb, 99, 5, 40, false
  ) into v_result;

  if (v_result ->> 'is_published') <> 'false' then
    raise exception 'Admin draft lesson must be created unpublished.';
  end if;

  select count(*) into v_rows from public.admin_get_audit_log(50);
  if v_rows <> 1 then
    raise exception 'Admin create must write exactly one audit row, got %.', v_rows;
  end if;

  select * into v_stats from public.admin_dashboard_stats();
  if v_stats.pending_reviews <> 1 then
    raise exception 'Pending reviews must count the one new draft, got %.', v_stats.pending_reviews;
  end if;
end
$$;

-- Admin publishes the lesson; the update must be audited and clear the draft.
do $$
declare
  v_result jsonb;
  v_stats record;
  v_action text;
begin
  select public.admin_save_lesson(
    'les-m9-admin-1', 'mod-phishing', 'm9-admin-lesson', 'M9 Admin Lesson',
    'Admin draft', '[]'::jsonb, 99, 5, 40, true
  ) into v_result;

  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'Admin publish must set is_published to true.';
  end if;

  select action into v_action from public.admin_get_audit_log(50);
  if v_action <> 'content_updated' then
    raise exception 'Admin update must write action content_updated, got %.', v_action;
  end if;

  select * into v_stats from public.admin_dashboard_stats();
  if v_stats.pending_reviews <> 0 then
    raise exception 'Pending reviews must drop back to 0 after publishing, got %.', v_stats.pending_reviews;
  end if;
end
$$;

-- Admin saves content with a duplicate order_index inside the same module must
-- be rejected (lessons order_index is unique within module).
do $$
declare
  v_result jsonb;
  v_rejected boolean := false;
begin
  begin
    select public.admin_save_lesson(
      'les-m9-admin-2', 'mod-phishing', 'm9-admin-lesson-2', 'M9 Dup Lesson',
      'Dup', '[]'::jsonb, 99, 5, 40, true
    ) into v_result;
    raise exception 'Admin save must reject a duplicate lesson order_index.';
  exception when unique_violation then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Admin save must reject a duplicate lesson order_index.';
  end if;
end
$$;

-- Student queues an account-deletion request; admin handles it; the pending
-- queue must reflect the change and the action must be audited.
set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
set role authenticated;

do $$
declare
  v_at timestamptz;
begin
  select public.request_account_deletion() into v_at;
end
$$;

set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

do $$
declare
  v_handled timestamptz;
  v_stats record;
  v_rows integer;
  v_action text;
begin
  select public.admin_handle_deletion_request('f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7') into v_handled;

  select count(*) into v_rows from public.admin_get_audit_log(50);
  if v_rows <> 3 then
    raise exception 'Expected three audit rows (lesson create, lesson update, deletion handling), got %.', v_rows;
  end if;

  select action into v_action from public.admin_get_audit_log(50);
  if v_action <> 'deletion_request_handled' then
    raise exception 'Admin deletion handling must write action deletion_request_handled, got %.', v_action;
  end if;

  select * into v_stats from public.admin_dashboard_stats();
  if v_stats.pending_reviews <> 0 then
    raise exception 'Pending reviews must be 0 after handling the deletion request, got %.', v_stats.pending_reviews;
  end if;
end
$$;

-- Admin content list: denial for non-admins, listing and draft filtering for admins.
do $$
declare
  v_entity text := 'module';
  v_status text := 'all';
  v_rows integer;
begin
  set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
  set role authenticated;

  begin
    execute 'select * from public.admin_list_content($1, $2)' using v_entity, v_status;
    raise exception 'Admin content list must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
  set role authenticated;

  select count(*) into v_rows from public.admin_list_content('module', 'all');
  if v_rows < 1 then
    raise exception 'Admin content list must return at least the seeded modules, got %.', v_rows;
  end if;

  select count(*) into v_rows from public.admin_list_content('module', 'draft');
  if v_rows <> 0 then
    raise exception 'Admin content list must filter drafts, got %.', v_rows;
  end if;
end
$$;
