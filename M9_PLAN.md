# M9 Admin Suite Plan

## Overview
This plan outlines the administration screens, RPC functions, database schema extensions, and RLS policies for the M9 release of CodeBro. The focus is on admin visibility, auditability, and content management — without any separate admin login, badge/streak/XP editing, or bypassing user-scoped access controls.

---

## 1. RPC Functions

| RPC Name | Parameters | Return Type | Description |
|---|---|---|---|
| `list_challenge_hints()` | none | table(id text, challenge_id text, point_cost integer, hint_text text, is_revealed boolean) | Returns all hints with text visible only for paid reveals per-user. Fixed RLS: uses `current_setting('request.jwt.claim.sub')` instead of `auth.uid()`. |
| `get_challenge_explanation(p_challenge_id text)` | p_challenge_id text | text | Returns challenge explanation only after the user has solved it. |
| `get_streak_summary(p_today date default current_date)` | p_today date | jsonb | Streak state for the device's local "today": current/longest streak, week progress, next milestone. |
| `request_account_deletion()` | none | timestamptz | Queues a deletion request for support; no automatic erasure. |
| `get_leaderboard(p_scope text default 'all_time')` | p_scope text | table(rank integer, display_name text, initials text, xp integer, is_current_user boolean) | Leaderboard for 'weekly' or 'all_time' scope. Only exposes rank, display_name, initials, XP. |
| `content_version()` | none | jsonb | Returns the current content version hash and mandatory update flag. Clients compare against stored version; mismatched clients receive a persistent banner until updated. |

---

## 2. Audit Log DDL

```sql
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('xp_award', 'badge_grant', 'streak_update', 'challenge_solve', 'challenge_flag', 'hint_reveal', 'profile_update', 'account_deletion_request', 'login', 'logout', 'password_change', 'email_change', 'password_reset')),
  target_type text not null check (target_type in ('profile', 'challenge', 'hint', 'badge', 'streak', 'xp_event', 'lesson', 'quiz', 'exercise', 'flags', 'flags_peer')),
  target_id text not null,
  old_value text,
  new_value text,
  timestamp timestamptz not null default now(),
  ip inet,
  user_agent text
);

-- Indexes for common query patterns
create index if not exists audit_log_user_idx on public.audit_log (user_id, timestamp desc);
create index if not exists audit_log_action_idx on public.audit_log (action, timestamp desc);
create index if not exists audit_log_target_idx on public.audit_log (target_type, target_id);
create index if not exists audit_log_timestamp_idx on public.audit_log (timestamp desc);

-- RLS: only service_role can read; inserts via triggers only
alter table public.audit_log enable row level security;
create policy "audit log read support" on public.audit_log for select to service_role using (true);
```

**Trigger for automatic audit logging** (example for `award_xp`):

```sql
create or replace function public.audit_award_xp()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.audit_log (user_id, action, target_type, target_id, old_value, new_value)
  values (
    new.user_id,
    'xp_award',
    'xp_event',
    new.source_id,
    null::text,
    jsonb_build_object('amount', new.amount, 'xp_after', new.xp, 'level_after', new.level)->>text
  );
  return new;
end;
$$;

create trigger award_xp_trigger
  after insert on public.xp_events
  for each row execute function public.audit_award_xp();
```

Similar triggers should be created for: `badge_grant`, `touch_streak`, `challenge_solves`, `hint_reveals`, `profile` updates via `protect_profile_fields`, and `challenge_flag` submissions.

---

## 3. RLS Policies (New / Modified)

All existing RLS policies remain in place. The following are **new** or **modified** for M9:

### `audit_log` policies
- `audit log read support` — service_role only (internal support tools, not exposed to clients)
- `audit log insert via trigger` — enforced by trigger `security definer`; clients cannot directly insert

### `content_versions` — new table
```sql
create table if not exists public.content_versions (
  key text primary key,
  version_hash text not null,
  minimum_sdk text,
  mandates_update boolean not null default false,
  released_at timestamptz not null default now(),
  notes text
);
-- Single row: current app version
insert into public.content_versions (key, version_hash, minimum_sdk, mandates_update)
values ('app', 'sha256-<current-hash>', 'SDKv1.2.3', true)
on conflict (key) do update set version_hash = excluded.version_hash, mandates_update = excluded.mandates_update, released_at = now();
```

