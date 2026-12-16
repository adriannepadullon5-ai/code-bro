# CodeBro

CodeBro is a mobile cybersecurity academy for beginners. Short lessons, realistic
challenges, quizzes and safe coding exercises build practical digital-safety habits.

Built with Expo (SDK 58), React Native, TypeScript (strict), Expo Router, Zustand,
TanStack Query and Supabase.

## Status

**M8 complete — offline, accessibility and release.**

- Offline read cache + write queue: content reads (paths, modules, lessons, quizzes,
  challenges) are served from an AsyncStorage cache through `useOfflineQuery`; progress
  writes that fail while offline (lesson completion, quiz attempt, exercise submission,
  flag solve) are queued and replayed through the same backend service interface. Answers
  and correct flags are never cached or queued, and replay stays idempotent so XP is
  never double-awarded.
- Accessibility pass: non-pressable `Card` forwards `accessible` / `accessibilityLabel`;
  the shared `LevelUpBanner` exposes a screen-reader announcement (`"Level N unlocked"`).
  Icon-only controls, tabs, radios, progress bars, inputs and the code editor carry labels
  / roles / values; 44px minimum touch targets; font scaling up to 130%.
- Release prep: `eas.json` (preview = internal APK, production = AAB auto-increment),
  `android.package` `com.codebro.academy`, adaptive icon + splash assets, version 0.1.0
  (`versionCode` 2), and EAS build commands documented in the README. Supabase URLs
  are validated before client creation; demo mode requires explicit credentials.
- Admin Console: a separate responsive shell with exactly Overview, Content,
  Learners, Activity and Settings. Admins boot to `/admin`; learner chrome is
  never rendered on admin routes, and non-admins are redirected away from them.
  This is a UI-only change: no SQL, backend service, RPC, RLS or `is_admin`
  check was modified.

- XP / levels: one shared threshold module (`src/lib/xp.ts`, 500 XP per level) mirrors
  `public.level_for_xp` in `supabase/schema.sql`; every XP-earning result returns the
  full award (`xpAwarded` / `xp` / `level` / `previousLevel` / `leveledUp`). A shared
  `LevelUpBanner` renders the level-up celebration on lesson, quiz, exercise and
  challenge success screens.
- Learning streak (`/streak`): current streak card, Monday–Sunday weekly calendar,
  milestones (3/7/14/30 days) with next-goal progress, and a continue CTA. All streak
  writes use the client-sent local calendar day (`p_today` / `todayIso()`), so the
  streak follows the device timezone — never the server clock.
- Badges: all eleven awardable badges (first lesson, module master, phish spotter, quiz
  ace, seven-day streak, first catch, code starter, bug squasher, social spotter,
  device defender, clean machine) come from real events via the centralized
  `src/lib/badges.ts` criteria and are shown on the profile.
- Leaderboard (`/leaderboard`): weekly (sum of `xp_events` over the last 7 days, clamped
  at 0) and all-time tabs; only `rank`, `display_name`, `initials`, `xp` and
  `is_current_user` leave the backend; the current user is highlighted and pinned when
  outside the top eight rows.
- Profile (`/(tabs)/profile`): stats (day streak, total XP, badges), level progress, and
  completed modules derived from the content the learner sees.
- Settings (`/settings`): theme (System / Light / Dark) persisted in the local settings
  store and mirrored to the profile; notifications toggle mirrored to the profile;
  logout and the demo-queued account-deletion request flow.
- Challenge hardening: 5 wrong flag guesses then a 30-second cooldown (window restarts on
  each wrong guess; a correct guess during cooldown waits); hints below the XP balance are
  blocked; the already-solved review state shows the explanation the user earned; internal
  helper RPCs (`award_xp`, `grant_badge`, `touch_streak`, `zero_award`) are no longer
  callable by clients.
- Loading / error / empty states on every new screen; Android hardware back works on all;
  verified at 360×640 and 390×844 on the headless web export, including the level-up banner,
  throttle and already-solved explanation flows.

**M1 complete — app shell.**

- Design tokens from the Figma file (`CODEBRO - COMPLETE DESIGN`), light + dark.
- Inter and Roboto Mono loaded with `expo-font`.
- UI kit: buttons, cards, tags, inputs, avatars, progress bars, segmented control,
  states, code block with syntax highlighting.
- Navigation shell: boot → welcome → 4-tab student app, plus settings,
  leaderboard and streak stack screens.
- Appearance preference (System / Light / Dark) persisted with AsyncStorage.
- Android safe-area handling, edge-to-edge layout and hardware-back behavior.
- Shared backend interface with an env-only switch between demo and Supabase.
- Jest + Testing Library configured; tokenizer and theme-contrast tests pass.

**M2 complete — auth, onboarding and the data layer.**

- Sign in, register, forgot password and recovery screens matching the Figma copy.
- Skill level + interest onboarding, required once per account.
- Root auth gating: unauthenticated → auth stack, authenticated → tabs, pending
  onboarding → `/onboarding`.
- Complete demo backend persisted in AsyncStorage (users, sessions, progress).
- Complete Supabase backend: Auth, RLS-scoped queries and RPCs for lesson
  completion, quiz grading, exercise checks, flags, hints and leaderboard.
- `supabase/schema.sql` + `supabase/seed.sql`, validated against PostgreSQL 18.
- Seed content: 3 paths, 12 modules, 28 lessons, 7 quizzes (62 questions),
  22 challenges (44 hints), 24 exercises, 11 badges (5,740 base XP / 6,220 with
  every exercise solved hint-free).
- Shared logic + tests: quiz scoring, XP/levels, streaks, exercise validation,
  content progression and an end-to-end demo-backend suite (7 suites / 52 tests).
- M3 additions: learning overview hooks, module detail / lesson viewer screens and
  the shared lesson-block renderer. End-to-end demo-backend suite is now 10 suites /
  72 tests.

**M3 complete — learning paths, module detail and lesson viewer.**

- Learn tab groups modules by path with search, filter (all / in progress /
  completed), module cards with progress bars, locked modules with a short
  unlock reason, completed / current states, plus loading / empty / error states
  and pull-to-refresh.
- Module detail screen (`module/[moduleId]`): locked state card, "What you'll
  learn", per-lesson states (completed / current / locked / upcoming) with
  lock reasons, module quiz card and resume CTA ("Resume lesson N" /
  "Review module · N"). Loading / error / empty states with pull-to-refresh.
- Lesson viewer (`lesson/[lessonId]`): `LESSON n OF m`, minutes, progress bar,
  summary, structured blocks through one `LessonBlockView` renderer (heading,
  paragraph, code, callout, list; unknown types fall back gracefully) and a
  completion state with XP + next-lesson / back-to-module actions.
- Lesson completion is idempotent (no double XP) in the demo backend and the
  Supabase `complete_lesson` RPC; validated against a throwaway Postgres 18
  cluster by completing the same lesson three times.
- Seed gap closed to the plan minimums: 4 exercises and 6 badges (was 2 / 4), with
  new sender-domain / email-redaction exercises and module-master / first-catch
  badges wired into both backends and the SQL RPCs.
- Headless web smoke (Chromium) on the web export: Learn, Module Detail, Lesson
  Viewer and locked module rendered the expected copy at 390×844 and 360×640.

## M4 — Quiz engine and results

- Quiz taking screen (`quiz/[quizId]`): lazy attempt start, progress indicator
  ("QUESTION n OF m" + progress bar), one question at a time with a "Check answer"
  action, instant per-answer explanation and "Next question" / final submit.
- All four question types render: multiple choice (option radios), true/false
  (boolean choices), fill-in-the-blank and code-output prediction (text inputs).
