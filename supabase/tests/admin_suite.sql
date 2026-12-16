-- CodeBro · M9/M14 verification: admin RPCs, audit log, content publish state,
-- and real user deletion.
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
    execute 'select * from public.admin_list_users(''M9'')';
    raise exception 'Admin user list must deny a non-admin.';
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

-- Admin learner list: open requests surface, search filters by display name and
-- progress totals come from published lessons.
set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

do $$
declare
  v_user record;
  v_rows integer;
  v_total integer;
begin
  select * into v_user from public.admin_list_users('M9 Student');
  if v_user.display_name <> 'M9 Student' then
    raise exception 'Admin user search must match the display name, got %.', v_user.display_name;
  end if;
  if v_user.deletion_requested_at is null or v_user.deletion_request_handled_at is not null then
    raise exception 'Admin user list must surface the open deletion request.';
  end if;

  select count(*) into v_total from public.lessons where is_published;
  if v_user.lessons_total <> v_total then
    raise exception 'Admin user list lessons_total must be %, got %.', v_total, v_user.lessons_total;
  end if;

  select count(*) into v_rows from public.admin_list_users('no-such-learner');
  if v_rows <> 0 then
    raise exception 'Admin user search must filter non-matches, got %.', v_rows;
  end if;

  select count(*) into v_rows from public.admin_list_users('');
  if v_rows < 2 then
    raise exception 'Admin user list must return every learner, got %.', v_rows;
  end if;
end
$$;

do $$
declare
  v_handled timestamptz;
  v_stats record;
  v_user record;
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

  select * into v_user from public.admin_list_users('M9 Student');
  if v_user.deletion_request_handled_at is null then
    raise exception 'Handled deletion requests must stop counting as open in the learner list.';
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

-- ---------------------------------------------------------------------------
-- Editors: non-admin denial on every content write, then admin validation.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
set role authenticated;

do $$
declare
  v_result jsonb;
begin
  begin
    select public.admin_save_module(
      'mod-m9-nope', 'path-everyday-safety', 'm9-nope', 'Nope', '', 'book-open', 9, 150, true
    ) into v_result;
    raise exception 'Module save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_quiz(
      'quiz-m9-nope', 'mod-phishing', null, 'm9-nope', 'Nope', '', 'module', null, 70, 100, true
    ) into v_result;
    raise exception 'Quiz save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_quiz_question(
      'q-m9-nope', 'quiz-phishing', 'true_false', 'Nope', null, null, 10, 'true'::jsonb, null, ''
    ) into v_result;
    raise exception 'Question save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_exercise(
      'ex-m9-nope', 'mod-phishing', 'm9-nope', 'Nope', 'javascript', 'Nope', '', '[]'::jsonb, 60, true
    ) into v_result;
    raise exception 'Exercise save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_challenge(
      'chal-m9-nope', 'm9-nope', 'Nope', 'phishing', 'beginner', 100, 'Nope',
      '{"type":"text","content":"nope"}'::jsonb, 'nope', '{}'::text[], '', 3, true
    ) into v_result;
    raise exception 'Challenge save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_save_badge('badge-m9-nope', 'm9-nope', 'Nope', '', 'award', true) into v_result;
    raise exception 'Badge save must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    select public.admin_set_published('lesson', 'les-phish-1', false) into v_result;
    raise exception 'Publish toggle must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  begin
    execute 'select * from public.admin_get_quiz_questions($1)' using 'quiz-phishing';
    raise exception 'Question read must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;
end
$$;

set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

-- Modules: order slots are unique inside a path.
do $$
declare
  v_result jsonb;
  v_rejected boolean := false;
begin
  select public.admin_save_module(
    'mod-m9-admin', 'path-everyday-safety', 'm9-admin-module', 'M9 Admin Module',
    'Created by the admin suite', 'book-open', 5, 150, true
  ) into v_result;

  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'Admin module create must keep the requested publish state.';
  end if;

  begin
    select public.admin_save_module(
      'mod-m9-dup', 'path-everyday-safety', 'm9-dup-module', 'M9 Dup Module',
      'Duplicate order', 'book-open', 5, 150, true
    ) into v_result;
    raise exception 'Module save must reject a duplicate order_index in the same path.';
  exception when unique_violation then
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Module save must reject a duplicate order_index in the same path.';
  end if;
end
$$;

-- Challenges: flags are hashed, never returned or audited, and required.
do $$
declare
  v_result jsonb;
  v_audit jsonb;
  v_rejected boolean := false;