**RLS**: `enable row level security; create policy "content versions read" on public.content_versions for select to authenticated using (true);`

### `profiles` — modified
Add `content_version` column to track per-user last-seen version:
```sql
alter table public.profiles add column if not exists content_version text default '0.0.0';
```
**Policy**: `profiles update own` remains; add a read-only policy for the client to see its own version: `for select using (auth.uid() = id);`

---

## 4. content_version Design

The `content_version` table stores one row per feature flag / app version. The flow is:

1. **Release build** inserts/updates the version hash on deployment.
2. **App startup** reads `content_versions(key = 'app')` and compares against local bundle hash.
3. **Mismatch handling**: If `mandates_update` is true and the hash does not match, the app renders a non-dismissable `VersionBanner` component at the top of the screen.
4. **Optional soft fail**: If `mandates_update` is false, the app logs a warning but continues normal operation.

**RPCs needed**: `content_version()` — returns `{current_hash, mandates_update, minimum_sdk}`.

**No admin login**: Version enforcement is client-side comparison against a centrally stored hash. There is no "admin mode" login; the version check is the only gate.

---

## 5. handled_at Design

Several RPCs already use `handled_at` semantics implicitly (e.g., `challenge_attempts.attempted_at`, `quiz_attempts.started_at`, `activity_days.active_on`). The M9 pattern formalizes this:

| Table/Field | Type | Description |
|---|---|---|
| `challenge_attempts.attempted_at` | timestamptz | When the guess was made (client-sent local date mapped to server clock) |
| `quiz_attempts.started_at` | timestamptz | When the attempt began |
| `activity_days.active_on` | date | User's local calendar day |
| `profiles.deletion_requested_at` | timestamptz | When the deletion request was queued |
| `audit_log.timestamp` | timestamptz | Automatic, server-set |

**Pattern**: All "handled at" fields are either client-sent (with validation) or server-set automatically. No manual `handled_at` column is added to every table — instead, the existing `timestamp`/`active_on`/`started_at` fields serve this purpose.

---

## 6. What Is NOT Included (Explicit Constraints)

- **No separate admin login / admin mode**: All admin visibility is via version gating and audit logs, not a privileged user session.
- **No badge/streak/XP editing by clients**: All write paths go through security-definer RPCs (`award_xp`, `grant_badge`, `touch_streak`). The `protect_profile_fields` trigger prevents client-side modification of `xp`, `level`, `streak_current`, `streak_longest`, `is_admin`.
- **No RPC for editing badges, streaks, or XP directly**: Such functions do not exist and will not be added.
- **No per-user content editing**: Content (paths, modules, lessons, quizzes) is read-only for authenticated users; write paths are managed through the Supabase dashboard or service_role-only endpoints.
- **No separate admin database**: All data lives in the same `public` schema with the same RLS. Service_role bypasses RLS for operational tasks; no admin-specific schema or tables exist.

---

## 7. Summary of Changes

| Category | Change |
|---|---|
| RLS Bug Fix | `list_challenge_hints()`: `auth.uid()` → `current_setting('request.jwt.claim.sub')` (prevents hint text leaking to peer users) |
| New RPC | `content_version()` — version gating without admin login |
| New Table | `audit_log` — append-only audit trail, service_role read-only |
| New Column | `profiles.content_version` — per-user last-seen version |
| New Table | `content_versions` — single-row version store for mandates update |
| Enhanced | `get_streak_summary()` — week progress, milestones, next milestone |
| Enhanced | `get_leaderboard()` — already exists; M9 adds no changes but documents scope |
| Deprecated | No changes deprecated; all existing RPCs preserved |

---

## Approval Required

Please review and approve the M9 plan above. Once approved, the following will be implemented:

1. Write admin suite screens (`VersionBanner`, `AuditLogViewer` — service_role only)
2. Add `content_version` column to `profiles` table
3. Create `content_versions` table and initial row
4. Add audit log triggers for `award_xp`, `grant_badge`, `touch_streak`, `challenge_solves`, `hint_reveals`
5. Implement version comparison logic in the app
6. Run all 7 SQL test suites to verify 7/7 pass (including the fixed `challenge_flag.sql`)

---
Generated with Codebuff 🤖