- Timed quizzes count down and auto-submit on expiry or backgrounding; expiry is
  enforced server-side in the demo backend and the Supabase RPC (expired attempts
  cannot pass or award XP).
- Results screen (`quiz/[quizId]/results`): score ring, pass tag, heading, XP and
  correctness stats, recommendation, retry / continue learning and an inline
  per-question answer review.
- Quiz XP is awarded once per pass (demo + Supabase RPC); retakes award nothing new.
- Tests: quiz timer helpers, scoring / pass threshold, per-answer checking, demo XP
  idempotency, timed-quiz expiry and three SQL checks
  (`supabase/tests/quiz_xp_idempotency.sql`, `supabase/tests/check_quiz_answer.sql`,
  `supabase/tests/quiz_expiry.sql`) — suite count is now 10 suites / 79 tests.

**M4 complete — quiz engine and results.**

## M5 — Code exercises

- Exercise workspace (`exercise/[exerciseId]`): task prompt, language / XP /
  completed tags, optional free hints, and a native multiline `TextInput` editor
  with a line-number gutter, reset-to-starter action and monospace styling.
- The mock runner only inspects the submitted text for required / forbidden
  patterns and a minimum length. **No submitted code is ever executed** on the
  device or the server; the success payload says so explicitly.
- `Run checks` grades through the shared backend. Passing awards XP once, updates
  the profile and refreshes the module detail; repeat passes show
  "Already completed — no extra XP this time" and can be replayed with
  "Practice again".
- Module detail now lists each module's practice exercise with a completed state
  and routes into the workspace.
- Android hardware back and the close button confirm before discarding unsaved
  edits. Loading, error, failed-check, completed and already-completed states are
  covered.
- `listExercises` / `getExercise` report completion in both backends; the demo
  backend reads `passedExercises`, Supabase reads `exercise_submissions` under RLS.
- Tests: exercise-runner validation, demo exercise XP idempotency and completion
  reporting, plus `supabase/tests/exercise_submission.sql` (too-short, forbidden,
  first pass, repeat pass, XP / submission rows) — suite count is now 10 suites /
  80 tests.
- Headless web smoke at 390×844 and 360×640 covered module practice cards, the
  exercise workspace, an end-to-end pass (+60 XP persisted) and the completed /
  practice-again / no-extra-XP states.

**M5 complete — code exercises.**

## M6 — Challenges

- The Challenges tab is now the **Practice lab**: a `solved / total` progress card,
  a featured challenge (first unsolved) with Start / Review, and a
  "Keep practicing" list with solved markers. The trophy opens the leaderboard.
  Loading, empty and error states plus pull-to-refresh are covered.
- Challenge screen (`challenge/[challengeId]`): difficulty + XP, the evidence
  payload (email, text, code snippet or log extract), an answer input, paid hints
  with the cost on the button, wrong-flag feedback and a footer note that every
  example is fictional.
- A correct flag opens the success view: emblem, category/solved tag, XP earned,
  `solved / total` stat, the explanation and Continue / Practice another.
- Hints cost their listed XP once. Revealing the same hint again is free in both
  backends.
- Already-solved challenges open a review state with the evidence, but never the
  explanation; explanations only travel with a fresh `ChallengeResult`.
- Answers stay server-side. Supabase clients read challenge columns only (no
  `flag`, `accepted_flags` or `explanation`) and hint text only arrives through the
  `list_challenge_hints` RPC once the user has paid for that reveal.
- Android hardware back and the close button confirm before discarding a typed
  answer.
- Tests: challenge helpers, demo hint-secrecy / catalog state and
  `supabase/tests/challenge_flag.sql` (wrong flag, first solve +90 XP, repeat 0 XP,
  hint charged once, first-catch badge, hint secrecy, column grants and a second
  user who sees none of the first user's hints or solves) — the Jest suite is now
  11 suites / 86 tests.
- Headless web smoke at 390×844 and 360×640: catalog, detail, paid hint (−10 XP),
  correct flag (+100 XP), success view, Continue → `2 / 10`, wrong-flag feedback
  and the already-solved review state.

**M6 complete — challenges.**

Leaderboard, streak and badge screens land in M7–M8. See `DECISIONS.md` for the
milestone plan and rationale.

## M7 — Gamification and profile

- **XP / levels.** `XP_PER_LEVEL = 500` lives in `src/lib/xp.ts` and mirrors
  `public.level_for_xp` in `supabase/schema.sql`; change both together. Every
  XP-earning result (lesson, quiz, exercise, challenge) returns the same award shape:
  `xpAwarded`, `xp`, `level`, `previousLevel`, `leveledUp` (Supabase RPCs return
  `xp_awarded`, `xp`, `level`, `previous_level`, `leveled_up`; `zero_award()` supplies
  the no-op payload). The level-up celebration is one shared `LevelUpBanner` rendered
  on all four success screens and returns null without a real level change.
- **Learning streak.** `/streak` shows the current streak, Monday–Sunday weekly
  calendar, milestones and the next-goal progress. The client sends its own local
  calendar date to the backend (`p_today`, default `current_date`), and
  `activity_days` stores it; one activity per local day. The streak therefore follows
  the learner's device timezone, not the server clock.
- **Badges.** All six badges (`first-lesson`, `module-master`, `phish-spotter`, `quiz-ace`,
  `seven-day-streak`, `first-catch`) are awarded from real events by the centralized
  criteria in `src/lib/badges.ts`, which the demo backend and SQL RPCs mirror. Award
  rows use a `(user_id, badge_id)` primary key, so duplicates are impossible.
- **Leaderboard.** Weekly tab sums `xp_events.amount` over the last seven days
  (`>= now() - interval '7 days AND <= now()`), clamped at zero; all-time uses profile
  XP. Only `rank`, `display_name`, `initials`, `xp` and `is_current_user` are exposed,
  and handle/tier text is derived on the client, so no private fields leak.

## M8 — Offline, accessibility and release

- **Offline read cache.** Content reads (learning overview, module detail, lesson,
  quiz bundle, challenge list and detail) go through the shared
  `useOfflineQuery` hook backed by `src/lib/offline-cache.ts` (AsyncStorage under the
  `codebro.offline.` namespace, 5-minute stale window). Successful fetches are written
  back and served while the device is offline; stale entries refetch on next mount once
  back online.
- **Offline write queue.** Progress writes that fail while offline (lesson completion,
  quiz attempt submission, exercise submission, challenge flag solve) are enqueued in
  `src/lib/offline-queue.ts` and replayed by the `useOfflineSync` hook through the same
  backend service interface. Every queued write kind is idempotent server-side
  (`complete_lesson`, attempt resubmission, `submit_exercise`, flag resubmission), so a
  retried write cannot double-award XP. Queued entries dismiss on success.
- **Never cached or queued:** challenge answers and correct flags.
- **Accessibility pass.** The non-pressable `Card` branch now forwards
  `accessible` / `accessibilityLabel` so labeled cards are announced correctly; the
  shared `LevelUpBanner` exposes a screen-reader announcement (`"Level N unlocked"`).
  Icon-only controls, tabs, segmented radios, progress bars, inputs and the code editor
  carry labels / roles / values; 44px minimum touch targets; dynamic type up to 130%.
- **Release prep.** `eas.json` with `preview` (internal distribution, Android APK) and
  `production` (Android AAB, auto-incrementing version); `android.package` is
  `com.codebro.academy`; icon / adaptive-icon / splash / notification assets present;
  app version `0.1.0`. EAS commands:

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview   # APK, internal distribution
npx eas-cli@latest build -p android --profile production  # AAB for Play Store
```

## Authentication

The flow is the same for both backends:

1. Boot screen picks a route from the stored session.
2. New users register with name, email, password (12+ characters) and the terms
   checkbox, then pick a skill level and at least one interest.
3. Existing users sign in; the email can be remembered on the device.
4. Forgot password sends a reset link and shows the recovery screen.

**Demo mode** is opt-in and requires `EXPO_PUBLIC_BACKEND_MODE=demo` plus
`EXPO_PUBLIC_DEMO_EMAIL` and `EXPO_PUBLIC_DEMO_PASSWORD`. No demo credentials
are bundled in the app. The seeded demo account is also the demo **admin**
(`is_admin = true`), so the admin suite can be exercised locally. Sign up a
second account in demo mode to see the non-admin experience.
`resetDemoBackend()` in `src/services/backend/demo.ts` restores the seeded state
(used by tests).

## Requirements

- Node 20+ (Node 24 tested)
- npm 10+
- Expo Go (SDK 58) or an Android/iOS development build
- Optional: EAS CLI account for cloud builds

## Setup

```bash
npm install
cp .env.example .env
npx expo start
```

Press `a` for Android, `i` for iOS (macOS) or `w` for web.

## Environment

All backend access goes through one interface (`src/services/backend`), so
switching is env-only:

```dotenv
# .env — names only; values stay local and out of git
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
# Optional: "supabase" or "demo". Inferred as "supabase" when the URL/key are valid.
EXPO_PUBLIC_BACKEND_MODE=
# Required only when EXPO_PUBLIC_BACKEND_MODE=demo
EXPO_PUBLIC_DEMO_EMAIL=
EXPO_PUBLIC_DEMO_PASSWORD=
```

`EXPO_PUBLIC_SUPABASE_URL` must be an `https` URL on a `*.supabase.co` host.

| Configuration | Result |
|---|---|
| Valid Supabase URL + anon key (mode unset or `supabase`) | Supabase backend |
| `EXPO_PUBLIC_BACKEND_MODE=demo` with both demo variables | Offline demo backend; every screen header shows a **Demo mode** label |
| `EXPO_PUBLIC_BACKEND_MODE=demo` without both demo variables | Configuration error screen |
| Missing/invalid Supabase URL or missing anon key | Configuration error screen listing the missing/invalid variable |
| Unrecognized `EXPO_PUBLIC_BACKEND_MODE` value | Configuration error screen |

A build never falls back to demo mode. Demo mode is only active when
`EXPO_PUBLIC_BACKEND_MODE=demo` is set explicitly with its own credentials.

Never commit `.env` or real keys. `.env.example` documents every variable.

## Supabase setup

1. Create a Supabase project.
2. In the SQL editor, run `supabase/schema.sql`, then `supabase/seed.sql`.
   Fresh schemas already include the M15 leaderboard overview RPC and privacy
   fields; existing projects apply the delta in the migration list below.
3. Copy the project URL and anon key into `.env` (`EXPO_PUBLIC_SUPABASE_URL`,
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`). `EXPO_PUBLIC_BACKEND_MODE` is optional:
   Supabase is inferred when both keys are present, and a missing key shows the
   configuration error screen either way.
