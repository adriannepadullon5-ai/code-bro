#!/usr/bin/env bash
# CodeBro SQL verification runner.
#
# Creates a throwaway PostgreSQL 18 cluster under /tmp, then:
#   1. lints every migration (no psql meta-commands, no pg_temp),
#   2. replays the migration chain against the last pre-M12 baseline and the
#      current fresh-install schema, each migration twice,
#   3. asserts a populated user's rows/XP are untouched by m11 + m12,
#   4. applies each migration one statement per fresh connection, proving the
#      files do not depend on session state,
#   5. runs every SQL suite on both databases.
# The cluster is stopped and deleted on exit.
#
#   bash supabase/tests/run-sql-tests.sh
#
# BASE_REF overrides the pre-M12 baseline commit (default: 4dc502c).
# Runs unprivileged and touches no system files; invoke with `bash`.
set -Eeuo pipefail

PGBIN=/usr/lib/postgresql/18/bin
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE_REF="${BASE_REF:-4dc502c}"
PORT="${SQL_TEST_PORT:-55439}"
WORK="$(mktemp -d /tmp/opencode/codebro-sql.XXXXXX)"
DATA="$WORK/data"
SOCK="$WORK/sock"
SERVERLOG="$WORK/server.log"
CURRENT_DB=postgres
FAILURES=0
CHECK_N=0

mkdir -p "$DATA" "$SOCK"

cleanup() {
  local status=$?
  trap - EXIT
  if [ "$status" -ne 0 ] && [ -f "$SERVERLOG" ]; then
    printf 'PostgreSQL server log tail:\n' >&2
    tail -80 "$SERVERLOG" >&2 || true
  fi
  if [ -f "$DATA/postmaster.pid" ]; then
    "$PGBIN/pg_ctl" -D "$DATA" -m immediate -w stop >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK"
  printf 'CLUSTER_STOPPED_AND_DELETED=%s\n' "$WORK"
  exit "$status"
}
trap cleanup EXIT

run_psql() {
  "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -d "$CURRENT_DB" "$@"
}

load_git_file() {
  local ref=$1 file=$2
  git -C "$ROOT" show "$ref:$file" | run_psql -f -
}

load_local_file() {
  run_psql -f "$ROOT/$1"
}

# Supabase grants anon/authenticated broad defaults in public. Reproduce them
# before schema.sql so privilege bugs are visible instead of hidden by a bare
# local cluster. The function default privileges matter as much as the table
# ones: without them no function would be executable by anon at all.
supabase_grants() {
  CURRENT_DB="$1"
  run_psql <<'SQL' >/dev/null
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
SQL
}

sql_scalar() {
  local db=$1 sql=$2
  CURRENT_DB=$db
  "$PGBIN/psql" -X -t -A -q -v ON_ERROR_STOP=1 -d "$CURRENT_DB" -c "$sql" | tr -d '\n'
}

# Every file result is printed as PASS/FAIL; failures are accumulated, not fatal,
# so one run reports everything.
check() {
  local db=$1 label=$2
  shift 2
  CHECK_N=$((CHECK_N + 1))
  CURRENT_DB=$db
  local log="$WORK/check-$CHECK_N.log"
  if "$@" >"$log" 2>&1; then
    printf 'PASS  %-12s %s\n' "$db" "$label"
  else
    printf 'FAIL  %-12s %s\n' "$db" "$label"
    sed 's/^/      /' "$log" | head -25
    FAILURES=$((FAILURES + 1))
  fi
}