begin
  select public.admin_save_challenge(
    'chal-m9-admin', 'm9-admin-challenge', 'M9 Admin Challenge', 'phishing', 'beginner',
    100, 'Enter the flag exactly.', '{"type":"text","content":"Inspect the header carefully."}'::jsonb,
    'm9-secret', array['m9-secret', 'm9 secret'], 'Because the suite says so.', 3, true
  ) into v_result;

  if v_result ? 'flag_hash' or v_result ? 'accepted_flag_hashes' then
    raise exception 'Challenge save must not return flag hashes.';
  end if;

  select "after" into v_audit from public.admin_get_audit_log(1);
  if v_audit::text like '%m9-secret%' then
    raise exception 'Challenge audit rows must not contain the flag.';
  end if;

  begin
    select public.admin_save_challenge(
      'chal-m9-noflag', 'm9-noflag', 'M9 No Flag', 'phishing', 'beginner',
      100, 'No flag.', '{"type":"text","content":"none"}'::jsonb,
      '', '{}'::text[], '', 3, true
    ) into v_result;
    raise exception 'Challenge save must require at least one accepted flag.';
  exception when others then
    if sqlerrm not like '%at least one accepted flag%' then
      raise;
    end if;
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'Challenge save must require at least one accepted flag.';
  end if;
end
$$;

-- Verify the stored representation as the database owner: a hash only, and the
-- old plaintext columns are gone.
reset role;

do $$
declare
  v_hash text;
  v_hashes text[];
begin
  select flag_hash, accepted_flag_hashes
    into v_hash, v_hashes
    from public.challenges
   where id = 'chal-m9-admin';

  if v_hash <> encode(sha256(convert_to('m9-secret', 'UTF8')), 'hex') then
    raise exception 'Challenge flag must be stored as a normalised SHA-256 hash.';
  end if;
  if not (encode(sha256(convert_to('m9 secret', 'UTF8')), 'hex') = any (v_hashes)) then
    raise exception 'Accepted flags must be stored as normalised hashes.';
  end if;
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'challenges'
       and column_name in ('flag', 'accepted_flags')
  ) then
    raise exception 'Challenge plaintext flag columns must be dropped.';
  end if;
end
$$;

set role authenticated;

set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
set role authenticated;

do $$
declare
  v_result jsonb;
begin
  select public.submit_challenge_flag('chal-m9-admin', 'M9 Secret') into v_result;
  if (v_result ->> 'correct')::boolean is not true then
    raise exception 'The hashed flag must accept a normalised correct answer.';
  end if;
end
$$;

set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

-- Quizzes: cannot publish without a question; answers are validated and only
-- readable through the admin RPC.
do $$
declare
  v_result jsonb;
  v_rows integer;
  v_rejected boolean := false;
begin
  select public.admin_save_quiz(
    'quiz-m9-admin', 'mod-phishing', null, 'm9-admin-quiz', 'M9 Admin Quiz',
    'Created by the admin suite', 'module', null, 70, 100, false
  ) into v_result;

  begin
    select public.admin_save_quiz(
      'quiz-m9-admin', 'mod-phishing', null, 'm9-admin-quiz', 'M9 Admin Quiz',
      'Created by the admin suite', 'module', null, 70, 100, true
    ) into v_result;
    raise exception 'A quiz without questions must not be published.';
  exception when others then
    if sqlerrm not like '%at least one question%' then
      raise;
    end if;
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'A quiz without questions must not be published.';
  end if;

  select public.admin_save_quiz_question(
    'q-m9-admin', 'quiz-m9-admin', 'multiple_choice', 'Pick the safe habit.',
    null, '["Reuse passwords","Use a password manager"]'::jsonb, 10,
    '"Use a password manager"'::jsonb, null, 'Managers keep unique passwords.'
  ) into v_result;

  begin
    select public.admin_save_quiz_question(
      'q-m9-bad', 'quiz-m9-admin', 'multiple_choice', 'Bad answer.',
      null, '["A","B"]'::jsonb, 10, '"C"'::jsonb, null, ''
    ) into v_result;
    raise exception 'A correct answer outside the options must be rejected.';
  exception when others then
    if sqlerrm not like '%match one of the options%' then
      raise;
    end if;
    v_rejected := true;
  end;

  if not v_rejected then
    raise exception 'A correct answer outside the options must be rejected.';
  end if;

  select count(*) into v_rows from public.admin_get_quiz_questions('quiz-m9-admin');
  if v_rows <> 1 then
    raise exception 'Admin question read must return the saved question, got %.', v_rows;
  end if;

  select public.admin_save_quiz(
    'quiz-m9-admin', 'mod-phishing', null, 'm9-admin-quiz', 'M9 Admin Quiz',
    'Created by the admin suite', 'module', null, 70, 100, true
  ) into v_result;

  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'A quiz with a question must publish.';
  end if;
end
$$;

-- Exercises and badges can be created and published.
do $$
declare
  v_result jsonb;
begin
  select public.admin_save_exercise(
    'ex-m9-admin', 'mod-phishing', 'm9-admin-exercise', 'M9 Admin Exercise',
    'javascript', 'Write a check.', 'const ok = true;', '["Keep it simple"]'::jsonb, 60, true
  ) into v_result;

  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'Admin exercise create must keep the requested publish state.';
  end if;

  select public.admin_save_badge(
    'badge-m9-admin', 'm9-admin-badge', 'M9 Admin Badge', 'Created by the suite', 'award', true
  ) into v_result;

  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'Admin badge create must keep the requested publish state.';
  end if;