4. For local development, turn **off** email confirmation under
   *Authentication → Providers → Email*, or confirm the address before signing in.
   With confirmation on, sign-up returns no session and the app shows
   "Account created. Check your email…".
5. Restart the dev server (`npx expo start -c`) after changing `.env`.

`schema.sql` creates the tables, RLS policies, triggers and RPCs. Progress tables
are readable only by their owner; XP, levels, streaks, badges and admin flags are
server-owned and protected by a trigger. All writes that award points go through
security-definer RPCs, so a client cannot grant itself XP — and the internal helpers
(`award_xp`, `grant_badge`, `touch_streak`, `zero_award`) are additionally revoked
from the `authenticated` role so a client cannot call them directly. Challenge flags,
accepted answers and explanations are not granted to `authenticated` at all, and
hint text is released only through `list_challenge_hints` after a paid reveal.

`seed.sql` is generated from `src/data/seed.ts` and is idempotent (upsert by id).

## Applying M9 to an existing Supabase project

If your project already has the M8 schema and seed, apply only the M9 delta. Do
not drop the database or re-create your users.

1. **Back up first.** In the dashboard, use *Database → Backups*, or take a
   `pg_dump` of the project.
2. **Run the migration.** Open the SQL editor and execute
   `supabase/migrations/m9_admin.sql`; or connect with `psql`:

   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m9_admin.sql
   ```

   Every file in `supabase/migrations/` is one self-contained script: paste the
   whole file into the SQL Editor and run it once, or use `psql` as above. Each
   is wrapped in `begin; ... commit;`, uses no psql meta-commands (`\echo`,
   `\set`, `\i`, `\gset`), and uses no temp tables or cross-statement session
   state. A failure rolls back the entire file; a second run is a no-op. The
   harness enforces all of these rules.

   The migration is idempotent, so re-running it is safe. It:
   - hashes every existing challenge flag into `flag_hash` /
     `accepted_flag_hashes` and drops the old plain-text `flag` and
     `accepted_flags` columns;
   - adds the `is_published` columns, the module/lesson ordering indexes and
     the `profiles.deletion_request_handled_at` column;
   - creates `public.admin_audit_log`, `public.is_admin()`, the `admin_*` RPCs
     and their grants;
   - restricts `quiz_questions` reads to the presentation columns so correct
     answers stay server-side.
3. **Verify.** These queries should return the new objects:

   ```sql
   select proname
     from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('is_admin', 'admin_dashboard_stats', 'admin_list_users',
                      'admin_get_audit_log', 'admin_save_lesson',
                      'content_version');
   select column_name
     from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_audit_log';
   ```

Fresh projects should keep using `supabase/schema.sql` + `supabase/seed.sql`;
the migration is only for databases that already contain M8 data.

> M9 adds a single-row `public.content_versions` counter, bumped by triggers on
> every content-table write. The `public.content_version()` RPC is checked by
> the app on launch, foreground and reconnect; when it changes, the offline
> content cache and student query caches are cleared. Immediate invalidation
> after an admin write on the same device is still handled by
> `src/lib/admin-cache.ts`.

### Single progress read (Part 1)

Existing projects also need the `get_progress` RPC that now feeds Home, Profile,
Learn, Challenges, Streak and the header from one payload. After `m9_admin.sql`,
apply `supabase/migrations/m11_progress.sql`:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m11_progress.sql
```

The file is pasteable into the SQL Editor as one transactional script (see the
rules above). It is idempotent and touches no user data: it only creates/replaces the function
and its grant. Fresh projects already have it in `supabase/schema.sql`. The RPC
resolves `auth.uid()` itself, returns only the caller's progress, excludes
unpublished content, and never returns challenge answers or unpaid hint text.
`supabase/tests/progress.sql` verifies it against a throwaway PostgreSQL 18
cluster (it writes test rows — never run it on a live project; use
`progress-live-readonly.sql` there). The Supabase Jest suite is a mocked-client
contract test, not proof of RPC behaviour.

### Challenge answer types (Part 2)