lint_migrations() {
  local file hits problems
  for file in "$ROOT"/supabase/migrations/*.sql; do
    problems=''
    if hits=$(grep -nE '^[[:space:]]*\\|pg_temp' "$file"); then
      printf '%s\n' "$hits" | sed 's/^/      /'
      problems='psql meta-command or pg_temp'
    fi
    if ! grep -qiE '^[[:space:]]*begin[[:space:]]*;' "$file" \
       || ! grep -qiE '^[[:space:]]*commit[[:space:]]*;' "$file"; then
      problems="$problems; missing begin/commit wrapper"
    fi
    if [ -n "$problems" ]; then
      printf 'FAIL  %-12s %s (%s)\n' lint "$(basename "$file")" "${problems#; }"
      FAILURES=$((FAILURES + 1))
    else
      printf 'PASS  %-12s %s\n' lint "$(basename "$file")"
    fi
  done
}

# A deliberate error just before COMMIT must roll back the whole migration.
rollback_check() {
  local broken="$WORK/m12-broken.sql"
  local cols
  python3 - "$ROOT/supabase/migrations/m12_challenge_types.sql" "$broken" <<'PY'
import sys
source, destination = sys.argv[1], sys.argv[2]
text = open(source, encoding="utf-8").read()
position = text.rfind("commit;")
if position < 0:
    raise SystemExit("no commit; found in migration")
open(destination, "w", encoding="utf-8").write(
    text[:position] + "select 1 / 0;\n" + text[position:]
)
PY
  CURRENT_DB=rollback
  if run_psql -f "$broken" >"$WORK/rollback.err" 2>&1; then
    printf 'FAIL  %-12s %s\n' rollback 'broken migration unexpectedly succeeded'
    FAILURES=$((FAILURES + 1))
  else
    printf 'PASS  %-12s %s\n' rollback 'broken migration raised an error'
  fi
  cols=$(sql_scalar rollback "select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'challenges' and column_name = 'answer_type'")
  if [ "$cols" = '0' ]; then
    printf 'PASS  %-12s %s\n' rollback 'all m12 changes rolled back (answer_type absent)'
  else
    printf 'FAIL  %-12s %s\n' rollback 'partial m12 changes survived the error'
    FAILURES=$((FAILURES + 1))
  fi
}

# Replay one migration with a brand-new psql process for every top-level
# statement. The transaction wrapper is stripped by the splitter because a
# transaction inherently spans statements on one connection; the normal runs
# above exercise the wrapper itself. Leftover temp tables or session SETs fail
# here with the same 42P01 the SQL Editor reported.
session_check() {
  local migration=$1 db=$2
  local file="$ROOT/supabase/migrations/$migration"
  local chunks="$WORK/${migration%.sql}.chunks"
  local err="$WORK/${migration%.sql}.session.err"
  local stmt idx=0

  CURRENT_DB=$db
  python3 "$ROOT/supabase/tests/split-sql.py" --strip-transaction "$file" >"$chunks"
  while IFS= read -r -d $'\x1e' stmt; do
    if [ -z "${stmt//[[:space:]]/}" ]; then
      continue
    fi
    idx=$((idx + 1))
    if printf '%s\n' "$stmt" | run_psql -f - >/dev/null 2>"$err"; then
      :
    else
      printf 'FAIL  %-12s %s statement %d\n' session "$migration" "$idx"
      sed 's/^/      /' "$err" | head -25
      FAILURES=$((FAILURES + 1))
      return 1
    fi
  done <"$chunks"
  printf 'PASS  %-12s %s (%d statements, fresh connection each)\n' session "$migration" "$idx"
}

"$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust --no-instructions >/dev/null
"$PGBIN/pg_ctl" -D "$DATA" -o "-k $SOCK -h '' -p $PORT" -l "$SERVERLOG" -w start >/dev/null
export PGHOST="$SOCK" PGPORT="$PORT" PGUSER=postgres

for db in baseline fresh userdata session rollback; do
  run_psql -d postgres -c "create database $db" >/dev/null
done

echo '--- LINT: migrations must be pasteable into the SQL Editor ---'
lint_migrations

echo '--- SCENARIO A: last M9 baseline, each migration applied twice ---'
check baseline 'stubs.sql (baseline)' load_git_file "$BASE_REF" supabase/tests/stubs.sql
supabase_grants baseline
check baseline 'schema.sql (baseline)' load_git_file "$BASE_REF" supabase/schema.sql
check baseline 'seed.sql (baseline)' load_git_file "$BASE_REF" supabase/seed.sql
for migration in m9_admin.sql m11_progress.sql m12_challenge_types.sql m13_anon_lockdown.sql m14_user_deletion.sql m15_leaderboard.sql m16_programming.sql m17_programming_unlock.sql; do
  for pass in 1 2; do
    check baseline "$migration pass $pass" load_local_file "supabase/migrations/$migration"
  done
done

echo '--- SCENARIO B: fresh current schema + seed ---'
check fresh 'stubs.sql' load_local_file supabase/tests/stubs.sql
supabase_grants fresh
check fresh 'schema.sql' load_local_file supabase/schema.sql
check fresh 'seed.sql' load_local_file supabase/seed.sql
for migration in m12_challenge_types.sql m13_anon_lockdown.sql m14_user_deletion.sql m15_leaderboard.sql m16_programming.sql m17_programming_unlock.sql; do
  for pass in 1 2; do
    check fresh "$migration pass $pass" load_local_file "supabase/migrations/$migration"
  done
done

echo '--- SCENARIO C: populated user, then m11 + m12 twice ---'
check userdata 'stubs.sql (baseline)' load_git_file "$BASE_REF" supabase/tests/stubs.sql
supabase_grants userdata
check userdata 'schema.sql (baseline)' load_git_file "$BASE_REF" supabase/schema.sql
check userdata 'seed.sql (baseline)' load_git_file "$BASE_REF" supabase/seed.sql
for pass in 1 2; do
  check userdata "m9_admin.sql pass $pass" load_local_file supabase/migrations/m9_admin.sql
done

CURRENT_DB=userdata
run_psql <<'SQL' >/dev/null
insert into auth.users (id, email)
values ('c3333333-3333-4333-8333-333333333333', 'migration@example.test');
-- auth.users insert already creates the profile through handle_new_user().
update public.profiles
   set display_name = 'Migration Test', xp = 1250, level = 3
 where id = 'c3333333-3333-4333-8333-333333333333';
insert into public.lesson_completions (user_id, lesson_id)
values ('c3333333-3333-4333-8333-333333333333', 'les-phish-1');
insert into public.challenge_solves (user_id, challenge_id, points_awarded)
values ('c3333333-3333-4333-8333-333333333333', 'chal-phish-invoice', 100);
insert into public.hint_reveals (user_id, challenge_id, hint_id, points_spent)
values
  ('c3333333-3333-4333-8333-333333333333', 'chal-phish-invoice', 'hint-invoice-1', 10),
  ('c3333333-3333-4333-8333-333333333333', 'chal-phish-invoice', 'hint-invoice-2', 20);
insert into public.xp_events (user_id, source, source_id, amount)
values
  ('c3333333-3333-4333-8333-333333333333', 'lesson', 'les-phish-1', 50),
  ('c3333333-3333-4333-8333-333333333333', 'challenge', 'chal-phish-invoice', 100),
  ('c3333333-3333-4333-8333-333333333333', 'badge', 'badge-first-catch', 25);
SQL
printf 'PASS  %-12s %s\n' userdata 'fixture rows inserted'

USERDATA_SQL="select jsonb_build_object(
  'xp', (select xp from public.profiles where id = 'c3333333-3333-4333-8333-333333333333'),
  'level', (select level from public.profiles where id = 'c3333333-3333-4333-8333-333333333333'),
  'lesson_completions', (select count(*) from public.lesson_completions where user_id = 'c3333333-3333-4333-8333-333333333333'),
  'challenge_solves', (select count(*) from public.challenge_solves where user_id = 'c3333333-3333-4333-8333-333333333333'),
  'hint_reveals', (select count(*) from public.hint_reveals where user_id = 'c3333333-3333-4333-8333-333333333333'),
  'xp_events', (select count(*) from public.xp_events where user_id = 'c3333333-3333-4333-8333-333333333333'),
  'xp_event_sum', (select coalesce(sum(amount), 0) from public.xp_events where user_id = 'c3333333-3333-4333-8333-333333333333'),
  'user_badges', (select count(*) from public.user_badges where user_id = 'c3333333-3333-4333-8333-333333333333')
)::text"
# content_version is expected to bump on the FIRST m12 application; the
# second application must be a complete no-op, including that counter.
STATE_SQL="select jsonb_build_object(
  'user_rows', ($USERDATA_SQL),
  'content_version', (select version from public.content_versions limit 1),
  'challenge_rows', (select count(*) from public.challenges)
)::text"

USER_BEFORE=$(sql_scalar userdata "$USERDATA_SQL")
printf 'USER_BEFORE %s\n' "$USER_BEFORE"
check userdata 'm11_progress.sql pass 1' load_local_file supabase/migrations/m11_progress.sql
check userdata 'm12_challenge_types.sql pass 1' load_local_file supabase/migrations/m12_challenge_types.sql
check userdata 'm13_anon_lockdown.sql pass 1' load_local_file supabase/migrations/m13_anon_lockdown.sql
check userdata 'm14_user_deletion.sql pass 1' load_local_file supabase/migrations/m14_user_deletion.sql
check userdata 'm15_leaderboard.sql pass 1' load_local_file supabase/migrations/m15_leaderboard.sql
check userdata 'm17_programming_unlock.sql pass 1' load_local_file supabase/migrations/m17_programming_unlock.sql
STATE_AFTER_FIRST=$(sql_scalar userdata "$STATE_SQL")
printf 'STATE_AFTER_FIRST  %s\n' "$STATE_AFTER_FIRST"
check userdata 'm11_progress.sql pass 2' load_local_file supabase/migrations/m11_progress.sql
check userdata 'm12_challenge_types.sql pass 2' load_local_file supabase/migrations/m12_challenge_types.sql
check userdata 'm13_anon_lockdown.sql pass 2' load_local_file supabase/migrations/m13_anon_lockdown.sql
check userdata 'm14_user_deletion.sql pass 2' load_local_file supabase/migrations/m14_user_deletion.sql
check userdata 'm15_leaderboard.sql pass 2' load_local_file supabase/migrations/m15_leaderboard.sql
check userdata 'm17_programming_unlock.sql pass 2' load_local_file supabase/migrations/m17_programming_unlock.sql
USER_AFTER=$(sql_scalar userdata "$USERDATA_SQL")
STATE_AFTER_SECOND=$(sql_scalar userdata "$STATE_SQL")
printf 'STATE_AFTER_SECOND %s\n' "$STATE_AFTER_SECOND"
if [ "$USER_BEFORE" = "$USER_AFTER" ]; then
  printf 'PASS  %-12s %s\n' userdata 'user rows and XP unchanged after both passes'
else
  printf 'FAIL  %-12s %s\n' userdata 'user rows or XP changed'
  FAILURES=$((FAILURES + 1))
fi
if [ "$STATE_AFTER_FIRST" = "$STATE_AFTER_SECOND" ]; then
  printf 'PASS  %-12s %s\n' userdata 'second pass changed nothing (incl. content_version)'
else
  printf 'FAIL  %-12s %s\n' userdata 'second pass changed state'
  FAILURES=$((FAILURES + 1))
fi

echo '--- SCENARIO D: each migration, one statement per fresh connection ---'
check session 'stubs.sql (baseline)' load_git_file "$BASE_REF" supabase/tests/stubs.sql
supabase_grants session
check session 'schema.sql (baseline)' load_git_file "$BASE_REF" supabase/schema.sql
check session 'seed.sql (baseline)' load_git_file "$BASE_REF" supabase/seed.sql
session_check m9_admin.sql session || true
session_check m11_progress.sql session || true
session_check m12_challenge_types.sql session || true
session_check m12_challenge_types.sql session || true
session_check m13_anon_lockdown.sql session || true
session_check m13_anon_lockdown.sql session || true
session_check m14_user_deletion.sql session || true
session_check m14_user_deletion.sql session || true
session_check m15_leaderboard.sql session || true
session_check m15_leaderboard.sql session || true
session_check m16_programming.sql session || true
session_check m16_programming.sql session || true
session_check m17_programming_unlock.sql session || true
session_check m17_programming_unlock.sql session || true

echo '--- ROLLBACK: a failure mid-migration leaves no partial changes ---'
check rollback 'stubs.sql (baseline)' load_git_file "$BASE_REF" supabase/tests/stubs.sql
supabase_grants rollback
check rollback 'schema.sql (baseline)' load_git_file "$BASE_REF" supabase/schema.sql
check rollback 'seed.sql (baseline)' load_git_file "$BASE_REF" supabase/seed.sql
check rollback 'm9_admin.sql' load_local_file supabase/migrations/m9_admin.sql
check rollback 'm11_progress.sql' load_local_file supabase/migrations/m11_progress.sql
rollback_check

echo '--- SQL suites on baseline and fresh ---'
SUITES=(
  anon_lockdown.sql
  challenge_types.sql
  challenge_flag.sql
  complete_lesson_idempotency.sql
  m7_gamification.sql
  quiz_expiry.sql
  progress.sql
  exercise_submission.sql
  programming_unlock.sql
  quiz_xp_idempotency.sql
  check_quiz_answer.sql
  admin_suite.sql
  leaderboard_overview.sql
)
for db in baseline fresh; do
  for suite in "${SUITES[@]}"; do
    check "$db" "$suite" load_local_file "supabase/tests/$suite"
  done
done

echo '--- LIVE read-only verification script (syntax and expectations) ---'
check fresh 'progress-live-readonly.sql' load_local_file supabase/tests/progress-live-readonly.sql
check fresh 'leaderboard-live-readonly.sql' load_local_file supabase/tests/leaderboard-live-readonly.sql

printf 'TOTAL_FAILURES=%d\n' "$FAILURES"
if [ "$FAILURES" -ne 0 ]; then
  exit 1
fi
printf 'ALL_CHECKS_PASSED\n'