end
$$;

-- Publish toggle is the soft-delete path and is audited.
do $$
declare
  v_result jsonb;
  v_action text;
begin
  select public.admin_set_published('lesson', 'les-m9-admin-1', false) into v_result;
  if (v_result ->> 'is_published') <> 'false' then
    raise exception 'Unpublishing a lesson must set is_published to false.';
  end if;

  select action into v_action from public.admin_get_audit_log(1);
  if v_action <> 'content_unpublished' then
    raise exception 'Unpublish must be audited as content_unpublished, got %.', v_action;
  end if;

  select public.admin_set_published('lesson', 'les-m9-admin-1', true) into v_result;
  if (v_result ->> 'is_published') <> 'true' then
    raise exception 'Republishing a lesson must set is_published to true.';
  end if;
end
$$;

-- Students cannot read quiz answers directly, even with a column filter.
set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
set role authenticated;

do $$
declare
  v_value jsonb;
begin
  begin
    select correct_answer into v_value from public.quiz_questions limit 1;
    raise exception 'Reading quiz answers must be denied.';
  exception when insufficient_privilege then null;
  end;
end
$$;

-- ---------------------------------------------------------------------------
-- content_version: every content write bumps the counter; clients cannot
-- read or write the backing table directly.
-- ---------------------------------------------------------------------------
set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
set role authenticated;

do $$
declare
  v_before bigint;
  v_after bigint;
  v_entity text;
  v_id text;
begin
  select public.content_version() into v_before;
  if v_before is null then
    raise exception 'content_version() must return a counter.';
  end if;

  for v_entity, v_id in
    select * from (values
      ('module', 'mod-m9-admin'),
      ('lesson', 'les-m9-admin-1'),
      ('quiz', 'quiz-m9-admin'),
      ('challenge', 'chal-m9-admin'),
      ('exercise', 'ex-m9-admin'),
      ('badge', 'badge-m9-admin')
    ) as entries(entity, id)
  loop
    select public.content_version() into v_before;
    perform public.admin_set_published(v_entity, v_id, false);
    select public.content_version() into v_after;

    if v_after <= v_before then
      raise exception 'Publishing % must bump content_version (before %, after %).',
        v_entity, v_before, v_after;
    end if;
  end loop;

  begin
    update public.content_versions set version = version + 1 where id = 1;
    raise exception 'Direct content_versions writes must be denied.';
  exception when insufficient_privilege then null;
  end;

  begin
    perform 1 from public.content_versions;
    raise exception 'Direct content_versions reads must be denied.';
  exception when insufficient_privilege then null;
  end;
end
$$;

-- ---------------------------------------------------------------------------
-- M14: real user deletion. Non-admins, self and admin targets are rejected;
-- a successful delete removes the auth user, cascades progress and audits it.
-- ---------------------------------------------------------------------------
reset role;

insert into auth.users (id, email, raw_user_meta_data) values
  (
    'a7a7a7a7-a7a7-4a7a-9a7a-a7a7a7a7a7a7',
    'm9-admin-2@example.com',
    '{"display_name": "M9 Admin Two", "skill_level": "beginner", "interests": ["Phishing defense"]}'::jsonb
  );

update public.profiles set is_admin = true
 where id = 'a7a7a7a7-a7a7-4a7a-9a7a-a7a7a7a7a7a7';

do $$
begin
  set request.jwt.claim.sub = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
  set role authenticated;

  begin
    perform public.admin_delete_user('f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7');
    raise exception 'User deletion must deny a non-admin.';
  exception when insufficient_privilege then null;
  end;

  set request.jwt.claim.sub = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7';
  set role authenticated;

  begin
    perform public.admin_delete_user('e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7');
    raise exception 'Admins must not delete themselves.';
  exception when others then
    if sqlerrm not like '%own account%' then
      raise;
    end if;
  end;

  begin
    perform public.admin_delete_user('a7a7a7a7-a7a7-4a7a-9a7a-a7a7a7a7a7a7');
    raise exception 'Admins must not delete other admins.';
  exception when others then
    if sqlerrm not like '%Admin accounts%' then
      raise;
    end if;
  end;

  perform public.admin_delete_user('f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7');
end
$$;

-- Assertions read auth.users directly, so run them as the table owner.
reset role;

do $$
begin
  if exists (select 1 from auth.users where id = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7') then
    raise exception 'User deletion must remove the auth user.';
  end if;
  if exists (select 1 from public.profiles where id = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7') then
    raise exception 'User deletion must cascade the profile.';
  end if;
  if exists (select 1 from public.xp_events where user_id = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7') then
    raise exception 'User deletion must cascade progress.';
  end if;
  if not exists (
    select 1 from public.admin_audit_log
     where action = 'user_deleted'
       and entity_id = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7'
       and admin_id = 'e7e7e7e7-e7e7-4e7e-9e7e-e7e7e7e7e7e7'
  ) then
    raise exception 'User deletion must write a user_deleted audit row.';
  end if;
end
$$;

reset role;