Existing projects apply the challenge-type delta after `m9_admin.sql` and
`m11_progress.sql`:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m12_challenge_types.sql
```

The file is pasteable into the SQL Editor as one transactional script. Its
conversion data is inlined in a single `DO $$ ... $$` block, so there is no
`pg_temp` table and no dependence on session state between statements. It is
safe to re-run. It adds public `answer_type` / `options` columns and a
server-only `correct_option_id`, converts the ten seeded challenges **in place by
id** (points are never changed), and replaces the grading, progress and admin
save RPCs. Re-application does not rewrite `challenge_solves`, `xp_events`,
`hint_reveals`, `admin_audit_log`, `content_version` or any challenge row whose
answer definition already matches. Existing 13-argument `admin_save_challenge`
calls keep working as identification-only saves; new callers use the 16-argument
overload.

Learners choose from `multiple_choice` / `true_false` option ids or type an
`identification` answer. Option labels never grade an answer. The canonical
client call is `challenges.submitAnswer(challengeId, answer)`; `submitFlag()`
remains a compatibility alias. Fresh projects already have the final definitions
in `supabase/schema.sql` and `supabase/seed.sql`.

### Anon lockdown (M13)

Supabase grants `anon` and `authenticated` broad default privileges in
`public`: `ALL` on new tables (including every column) and `EXECUTE` on new
functions. On a live project this left signed-out clients able to select
`public.challenges.correct_option_id` (the hidden answer), other answer/hash
columns, `challenge_hints`, `xp_events`, `profiles`, and to call admin and
grader RPCs. Apply the lockdown after `m12_challenge_types.sql`:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m13_anon_lockdown.sql
```

It is one pasteable, transactional, idempotent script. It:

- revokes `ALL` on every table/view/sequence in `public` from `anon` **and
  `PUBLIC`** (PUBLIC grants apply to anon too, so a direct revoke alone is not
  enough);
- revokes every column ACL explicitly (`pg_attribute.attacl` is separate from
  table ACLs and survives a table-level `REVOKE`);
- revokes `EXECUTE` on every function in `public` from `anon` and `PUBLIC`;
- re-grants exactly one function, `public.content_version()` — the only RPC the
  signed-out welcome/auth flow needs. `RootNavigator` calls
  `useContentVersionCheck()` on mount and on foreground/reconnect even while
  signed out to invalidate the offline cache. **No signed-out flow reads a
  table.** All other RPCs (`get_progress`, `submit_challenge_flag`,
  `admin_*`, `request_account_deletion`, …) require a session;
- revokes Supabase-style default privileges for `anon`/`PUBLIC` so future
  tables and functions are not granted back automatically. Defaults for
  `authenticated` are untouched.

`supabase/schema.sql` applies the same block, so fresh installs start locked
down. `supabase/tests/anon_lockdown.sql` asserts that anon has no table,
column or function privilege in `public` (except `content_version()`), that
real reads as anon fail or return no rows, and that `authenticated` still
cannot read hidden answer columns. The SQL harness emulates Supabase's
default grants before loading `schema.sql`, so a regression is visible.

**RLS audit.** Every table in `public` has RLS enabled. The audit query in
`anon_lockdown.sql` reports these policy categories:

- 9 policies use `using (true)` — `content {paths,modules,lessons,quizzes,
  challenges,exercises,badges,questions read}` — but all are explicitly
  `to authenticated`, so they never expose rows to anon.
- 12 policies have no `to` role (`profiles read/update own`, and the own-row
  policies for `lesson_completions`, `challenge_solves`, `challenge_attempts`,
  `hint_reveals`, `exercise_submissions`, `user_badges`, `xp_events`,
  `activity_days`, `quiz_attempts`); they are gated by `auth.uid() = user_id`
  (or a `with check` for insert), which is NULL/false for anon.
- `admin_audit_log` and `content_versions` have RLS enabled with **zero**
  policies — fail-closed, and no table grant to clients.

With M13 removing anon's table/column privileges, none of these policies
exposes rows to anon. `progress-live-readonly.sql` is now a **single** query
returning one `(name, ok)` row per check (26 checks), including the exact
reported `challenges.correct_option_id` anon gap and the allow-list exception
for `content_version()`.

### Guidance and responsive polish (Part 3)

- **Help is available where learners need it.** A shared `HelpGuide` modal shows
  short, screen-specific steps on the challenge runner, success, solved-earlier
  review, quiz and exercise screens. Its trigger is in the screen body, labelled
  `How it works`, with a backdrop and close action. The Challenges tab also shows
  a first-run card, stored under `codebro.guide.challenges.seen.v1`, so the guide
  is discoverable without blocking the first render.
- **Inputs behave consistently.** The shared `Input` now owns focus state, uses
  the wrapper as the single visual field, resets the browser outline with
  `NO_OUTLINE`, and renders an absolutely positioned focus ring. Border width
  stays at 1px across empty, filled, focused, error and disabled states, so
  focusing a field never shifts the layout. `NO_OUTLINE` is reused by admin form
  fields and the exercise code editor.
- **Segments and wrapping.** The shared `SegmentedControl` uses equal-width,
  single-line segments with a 44px minimum height and a selected pill that fills
  the full control height. The Learn filter now spans the available width. Chip,
  tab and tag rows wrap at narrow widths and respect the minimum touch targets.
- **SQL verification runner.** Run all PostgreSQL checks with:

  ```bash
  bash supabase/tests/run-sql-tests.sh
  ```

  The script uses pinned `/usr/lib/postgresql/18/bin` binaries, a temporary
  cluster and socket under `/tmp/opencode`, and a trap that stops and deletes the
  cluster. It prints PASS/FAIL per file and checks:

  - a lint pass over every migration (no leading backslash or `pg_temp`, and a
    `begin;`/`commit;` wrapper);
  - Supabase-style default grants (`grant usage on schema public`, default
    `ALL` on tables and `EXECUTE` on functions to anon/authenticated) applied
    before `schema.sql`, so privilege gaps look like a real project;
  - the baseline chain (`BASE_REF=4dc502c` by default) with m9, m11, m12 and
    m13 each applied twice, and the current fresh schema with m12 and m13
    applied twice;
  - a populated user (solve, two hint reveals, lesson completion, XP events):
    their rows and XP stay unchanged, and the second pass changes nothing at
    all, including `content_versions`;
  - every migration replayed one statement per fresh `psql` connection
    (`split-sql.py` strips only the transaction wrapper), proving no session
    dependence;
  - a deliberately broken m12 run that must roll back every change;
  - eleven SQL suites on both databases (including `anon_lockdown.sql`), plus
    a syntax run of the single-query read-only verification script.

  It runs unprivileged and touches no system files.

Verification: `npx jest --runInBand` (50 suites / 262 tests), `npx tsc --noEmit`,
`npx expo lint`, `npx expo-doctor` (20/20), `npx expo export --platform android`,
an offline demo web export, and DOM checks at 360×640 with 100%, 130% and 200%
page scale all passed. Screenshots are in `docs/screenshots/`. Native-device
capture, EAS build/submit and hosted Supabase checks are **NOT RUN**.

### Responsive navigation (Part 4)

- **One shell, chosen by width.** Below 768px the app shows a phone drawer;
  at 768px and above it shows a web top bar. `useWindowDimensions()` switches
  the chrome live on resize/rotation without unmounting the route tree, and
  drawer state lives above the switch so it survives a breakpoint change.
- **Phone drawer.** An always-visible 44px hamburger in the shared header opens
  a drawer with the app mark, display name, level/XP, every destination and a
  bottom Sign out. It closes on item tap, scrim tap and hardware back. A 24px
  left-edge swipe opens it using React Native's built-in `PanResponder` — no
  new navigation dependency was added. The swipe is disabled on welcome, auth,
  onboarding, quiz, exercise and challenge screens.
- **Web top bar.** Brand left, real `Link` destinations in the centre, and a
  profile menu (name, Settings, Sign out) on the right. Active links are
  highlighted and announced, focus is visible, and a More menu takes over when
  links do not fit. Content remains centred at the existing max width.
