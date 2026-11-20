#!/usr/bin/env bash
# CodeBro SQL verification runner.
#
# Creates a throwaway PostgreSQL 18 cluster under /tmp, replays the migration
# chain against both the last pre-M12 baseline and the current fresh-install
# schema, runs every SQL suite, then stops and deletes the cluster.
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

"$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust --no-instructions >/dev/null
"$PGBIN/pg_ctl" -D "$DATA" -o "-k $SOCK -h '' -p $PORT" -l "$SERVERLOG" -w start >/dev/null
export PGHOST="$SOCK" PGPORT="$PORT" PGUSER=postgres

run_psql -d postgres -c 'create database baseline' >/dev/null
run_psql -d postgres -c 'create database fresh' >/dev/null

# Cycle 1: last M9 schema/seed plus the migrations that landed after it.
CURRENT_DB=baseline
load_git_file "$BASE_REF" supabase/tests/stubs.sql
load_git_file "$BASE_REF" supabase/schema.sql
load_git_file "$BASE_REF" supabase/seed.sql
for migration in m9_admin.sql m11_progress.sql m12_challenge_types.sql m12_challenge_types.sql; do
  load_local_file "supabase/migrations/$migration"
done

# Cycle 2: the current fresh-install schema/seed, migration re-applied twice.
CURRENT_DB=fresh
load_local_file supabase/tests/stubs.sql
load_local_file supabase/schema.sql
load_local_file supabase/seed.sql
for migration in m12_challenge_types.sql m12_challenge_types.sql; do
  load_local_file "supabase/migrations/$migration"
done

SUITES=(
  challenge_types.sql
  challenge_flag.sql
  complete_lesson_idempotency.sql
  m7_gamification.sql
  quiz_expiry.sql
  progress.sql
  exercise_submission.sql
  quiz_xp_idempotency.sql
  check_quiz_answer.sql
  admin_suite.sql
)

for db in baseline fresh; do
  CURRENT_DB=$db
  for suite in "${SUITES[@]}"; do
    load_local_file "supabase/tests/$suite"
  done
  printf 'PASS: %s — all %d SQL suites\n' "$db" "${#SUITES[@]}"
done