- **Destinations:** Home, Learn, Challenges, Leaderboard, Streak, Profile,
  Settings and Sign out. Admin destinations were removed from learner chrome;
  `profiles.is_admin` opens the separate Admin Console instead. The server RPC
  guards remain the real protection.
- **Admin has its own shell** through `admin/_layout.tsx`. Learner tabs, drawer
  and top bar never render on admin routes. The custom bottom tab bar
  (`src/components/bottom-nav.tsx`) was removed after an audit confirmed it had
  no callers.
- **Back order:** drawer → stack → confirm before exiting a root screen. Browser
  back/forward and deep links use the URL, and leaving an active quiz still
  asks for confirmation (web `beforeunload` guard added).
- **Figma deviation:** the custom 84px bottom bar and standalone admin header
  are replaced by the responsive learner drawer/top bar and, for admins, the
  separate Admin Console shell. Tokens, light/dark, 44px targets, AA contrast,
  screen-reader labels, selected announcements and reduce motion (the drawer has
  no decorative animation) are preserved. No SQL or backend logic changed in
  Part 4.

Verification: `npx jest --runInBand` (52 suites / 282 tests), `npx tsc --noEmit`
and `npx expo lint` passed. Both `npx expo export --platform android` and an
offline demo web export passed. Web DOM checks at 390×844, 768×800, 1280×800
and 360×640 confirmed the breakpoint switch, drawer open/close and labels, all
learner destinations, top-bar overflow, profile menu, and live resize preserving
the current route. Admin chrome is documented in the Admin Console section
below. Real-device drawer/swipe verification and EAS build/submit are **NOT RUN**.

### Admin Console (UI only)

- **Own shell and routes.** `src/app/admin/_layout.tsx` wraps every admin route
  in `AdminShell`. Admins boot straight to `/admin`; signed-out visitors go to
  Welcome, non-admins who open `/admin/*` go back to learner Home, and deep links
  to learner routes from an admin session redirect to `/admin`. The legacy
  `/admin/users` path redirects to `/admin/learners`. Client routing is
  convenience only — the server's RPC/RLS checks are unchanged.
- **Exactly six destinations:** Overview, Content, Learners, Leaderboard,
  Activity and Settings. Admin Leaderboard is a console destination, not the
  learner screen; admin Settings contains only appearance, account display name
  and sign out. There is no learner-view toggle or learner destination in admin
  chrome. Content editors remain nested under Content but are not nav items.
- **Responsive chrome.** Below 768px a labelled admin drawer opens from an
  always-visible 44px menu button. At 768px and above it becomes a fixed,
  labelled ~240px sidebar with the console logo, grouped items, admin name and
  `ADMIN` chip; content is capped at ~1100px. `useWindowDimensions()` switches
  live on resize without losing route or drawer state.
- **Shared nav geometry.** Both chrome modes use the same 48dp row, row
  flex/centering, 24×24 icon and label boxes, `includeFontPadding: false`,
  `textAlignVertical: 'center'`, explicit `lineHeight`, and the selected pill is
  the row itself with no extra top padding or margin. `src/app/admin/debug-nav`
  is a `__DEV__`-only alignment fixture with outlined boxes; native Android
  alignment is **NOT VERIFIED** without a phone screenshot of that route.
- **Palette.** The console reuses the learner semantic palette. Its one new
  token is `adminAccent`: `#6D28D9` in light and `#C4B5FD` in dark. It reaches
  6.79:1 on light background, 7.10:1 on white, 10.20:1 on dark background and
  8.93:1 on dark surface, with dark-on-accent text at 10.20:1.
- **Leaderboard.** The sixth destination reuses the existing weekly/all-time
  leaderboard query with a console-native treatment: a muted violet gradient
  podium with a crowned champion, medallions and labelled relative-XP bars,
  followed by a six-row rank ladder. The gradient uses React Native 0.88's
  `backgroundImage` style, so no extra dependency was added. The podium stacks
  below 600px and becomes three columns above it; rankings stay read-only. Bars
  are labelled and never rely on colour alone.
- **States and accessibility.** Every admin screen has loading, empty and error
  states; controls are at least 44px; labels and roles are exposed; the selected
  item is announced; web focus is visible; reduce motion is honoured; and the
  chrome was checked at 130% and 200% font scale without clipping.
- **Screenshots.** `docs/screenshots/admin-{overview,content,learners,leaderboard,activity,settings}-{light,dark}-{390,1280}.png`
  and `admin-drawer-open-{light,dark}-390.png` were generated from the demo web
  export. They confirm layout and chrome through DOM assertions; a human visual
  review of every image is **NOT RUN**.

Verification on this change: `node scripts/check-web-console.mjs` passed with 0
console errors/warnings and all admin DOM assertions, including the leaderboard
gradient podium and ladder, at 390px and 1280px in both themes; `npx tsc --noEmit`,
`npx expo lint`, `npx jest --runInBand` (64 suites /
384 tests), `npx expo-doctor` (20/20) and `npx expo export --platform android`
all passed. `git diff --stat -- supabase/ src/services/backend/` is empty.

### Visual polish (Part 5)

- **Original brand (5a).** The reused logo was replaced with an original shield
  plus code-bracket mark in `assets/brand/codebro-mark.svg` and the `CodeBroMark`
  SVG component. `icon.png` (1024²), `adaptive-icon.png` (1024², transparent
  foreground with the mark inside the safe zone), `adaptive-icon-monochrome.png`
  (true monochrome, 1024²), `splash-icon.png` (512², light and dark splash in
  `app.json`), `notification-icon.png` (96²) and `favicon.png` (48²) were
  regenerated from the original vectors. No stock or existing brand artwork was
  copied; no clipped edges were found.
- **Welcome / onboarding (5b).** A swipeable four-card intro (spot scams,
  protect passwords, practice challenges, earn XP) has Next/Back controls, page
  indicators and screen-reader labels. The hero uses a pulsing shield, soft
  gradient glow and faint, capped code rain; cards use entrance animations.
  Copy follows the real lessons, quizzes and challenges.
- **Micro-interactions (5c).** Reanimated press-scale plus haptics on buttons,
  animated progress bars, count-up XP, quiz answer feedback, streak flame,
  badge pop, level-up banner and challenge-solved celebration are all wired in.
- **Bro mascot (5d).** The original mascot appears on welcome, student empty
  states, quiz results and both challenge-success states with short friendly
  copy. `EmptyState` accepts an optional `mascotLine`.
- **Loading and transitions (5e).** Skeleton loaders replace spinners; shared
  fixed-size skeleton bars avoid layout jumps on the loading-to-content swap.
- **Web verification (5f).** All routes were checked at 390×844, 360×640 and
  1280×800 in light and dark: no horizontal overflow, correct drawer/top-bar
  chrome, and body backgrounds `rgb(248,250,252)` / `rgb(11,17,32)`.
- **Capped, pausable motion (5g).** Code rain is capped to six glyphs and
  confetti to eight pieces; both pause when unfocused/backgrounded and render a
  static fallback with reduce motion.
- **Accessibility (5h).** Reduce motion, AA contrast, 44px targets and UI-thread
  transform/opacity animations are covered by tests, including new reduce-motion
  tests for code rain and mascot empty states.
- **Bug fixed during capture:** the web drawer overlay had a stacking-context
  z-index of 0, so the panel painted behind route content. The overlay wrapper
  now sets `zIndex: 20`; DOM hit-testing and screenshots confirm the drawer is
  on top.

Screenshots for welcome, home, lesson, quiz, challenge, quiz results, drawer
open and top bar in light/dark at 390×844 and 1280×800 are in
`docs/screenshots/`. Verification passed: `npx tsc --noEmit`, `npx expo lint`,
`npx jest --runInBand` (52 suites / 285 tests), a demo web export, and web DOM
checks (0 failures). No SQL, backend logic, security rules or Figma color/type
tokens changed in Part 5. Native-device capture, EAS build/submit and hosted
Supabase checks are **NOT RUN**.

### Final verification (Part 6)

Commands run on the final tree (all passed):

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx expo lint` | clean, no warnings |
| `npx jest --runInBand` | 52 suites / 285 tests |
| `npx expo-doctor` | 20/20 checks passed |
| `npx expo export --platform android` | exported successfully |
| `git diff --stat 50a3d50..HEAD -- supabase/ src/services/backend/` | empty — Parts 4–5 changed no SQL or backend files |

Commit hashes (fix-first pairs for Parts 1–4):

| Step | Failing-test commit | Implementation commit |
|---|---|---|
| Part 1 | `505a224` | `4c0685b` |
| Part 2 | `4dc502c` | `a6cee34` |
| Part 3 | `0ec539d` | `50a3d50` |
| Part 4 | `56f0c2b` | `2809210` |
| Part 5 | — | `ea4b067` |

**NOT RUN:** EAS login / `eas build` / `eas submit`, hosted Supabase verification
(or any real-project SQL execution), native-device screenshot capture and
native-device drawer-swipe testing. See `DECISIONS.md` for the itemised fixed-test
report.

Migration steps for an existing Supabase project (in this order):

1. Back up the project (`Database → Backups` or `pg_dump`).
2. `supabase/migrations/m9_admin.sql` — admin schema/RPC delta.
3. `supabase/migrations/m11_progress.sql` — single `get_progress` RPC.
4. `supabase/migrations/m12_challenge_types.sql` — challenge answer types and
   secure grading RPCs.
5. `supabase/migrations/m13_anon_lockdown.sql` — revoke signed-out access to
   tables, columns and RPCs, keeping only `content_version()`.
6. `supabase/migrations/m14_user_deletion.sql` — real admin account deletion
   RPC (`admin_delete_user`), with self/admin guards and audit.
7. `supabase/migrations/m15_leaderboard.sql` — privacy-safe leaderboard
   overview RPC, nickname/visibility RPCs and generated public names.
8. `supabase/migrations/m16_programming.sql` — programming curriculum and the
   safe static `submit_exercise` checks.
9. `supabase/migrations/m17_programming_unlock.sql` — lesson-gated programming
   hints and solution reveals.
10. `supabase/migrations/m18_content_expansion.sql` — four new beginner modules,
   their lessons, quizzes, challenges, exercises and badges. Appended after the
   existing content so current module/lesson order indexes do not change.
11. Confirm with `supabase/tests/progress-live-readonly.sql` (one SELECT, safe on
   a live project). Do **not** run `supabase/tests/progress.sql` on live: it
   deletes and inserts rows for fixed test users and toggles
   `lessons.is_published`. Fresh projects use `supabase/schema.sql` and
   `supabase/seed.sql` directly.

### Leaderboard overview (m15_leaderboard.sql)

Existing projects apply this after `m14_user_deletion.sql`; fresh projects get
the same definitions from `supabase/schema.sql`. The file is one pasteable,
transactional, idempotent script and never updates or deletes user rows.

- `get_leaderboard_overview(text, integer)` returns `{ period_start, period_end,
  participants, me, entries }`. `me` always exists, even for admins and for a
  caller with zero weekly XP; those callers get `rank: null`. `xp_to_next` is the
  gap to the next visible rank (for example 180 XP to catch #1), and
  `rank_change` is positive when the learner climbed since the previous weekly
  window.
- Rankings exclude admins. Hidden learners are absent from everyone else's
  entries and from `participants`; a hidden caller still receives a virtual
  `me.rank` with `visible: false`. `participants` counts visible, non-admin
  users with XP > 0 for the weekly scope.
- `get_leaderboard(text)` is unchanged. Clients that have not applied the
  migration fall back to the old RPC and lose only movement and XP-to-next copy.
- `set_nickname(text)` accepts 3–20 letters, numbers, `_` or `-`, is
  case-insensitively unique, and is used as the public board name. Without one,
  the RPC generates a stable `Learner-XXXX` label. `set_leaderboard_visibility`
  writes only `auth.uid()`'s row. Both RPCs are revoked from `public`/`anon` and
  granted to `authenticated`; `leaderboard_snapshot` stays internal. Re-run the
  grant block if these functions or the trigger are replaced.
- `profiles.nickname` and `profiles.leaderboard_visible` are server-owned by the
  trigger, so a client cannot edit them through the generic profile update.

The learner screen shows a rank hero, a top-three podium, 64px rows with
tabular XP, a client-side gap marker when ranks are skipped, an offline banner
that keeps cached rankings visible, and a per-user rank-jump celebration that
respects reduced motion. Settings → **Leaderboard profile** saves the nickname
and visibility through those RPCs, invalidates gamification queries and
refreshes the profile.

Development fixture: `/admin/debug-leaderboard` is gated by `__DEV__` and
renders static rank-jump, hidden and empty-week states for web QA. It is not a
production route and is not native-device evidence.

### Content expansion (m18_content_expansion.sql)

Existing projects apply this after `m17_programming_unlock.sql`; fresh projects
get the same rows from `supabase/seed.sql` and the same RPCs from
`supabase/schema.sql`. It is one pasteable, transactional, idempotent script
that upserts content by id and never updates or deletes user rows.

- Four modules are appended at the end of their paths: Social engineering and
  Account recovery on Everyday safety; Mobile safety and Malware defense on
  Practical defense. Existing module/lesson order indexes stay unchanged.
- Each module adds three lessons (40/40/50 XP), one untimed eight-question quiz
  (70% pass, 100 XP), and one pattern-checked JavaScript exercise (60 XP).
- Twelve new challenges cover all three answer types with two hints each
  (10 and 20 points). Identification answers stay hashed server-side; choice
  challenges store only `correct_option_id`.
- Three badges: Social spotter (pass the social-engineering quiz), Device
  defender (finish every Mobile safety lesson) and Clean machine (pass the
  malware-defense quiz). The replaced `complete_lesson` and
  `submit_quiz_attempt` RPCs are re-revoked from `public`/`anon` and granted
  only to `authenticated`.
- Canonical content lives in `content/content-expansion.json`, is imported by
  `src/data/seed.ts`, and is mirrored into `supabase/seed.sql`. Run
  `npm run validate:content` before applying SQL.

Verification on this working tree: `npm run typecheck`, `npm run lint`,
`npm test -- --runInBand` (70 suites / 409 tests), `npx expo-doctor` (20/20),
`npx expo export --platform android`, and `bash supabase/tests/run-sql-tests.sh`
(`TOTAL_FAILURES=0`, `ALL_CHECKS_PASSED`) all passed. Native-device screenshots,
EAS build/submit, hosted Supabase checks and a visual review of new web captures
are **NOT RUN**.

### Make the first admin

The client cannot set `is_admin` (it is protected by RLS and a trigger). After
signing up normally:

- **Dashboard:** *Table Editor → public.profiles*, find your row and set
  `is_admin` to `true`.
- **SQL:**

  ```sql
  update public.profiles set is_admin = true where email = 'you@example.com';
  ```

Sign out and back in (or refresh the profile) so the app picks up the new role;
the app then boots admins straight to `/admin`. A non-admin who deep-links there
is redirected to learner Home. In demo mode the seeded demo account is already
an admin.

### Delete a user

After applying M14, open *Admin Console → Learners*. Each non-admin row and each open
deletion-request card has a **Delete** button. The confirmation explains that
the account, progress and badges are permanently removed; **Mark handled** still
only clears the review queue and leaves the account untouched. Admin and
self-deletion are rejected by the server RPC. The app uses the signed-in admin's
session for this — no `service_role` key is bundled or needed.

## Go live on Supabase

1. **Create a new Supabase project** in the dashboard.
2. **Run the schema** — in the SQL editor, execute `supabase/schema.sql` then `supabase/seed.sql`.
3. **Disable email confirmation** — under *Authentication → Providers → Email*, turn off confirmation for testing. With confirmation on, sign-up returns no session and the app shows "Account created. Check your email…".
4. **Set environment variables** — add the project URL and anon key to your `.env`:
   
   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=<your-project-url>
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   # Optional; inferred when both keys are set.
   EXPO_PUBLIC_BACKEND_MODE=supabase
   ```
   
   Then restart the dev server: `npx expo start -c`
5. **Create the first admin user** — the app cannot set `is_admin` from the client (RLS + trigger protection). Use the Supabase dashboard or SQL editor:
   - Dashboard: *Table Editor → public.profiles*, find your row and set `is_admin` to `true`.
   - SQL: `update public.profiles set is_admin = true where email = 'you@example.com';`
   - This is the only way an admin account is created — clients cannot edit this field.
   - In demo mode the seeded demo account is already an admin.
6. **For EAS builds** — create the two Supabase variables in the `preview`
   environment. Only names are shown here; paste each value at the CLI prompt.
   Do not put values in shell history, docs or logs.

   ```bash
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --environment preview --visibility sensitive
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --environment preview --visibility sensitive
   ```

   The CLI marks `env:create` as deprecated in favour of `env:set`; the commands
   above still work. Do not use `--visibility secret` for `EXPO_PUBLIC_*` values:
   they are embedded in the app and are public to anyone who installs it.
   `EXPO_PUBLIC_BACKEND_MODE` is optional. A build with no Supabase variables
   shows the configuration error screen, never demo mode.
7. **Build and test** — run `npx eas-cli@latest build -p android --profile preview`
   to create the APK. The app will connect to your real Supabase project, enabling
   real accounts, real leaderboard data and admin edits reaching students.
8. **Password-reset redirect** — set *Authentication → URL Configuration → Site URL*
   and add the same URL to *Redirect URLs*. Supabase sends reset links there; the
   app currently shows a "check your inbox" screen and does not consume the
   recovery token itself, so point this at a page you control.

`schema.sql` creates the tables, RLS policies, triggers and RPCs. Progress tables
are readable only by their owner; XP, levels, streaks, badges and admin flags are
server-owned and protected by a trigger. All writes that award points go through
security-definer RPCs, so a client cannot grant itself XP — and the internal helpers
(`award_xp`, `grant_badge`, `touch_streak`, `zero_award`) are additionally revoked
from the `authenticated` role so a client cannot call them directly. Challenge flags,
accepted answers and explanations are not granted to `authenticated` at all, and
hint text is released only through `list_challenge_hints` after a paid reveal.

`seed.sql` is generated from `src/data/seed.ts` and is idempotent (upsert by id).

## Supabase dashboard release checklist

Do these in the Supabase dashboard before real students use the app:

- [ ] **Email confirmation ON** — *Authentication → Providers → Email → Confirm email*.
      Keep it off only for local testing.
- [ ] **Minimum password length 12** — *Authentication → Providers → Email → Password settings*.
      This matches the client-side validation.
- [ ] **Password-reset redirect URL** — *Authentication → URL Configuration*: set
      *Site URL* and add it to *Redirect URLs*. The app shows a "check your inbox"
      screen and does not consume the recovery token, so use a page you control.
- [ ] **CAPTCHA / attack protection** — *Authentication → Attack Protection*. Enable
      CAPTCHA (Turnstile/hCaptcha) only if your auth flow sends a CAPTCHA token;
      otherwise keep it off so sign-in and sign-up keep working, and rely on the
      rate limits below.
- [ ] **Rate limits** — *Authentication → Rate Limits*: set limits for sign-ups,
      token refreshes and email sends that fit expected class size. The defaults
      are tuned for demos, not a full classroom.
- [ ] **Backups** — confirm *Database → Backups* is on and note the retention window.
- [ ] **Admin flag** — set `profiles.is_admin = true` for the teacher account only
      (see *Make the first admin*).

## Manual checklist (real-Supabase walkthrough)

Run this walkthrough against your real Supabase project to verify the full flow:

1. **Sign up** — register with name, email, 12+ char password. Confirm the address (or disable confirmation) and sign in.
2. **Onboarding** — complete skill level + at least one interest selection.
3. **Learning path** — navigate a path → module → lesson; complete the first lesson; verify XP + level update; verify badge grants (first-lesson).
4. **Quiz** — start a quiz attempt, answer questions (all 4 types), submit; verify pass/fail, score, XP award, badge grants (quiz-ace for 100%, first-catch if first challenge-related).
5. **Exercise** — complete an exercise; verify +60 XP, completed state, no double-award on repeat.
6. **Challenge** — submit a correct flag; verify +90 XP, first-catch badge, explanation rendered; verify hint costs (−10 XP per reveal); verify flag answer stays server-side (no `flag` column leakage).
7. **Streak** — verify streak tracking with local calendar days; test same-day repeat (idempotent), gap break (resets current, longest keeps max).
8. **Leaderboard** — verify weekly tab (last 7 days xp_events sum, clamped at
   0) and all-time tab (profile XP); verify the hero, top-three podium, 64px
   rows and pinned current user when outside the top eight. With M15 applied,
   also check the `xp_to_next` copy, positive `rank_change` after a climb,
   nickname display, hidden-user exclusion, the hidden caller's virtual rank
   and the empty-week copy.
9. **Profile** — verify stats (XP, level, streak, badges), completed modules, theme preference, notifications toggle.
10. **Account deletion request** — submit the request; verify `deletion_requested_at` is set in profiles; no automatic data erasure.
11. **Admin Console** — sign in as the admin user (`is_admin = true`); the app opens `/admin`.
    - **Overview** reads real aggregates from `admin_dashboard_stats` and shows the latest audit entries.
    - **Content** lists real rows; drafts are hidden from learners. Create or edit a module, lesson, quiz, question, exercise, challenge or badge. Every form validates required fields, unique order slots per parent, quiz questions before publishing, and challenge flags.
    - Challenge flags are typed once and stored as SHA-256 hashes. The admin UI never shows an existing flag or a quiz answer outside the question editor.
    - Unpublishing asks for confirmation and keeps learner progress. Saving an edit clears the offline content cache and invalidates the student queries.
    - **Learners** lists every account with role, join date and request status, and searches by display name. Admins can mark an account-deletion request handled (queue only) or permanently delete a non-admin account with a separate destructive confirmation. Self/admin deletion is blocked server-side. There is no impersonation and no XP editing.
    - **Activity** shows the audit feed; **Settings** contains only appearance, display name and sign out.
    - Sign in as a non-admin and deep-link to `/admin`; the app redirects to learner Home, and the server rejects admin RPCs regardless.

## Scripts

```bash
npm run start        # Expo dev server
npm run android      # open on Android
npm run ios          # open on iOS
npm run web          # open in the browser
npm run lint         # ESLint (eslint-config-expo)
npm run typecheck    # tsc --noEmit
npm test             # Jest
npm run test:watch   # Jest in watch mode
```

Run `npm run typecheck`, `npm run lint` and `npm test` before every milestone commit;
after schema or SQL changes, replay the whole `supabase/tests/` suite against a fresh
throwaway Postgres 18 cluster.

## Android preview APK (EAS)

`eas.json` defines three profiles:

| Profile | Output |
|---|---|
| `development` | Development client, internal distribution |
| `preview` | **APK**, internal distribution |
| `production` | **AAB** (`app-bundle`), auto-incrementing version |

`android.package` is `com.codebro.academy` in `app.json`; the current
`versionCode` is `2`.

### 1. Log in and link the project

```bash
npx eas-cli@latest login
# Run the next command only if app.json has no expo.projectId yet:
npx eas-cli@latest init
```

### 2. Create the preview environment variables

Only the two Supabase variables are required for the preview APK. Names only are
shown; paste each value at the CLI prompt and never commit or echo it.

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --environment preview --visibility sensitive
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --environment preview --visibility sensitive
```

`EXPO_PUBLIC_BACKEND_MODE` is optional. A demo build additionally needs
`EXPO_PUBLIC_BACKEND_MODE`, `EXPO_PUBLIC_DEMO_EMAIL` and
`EXPO_PUBLIC_DEMO_PASSWORD` in the same environment; no demo credentials are
bundled by default. A build without the Supabase variables shows the
configuration error screen — it never silently becomes a demo build.

### 3. Build the APK

```bash
npx eas-cli@latest build -p android --profile preview
```

EAS prints a build page and an APK download link when the build finishes.

### 4. Install and smoke-test

Download the APK, enable *Install unknown apps* for the browser/file manager,
install it and open it. Check:

1. With the Supabase variables: sign-in screen loads, no **Demo mode** label and
   no configuration error screen.
2. As a non-admin: no admin destinations in learner chrome; deep-linking to
   `/admin` redirects to Home.
3. As an admin (`profiles.isAdmin` is true): the app boots to the `/admin`
   console with exactly Overview, Content, Learners, Activity and Settings.
4. With the Supabase variables removed from the environment and a new build:
   configuration error screen only, no **Demo mode** label and no admin screens.
5. With demo mode explicitly configured: **Demo mode** label is visible.

### 5. Troubleshooting

| Symptom | What to do |
|---|---|
| `Not logged in` | Run `npx eas-cli@latest login`. |
| Project not linked / no `expo.projectId` | Run `npx eas-cli@latest init`. |
| Configuration error screen | Create both preview variables above and rebuild; env changes are baked into the APK. |
| URL reported invalid | `EXPO_PUBLIC_SUPABASE_URL` must be `https` on a `*.supabase.co` host. |
| `env:create` says the variable exists | Use `--force` only when intentionally replacing that variable. |
| Build stays queued | Free plans are queued behind paid builds; wait, or retry later. |
| Install blocked by Android | This is a sideloaded internal APK; allow *Install unknown apps* and accept the Play Protect warning. |
| New APK will not install over old one | Increase `android.versionCode` in `app.json` and rebuild. |
| Admin screen reachable unexpectedly | Confirm the account has `isAdmin`; client guard is convenience only and RPCs re-check it. |

Free-plan builds are queued and can take several minutes. This preview APK is
for sideloading and testing only; it is not a Play Store artifact. Updates are
manual: users must install each new APK, and `versionCode` must increase.

### 6. Production AAB (Play Store)

Use the `production` environment and the AAB profile. The AAB cannot be sideloaded
directly; upload it to Play Console or use a preview APK for direct install.

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --environment production --visibility sensitive
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --environment production --visibility sensitive
npx eas-cli@latest build -p android --profile production
```

### 7. Local verification before a build

```bash
npx tsc --noEmit
npx expo lint
npx jest --runInBand
npx expo-doctor
npx expo export --platform android
```

## Project structure

```
src/
  app/                    # Expo Router routes only
    (auth)/welcome.tsx
    (auth)/sign-in.tsx, register.tsx, forgot-password.tsx, recovery.tsx
    onboarding.tsx
    (tabs)/home|learn|challenges|profile.tsx
    settings.tsx, leaderboard.tsx, streak.tsx
    module/[moduleId].tsx, lesson/[lessonId].tsx, exercise/[exerciseId].tsx,
    challenge/[challengeId].tsx
    admin/                  # Admin Console shell + six destinations
      _layout.tsx, index.tsx, content/index.tsx, learners.tsx,
      leaderboard.tsx, activity.tsx, settings.tsx, users.tsx (redirect),
      debug-nav.tsx (dev)
  components/             # App components (auth scaffold, bottom nav, brand, admin)
    ui/                   # Design-system primitives (+ lesson-block renderer)
    module-icon.tsx, challenge-icon.tsx, challenge-payload.tsx
  data/                   # Seed content + demo fixtures
  hooks/                  # useHardwareBack, use-learning, use-exercise, use-quiz,
                          # use-challenges, use-gamification (streak, leaderboard,
                          # badges, completed modules, delete request)
  lib/                    # Tokenizer, XP, streak, quiz scoring, exercise runner,
                          # challenge helpers, progression (shared by both
                          # backends), lock reasons
  services/
    backend/              # One interface: demo + Supabase implementations
    supabase/client.ts    # Lazy Supabase client (AsyncStorage session)
    env.ts                # Env-only backend switch
    query-client.ts
  store/                  # Zustand stores (auth, settings)
  theme/                  # Tokens + ThemeProvider
  types/                  # Shared domain types
assets/images/            # App icon, adaptive icon, splash, notification icon
supabase/                 # schema.sql + seed.sql + tests/ (SQL verification)
__tests__/                # Feature tests (scoring, XP, streak, quiz validation)
```

## Design system

Tokens live in `src/theme/tokens.ts` and were transcribed from Figma:

| Token | Light | Dark |
|---|---|---|
| background | `#F8FAFC` | `#0B1120` |
| surface/card | `#FFFFFF` | `#151F32` |
| surface/secondary | `#F1F5F9` | `#1E293B` |
| border | `#E2E8F0` | `#334155` |
| text/primary | `#1E293B` | `#F8FAFC` |
| text/secondary | `#64748B` | `#94A3B8` |
| brand/primary | `#2563EB` | `#3B82F6` |
| brand/accent | `#0E7490` | `#22D3EE` |
| adminAccent | `#6D28D9` | `#C4B5FD` |

Typography: Inter (400/500/600/700) for UI, Roboto Mono (400/500/700) for stats,
tags and code. Icons: Lucide (`lucide-react-native`), 1.8–2.2 stroke.

Layout baseline: 390×844 iPhone frames from Figma, 24px screen padding, 64px
header with 44px icon buttons, 52px buttons, 16px-radius cards, 5px progress
tracks and a 58px bottom nav plus the device safe-area inset.

## Accessibility

- Every icon-only control has an `accessibilityLabel`; buttons expose disabled/busy state.
- Segmented control uses radio semantics, tabs use `accessibilityRole="tab"`.
- Progress bars expose `accessibilityValue`.
- Text contrast is verified in `src/theme/__tests__/tokens.test.ts` (WCAG AA).
- Layouts scroll on small screens (tested at 360×640 as well as 390×844).
- The non-pressable `Card` branch forwards `accessible` / `accessibilityLabel`, and the
  shared `LevelUpBanner` announces the new level (`"Level N unlocked"`) to screen readers.
- Controls meet a 44px minimum touch target; text scales to 130% app-wide, and
  admin chrome is checked at 130% and 200% without clipping.

## Notes

- `ios/` and `android/` are generated by Continuous Native Generation. Never edit them
  by hand — change `app.json` or config plugins instead.
- Adding native modules requires a development build:
  `npx expo run:android` / `npx expo run:ios`, or an EAS `development` build.
- Expo Go supports everything used through M6 (no custom native modules yet).
