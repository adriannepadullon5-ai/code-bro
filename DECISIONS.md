# Decisions

Running record of product and engineering choices. Each milestone appends here.

## M1 — App shell

### Design source

The Figma file `CODEBRO - COMPLETE DESIGN` (`pRYypHlRADHnF5EYBcR7Ka`) is the visual
source of truth. Light and dark variants exist for every major screen. Tokens were
transcribed from Figma variables, not approximated from screenshots.

Figma covers the student app plus an admin suite. The admin suite is **out of scope
through M8**; content is seeded through `seed.sql` / JSON. A simple admin UI is an
optional **M9**.

Screens with no Figma frame are built from the same tokens and patterns:

- Splash / boot
- Skill level + interests onboarding
- Code exercise

### Design tokens

- Semantic palette matches Figma exactly (see `src/theme/tokens.ts`).
- Extra semantic colors absent from Figma (`success`, `warning`, `danger`, `info`,
  code-block surfaces) are derived from the same slate/blue/cyan palette.
- Type scale follows the observed 10–36px range. Inter for UI, Roboto Mono for
  numerals, tags and code.
- Spacing and radii use the values present in the frames (4–48, 8–100). No arbitrary
  values are introduced in components.

### Theme handling

- Preference is `system | light | dark`, persisted in AsyncStorage through Zustand.
- The root layout waits for store rehydration **and** font loading before rendering,
  so there is no flash of the wrong theme or fallback font.
- `expo-status-bar` follows the resolved scheme; `expo-system-ui` sets the Android
  window background to the theme background.

### Fonts and icons

- Inter and Roboto Mono load at runtime with `expo-font` from
  `@expo-google-fonts/*`. No custom font files are committed.
- One icon set: `lucide-react-native`, chosen because the Figma icons (shield-check,
  mail-warning, key-round, crosshair, etc.) map directly to Lucide names.

### Navigation

- Expo Router with a root stack:
  `boot (/) → (auth)/welcome → (tabs)/home|learn|challenges|profile`
  plus stack screens `settings`, `leaderboard`, `streak`.
- The tab bar is a custom component (`src/components/bottom-nav.tsx`) matching the
  Figma 84px bar: 58px content + device bottom inset, top hairline, 21px icons,
  10px labels, active brand color.
- Tab route names are `home`, `learn`, `challenges`, `profile`. The boot route lives
  at `/` and redirects, avoiding a route collision with the tab home screen.
- **Typed routes are disabled.** Generated `.expo/types` files are not available to
  `tsc --noEmit` in a clean checkout/CI run; string hrefs keep type-checking
  deterministic. Re-enable later with generated route types if CI starts the dev
  server before type-checking.
- React Compiler is disabled in `app.json` for M1 to keep the build surface small.
  It can be enabled after the feature set stabilizes.

### Android specifics

- `edgeToEdgeEnabled: true`; every screen uses `SafeAreaView` with explicit edges.
  Tab screens omit the bottom edge because the tab bar owns that inset.
- The hardware back button is handled in the tabs layout: back from Learn,
  Challenges or Profile returns to Home; back on Home exits the app. Stack screens
  (Settings, Leaderboard, Streak) use native stack back.
- Layouts scroll and were checked at 360×640 and 390×844.

### Backend switch

- `src/services/backend/types.ts` defines the single `Backend` interface: auth,
  content, quizzes, exercises, challenges, gamification.
- `src/services/env.ts` chooses demo vs Supabase from
  `EXPO_PUBLIC_BACKEND_MODE`; invalid/missing Supabase keys fall back to demo.
- M1 ships the interface, env switch and factory with stub implementations. M2 adds
  the real demo backend (AsyncStorage) and Supabase client without changing screens.
- This guarantees the app boots in Expo Go with zero configuration while keeping
  Supabase as the production path.

### Code display and exercises

- `CodeBlock` is read-only and uses a small dependency-free tokenizer
  (`src/lib/code-highlight.ts`) for keywords, strings, numbers, comments, functions,
  types and operators. It supports JS/TS/TSX, JSON, SQL, Bash, Python and plain text.
- No syntax highlighting dependency is shipped, keeping the bundle small.
- **No arbitrary code execution.** M5 validates exercises with a safe
  `runExercise` checker backed by required/forbidden patterns and a minimum length
  (mock runner). Real code is never executed on the device or server.

### Accessibility and states

- All icon-only buttons require a label; buttons expose disabled/busy state; tabs
  and segmented controls use proper roles; progress bars expose values.
- Reusable `LoadingState`, `EmptyState` and `ErrorState` are part of the UI kit and
  are used by the Learn and Challenges tabs in M1.
- Contrast is unit-tested (WCAG AA) for both palettes.

### Known M1 limitations

- Welcome actions open the demo shell directly; M2 routes them through auth.
- Dashboard and Profile show seeded demo values; M2/M3/M7 replace them with real
  queries.
- Leaderboard and Streak are shell screens with empty states.
- `schema.sql` / `seed.sql` and the Supabase client are delivered in M2.

## M2 — Auth, onboarding and the data layer

### Auth flow and routing

- Registration asks for name, email, password and the terms checkbox. Skill level
  and interests are collected on a separate top-level `/onboarding` route, not
  inside `(auth)`.
- Reason: the auth group redirects signed-in users to the tabs, so a screen that
  requires a session cannot live there without a redirect loop.
- Onboarding is considered pending when `profile.interests.length === 0`. This
  avoids adding another profile column and keeps the rule identical in both
  backends. Onboarding requires at least one interest, so there is no skip path.
- The root layout performs a single gating effect:
  unauthenticated → `(auth)/welcome`; pending onboarding → `/onboarding`;
  otherwise the tabs. The boot route waits for the session and a minimum splash
  time, then replaces to the right destination.
- The password minimum is **12 characters**, matching the Figma helper copy
  ("Use 12+ characters"). The demo backend enforces the same rule.
- "Remember me" stores only the email address in AsyncStorage; passwords are never
  persisted by the app.
- The admin sign-in card is shown for design fidelity. It routes to Settings with
  a hint; the admin suite remains out of scope (optional M9).

### Backend and security model

- Both backends implement the same `Backend` interface. Demo persists users and
  progress in AsyncStorage; Supabase uses Auth, PostgREST and RPCs. Screens never
  know which one is active.
- Supabase sign-up with email confirmation enabled returns no session. The backend
  surfaces a clear "check your email" error instead of a fake success. The README
  documents disabling confirmation for local development.
- Gamification columns (`xp`, `level`, streaks, `last_active_on`, `is_admin`,
  `email`, `created_at`) are server-owned. A `protect_profile_fields` trigger
  restores them on client updates, so profile edits cannot inflate XP or grant
  admin rights.
- Every point-awarding write is a `security definer` RPC: `complete_lesson`,
  `submit_quiz_attempt`, `submit_exercise`, `submit_challenge_flag`,
  `reveal_challenge_hint`. RLS gives users read access only to their own progress
  rows; content tables are read-only to authenticated users.
- Quiz answers live in `quiz_questions` and are never returned by the client query;
  grading happens in Postgres. Repeated submissions of the same attempt are
  rejected, and a quiz only awards XP the first time it is passed.
- Hints deduct XP through `award_xp(-cost)` and are idempotent per hint.
- Weekly leaderboard is computed from `xp_events` in the last 7 days; all-time
  leaderboard uses `profiles.xp`. Only display name, initials, XP and level are
  exposed.

### Progression rules

- Lessons unlock in order inside a module, modules unlock in order inside a path,
  and a path unlocks when the previous path is fully complete.
- The rules live in `src/lib/progression.ts` and are used by the demo backend, the
  Supabase backend and the SQL helpers (`lesson_unlocked`, `module_unlocked`,
  `path_unlocked`). One rule set, three enforcement points.

### Seed content

- `src/data/seed.ts` is the single source of truth. `supabase/seed.sql` is generated
  from it and upserts by id, so re-running is safe.
- Minimums met: 2 paths, 4 modules, 12 lessons, 3 quizzes (30 questions),
  10 challenges, plus 20 hints, 2 exercises and 4 badges.
- Content is original defensive-security material (phishing, passwords, browsing,
  privacy) and never includes real malware or live attack instructions.

### SQL validation

- `schema.sql` and `seed.sql` were applied to a throwaway PostgreSQL 18 cluster with
  stub `auth.users` / `auth.uid()` and Supabase roles, then exercised end to end:
  sign-up trigger, lesson completion and locking, quiz grading, exercise checks,
  flags, hints, leaderboards, profile protection and cross-user RLS.
- Fix found during validation: `get_leaderboard` used OUT parameter names
  (`display_name`, `initials`, `xp`, …) that collided with CTE columns in PL/pgSQL.
  `#variable_conflict use_column` resolves names as columns first while keeping
  `p_scope` readable.

### Tests

- Added unit tests for quiz scoring (all four question types, partial credit,
  pass threshold), XP/level math, streak transitions, exercise pattern validation
  and content progression.
- Added an end-to-end demo-backend suite covering auth, onboarding state, content
  locking, lesson XP, quiz pass/retry, challenge flags and hint costs, exercise
  validation, badges and leaderboard ranking. Suite count is now 7 suites /
  52 tests.
- Supabase is exercised through the SQL checks above (triggers, RPCs, RLS, profile
  protection); UI-level auth flows are covered by manual smoke tests and the web
  export.

## M3 — Learning paths, module detail and lesson viewer

### Learn overview and module detail

- The Learn tab groups modules under paths and adds search + a segmented filter
  (all / in progress / completed). Module cards show progress bars and terminal
  icons (lock / check / play).
- New root stack screens `module/[moduleId]` and `lesson/[lessonId]` (no bottom
  nav) so the lesson viewer can own the back stack: back from the lesson viewer
  pops to module detail, the module screen keeps its own back behaviour.
- Locked modules and lessons render a lock state plus a short reason
  (`src/lib/lock-reason.ts`): "Complete “X” to unlock …" naming the predecessor,
  falling back to module / path level wording.

### Lesson blocks

- Lesson bodies are authored as structured JSON blocks and rendered through a
  single defensive `LessonBlockView` (`src/components/ui/lesson-block.tsx`) for
  heading, paragraph, code, callout and list blocks. Unknown block types render
  a graceful "not available yet" notice rather than crashing the screen.

### Completion idempotency and badge grants

- `complete_lesson` (demo + Supabase RPC) now checks for an existing completion
  row before awarding, returning `xp_awarded: 0` on repeats. The demo backend
  mirrors this and the Supabase RPC guards the insert.
- Completing a lesson that finishes its module now grants `badge-module-master`;
  solving the first challenge grants `badge-first-catch`. Both backends and the
  SQL RPCs were updated.

### Seed gap closed

- The M3 user-approved content gap brought the seed up to the plan minimums: 4
  exercises (adding sender-domain extraction and email redaction) and 6 badges
  (adding module-master and first-catch).

### Verification

- Headless web smoke against the production web export (Chromium `--headless`,
  `--dump-dom --virtual-time-budget`) with a seeded demo session: Learn, Module
  Detail, Lesson Viewer, locked module and the 360×640 viewport all rendered the
  expected copy and states.
- Lesson completion idempotency was verified twice: in the demo-backend test
  suite and by running `complete_lesson` three times against the throwaway
  PostgreSQL 18 cluster (XP stayed at the lesson reward, one completion row).

## M4 — Quiz engine and results

### Quiz scope

- M4 ships the quiz **taking** and **results** screens only. Exercises,
  challenges, leaderboard, streak and badge screens stay in M5–M7, as approved.

### Question types and grading

- All four question types render through one defensive flow: multiple choice uses
  selectable option rows, true/false uses boolean choices, fill-in-the-blank and
  code-output prediction use single-line text inputs. Multiple choice and true/false
  answers are stored as strings / booleans; text answers as strings.
- Grading is server-side only (`check_quiz_answer` / `submit_quiz_attempt` RPCs in
  Postgres, matching logic in the demo backend via `scoreQuiz`). The client never
  receives correct answers: "Check answer" calls `check_quiz_answer` for that one
  question and receives only `{ correct, explanation }`. That call never completes
  the attempt, so the learner can check every answer and then submit the whole
  attempt once at the end.
- Answers are normalized (trim + lowercase + whitespace collapse) before comparison,
  with accepted-answer lists for fill-in-the-blank variants.

### Timer and expiry

- Untimed quizzes never expire. The timed quiz (`quiz-everyday`, 300s) counts down
  and auto-submits through the normal submit path when the limit passes; backgrounding
  the app auto-submits as well. The client must not be able to bypass the limit by
  force-closing the attempt.
- The Postgres RPC marks an attempt that was submitted after the time limit as not
  passed, so expiry can never award XP or badges; the demo backend mirrors it.

### XP idempotency

- Quiz XP is awarded once per quiz pass (`firstPass` in the demo backend, the
  `v_previous_pass` guard in the RPC). Retaking a passed quiz awards nothing new.

### Results

- Score ring (react-native-svg arc), pass tag, heading, XP + correctness stats,
  one-thing-to-revisit recommendation and retry / continue / review actions.
- "Review answers" expands an inline per-question review (your answer, correctness,
  explanation) using the graded payload; the results screen is reached from the
  attempt it just submitted rather than by deep link.
- Retry starts a fresh attempt and routes to the new attempt's results screen.

### Verification

- Unit tests for timer helpers (`elapsedSeconds`, `remainingSeconds`, `isQuizExpired`),
  quiz scoring / pass threshold / XP idempotency, per-answer checking, timed-quiz
  expiry and the no-leak guarantee in the demo suite. Three SQL checks run against
  PostgreSQL 18: `quiz_xp_idempotency.sql` (second pass awards no XP),
  `check_quiz_answer.sql` (one-answer grading never completes the attempt or exposes
  the answer) and `quiz_expiry.sql` (an expired attempt fails and earns nothing).
- Headless web smoke of the quiz taking screen and the unlocked quiz card at
  390×844 and 360×640 against the web export.


## M5 — Code exercises

### Scope and placement

- M5 ships the exercise workspace only. Challenges, leaderboard, streak and badge
  screens remain in M6–M8.
- Figma has no dedicated exercise frame, so the workspace reuses the existing
  tokens and patterns (24px padding, 16px cards, 52px primary button, Roboto Mono
  for code). It is a root stack route (`exercise/[exerciseId]`) reached from the
  new "Practice" section on module detail.

### Safe runner

- `runExercise` (`src/lib/exercise-runner.ts`) is the single mock CodeRunner. It
  checks minimum length, forbidden patterns and required patterns. It never
  evaluates, imports or executes submitted code, and the success payload includes
  `Checks passed · no code was executed`.
- The Supabase `submit_exercise` RPC implements the same checks in Postgres. Both
  backends award the exercise reward once and return `xp_awarded: 0` on repeats.

### Editor and hints

- The editor is a native multiline `TextInput` styled with Roboto Mono, a synced
  line-number gutter, no autocorrect / autocapitalize / spellcheck, and a
  reset-to-starter action. Read-only `CodeBlock` remains for lesson content and
  quiz snippets; editing uses the platform keyboard.
- Hints are revealed one at a time and are **free** (no XP penalty). The
  `submitExercise` signature keeps `hintsUsed` for future scoring, but neither
  backend deducts XP for hints today.
- Android hardware back and the close button confirm before discarding edits.
  On web the confirmation is skipped because `Alert` is a no-op there.

### Completion and navigation

- `Exercise` now carries `isCompleted`; `listExercises(moduleId)` was added to the
  shared service. The demo backend reads `passedExercises`, Supabase reads
  `exercise_submissions` (RLS: own rows only).
- Module detail shows one practice card per exercise with Start / Completed state.
- A completed exercise shows an already-completed banner. "Practice again" resets
  the editor into an active attempt so "Run checks" is available without
  re-awarding XP.

### Verification

- `npx tsc --noEmit` and `npx expo lint` are clean; `npx jest` is 10 suites /
  80 tests. Added demo tests for exercise completion reporting and kept the
  existing runner / idempotency coverage.
- `supabase/tests/exercise_submission.sql` runs as the real `authenticated` role
  (not the earlier `set local role` pattern) and verifies too-short / forbidden
  rejection, a 60 XP first pass, a 0 XP repeat, one submission row and one XP event.
- Headless web smoke at 390×844 and 360×640: module practice card, exercise
  workspace, end-to-end pass with +60 XP persisted in the demo state, completed
  banner, "Practice again" restoring "Run checks", and a repeat pass showing
  "No extra XP".


## M6 — Challenges

### Scope and placement

- M6 ships the student challenge flow: catalog (`(tabs)/challenges`), challenge
  detail / solve (`challenge/[challengeId]`) and the success state. Leaderboard,
  streak and badge screens stay in M7–M8.
- Figma frames used: `Challenges catalog` (`1:3358` light / `1:1348` dark),
  `Challenge activity` (`1:3303` / `1:1293`) and `Challenge success`
  (`1:3244` / `1:1234`) in `CODEBRO - COMPLETE DESIGN`.

### Catalog

- The tab header is "Practice lab" (shield tile left, trophy → leaderboard right),
  with H1 "Practice makes safer" and the subtitle from Figma.
- Figma's "Your weekly goal 2 / 5" card needs solve timestamps, which the data
  model does not keep. It becomes "Your progress" with `solved / total` and a
  progress bar instead of inventing a weekly window.
- The featured card is the first unsolved challenge, falling back to the first
  challenge when everything is solved. The rest of the catalog lives under
  "Keep practicing" with a solved check instead of a chevron; the featured
  challenge is not repeated in the list.
- Rows expose "Title, solved" as their accessibility label so the solved state is
  not icon-only.

### Detail and success

- The Figma activity frame is a multi-message selection puzzle. The data model
  stores one free-text flag per challenge, so the screen keeps the same visual
  hierarchy but renders the evidence (`email` / `text` / `code` / `logs`), an
  answer input, then the paid hint card and the submit button.
- Hints show the price on the button (`Reveal hint 1 · −10 XP`) and reveal in one
  tap. The backend charges once and makes repeats free, so an extra confirmation
  dialog would add friction without adding safety.
- Wrong flags show inline feedback and keep the typed answer. The submit button is
  disabled only when the input is empty.
- A correct flag opens the success view: 96px emblem, category/solved tag, XP and
  `solved / total` stats, the explanation, then Continue (back) and Practice
  another (next unsolved challenge, or the catalog).
- Revisiting a solved challenge shows an "Already solved" review state with the
  evidence and a catalog action. It deliberately omits the explanation: the
  explanation only travels in `ChallengeResult` for a fresh solve.

### Answer secrecy

- `Challenge` never carries the flag or explanation; `ChallengeDetail` adds only
  the evidence payload.
- The first UI consumer exposed a backend gap: `challenges` was granted wholesale
  to `authenticated` (including `flag`, `accepted_flags`, `explanation`) and
  `challenge_hints` exposed every hint's text before payment. M6 closes this in
  both backends:
  - Supabase grants `select` only on the public challenge columns; the answer
    columns are denied. `challenge_hints` has no client `select` grant.
  - `list_challenge_hints()` is a security-definer RPC that returns every hint's
    id, price and revealed state, with `hint_text` only for the current user's
    paid reveals. The Supabase service reads hints through it.
  - The demo backend returns an empty `text` for unrevealed hints. The reveal
    mutation is still the only source of the text.
- The payload stays readable because it is the puzzle the learner must inspect.

### Navigation and verification

- Android hardware back and the close button confirm before discarding a typed
  answer. The confirm is skipped on web because RN Web's `Alert` is a no-op.
- `npx tsc --noEmit` and `npx expo lint` are clean; `npx jest` is 11 suites /
  87 tests. Added challenge-helper tests and demo tests for hint secrecy and
  catalog solve state.
- `supabase/tests/challenge_flag.sql` runs as the real `authenticated` role and
  verifies wrong-flag rejection, +90 XP on the first solve, 0 XP on repeats,
  hint costs charged once, `badge-first-catch`, the hint RPC's text gating and
  denied access to `flag` / `accepted_flags` / `explanation` / `challenge_hints`.
  A second user then switches `request.jwt.claim.sub` and confirms the hint RPC
  still returns all 20 hints with zero unlocked texts, zero solves and zero
  reveals — paid content does not leak across accounts.
- Headless web smoke at 390×844 and 360×640 covered the catalog, a detail page,
  a paid hint (−10 XP), a correct flag (+100 XP), the success view, Continue
  (`2 / 10`), wrong-flag feedback and the already-solved review state.

## M7 — Gamification and profile

### Levels and XP floor

- Level thresholds live in one place on the client (`src/lib/xp.ts`, `XP_PER_LEVEL =
  500`) and are mirrored by `public.level_for_xp` in SQL; change both together.
- Every XP-earning result returns the same award payload shape
  (`xpAwarded` / `xp` / `level` / `previousLevel` / `leveledUp` on the client; the
  snake_case aliases on the SQL side). The level-up celebration is the single shared
  `LevelUpBanner`, rendered by the lesson, quiz, exercise and challenge success
  screens; it renders nothing unless the backend reported a real level change.
- **XP floor rule:** profile XP never goes below zero. Hint reveals that the learner
  cannot afford are blocked with a clear error instead of charging a partial amount.
  `award_xp` clamps to `greatest(0, …)` and records only the applied delta, so a
  blocked or clamped spend can neither create a phantom negative balance nor distort
  the weekly leaderboard. Covered by unit tests and
  `supabase/tests/m7_gamification.sql`.

### Streak timezone rule

- Learners report their own local calendar day to the backend (`p_today`, default
  `current_date`). All streak writes (`touch_streak`, activity RPCs, quiz XP paths)
  use that value, and `activity_days` stores it under `(user_id, active_on)`.
- One activity per local day; a same-day repeat is idempotent and does not extend the
  streak. A gap resets the current streak while `streak_longest` keeps the historical
  maximum.
- The streak therefore follows the device timezone, never the server clock; the
  weekly view is built from the same local date. `touch_streak` additionally rejects
  activity dates more than one day from the server clock (`current_date ± 1`) so a
  stale or fabricated client day cannot move the streak arbitrarily.

### Challenge throttling and solved explanations

- After five wrong flag guesses for a challenge, a rolling 30-second cooldown applies;
  each further wrong guess restarts the window and a correct guess during cooldown is
  also held until the window expires. Attempts are logged in
  `challenge_attempts`; the response carries `throttled`, `retry_after_seconds` and a
  clear message.
- The already-solved review state shows the explanation, because the learner already
  earned it — it is the same payload a fresh solve returns, not a new grant.

### Leaderboard window

- Weekly rank is the sum of `xp_events.amount` for the last seven days
  (`created_at >= now() - interval '7 days AND <= now()`), clamped at zero; all-time
  rank uses profile XP. The weekly window is intentionally rolling, not calendar-week
  based, and future-dated events are excluded.

### Deletion and internal RPC isolation

- Account deletion requests are queued: `request_account_deletion()` stamps
  `profiles.deletion_requested_at` once and nothing is erased automatically (demo-mode
  acceptable; Supabase keeps the queue for support to consume later).
- The internal helpers (`award_xp`, `grant_badge`, `touch_streak`, `zero_award`) are
  revoked from the `authenticated` (and `anon`) roles after the blanket
  `grant execute on all functions` so clients cannot call them directly. Security
  definer RPCs still call them internally, because the functions run as the owner.

### Verification

- `supabase/tests/m7_gamification.sql` covers level thresholds, the XP floor, hint
  charge-once, throttle activate/release, streak continue/same-day/break via
  `p_today`, streak summary, leaderboard window and column exposure,
  deletion-request recording, client denial of internal helpers and writes to
  `activity_days` / `challenge_attempts`.
- `supabase/tests/challenge_flag.sql` was updated for the `xp_awarded` award field and
  the missing quiz `correct_count` grading bug in `submit_quiz_attempt`.
- Jest is 14 suites / 110 tests (levels, streak, badges, weekly window, theme
  persistence, demo gamification). Typecheck, lint and Jest are green; all seven SQL
  suites pass against a throwaway PostgreSQL 18 cluster.
- Headless web smoke (Chromium) on the web export verified streak, weekly and
  all-time leaderboard (incl. pinned current user), profile, settings (theme + notifications
  + deletion), level-up banner, already-solved explanation and the throttle state at
  390×844 and 360×640, with no horizontal overflow.

## M8 — Offline, accessibility and release

### Offline read cache and write queue

- Content reads (overview, module, lesson, quiz bundle, challenge list/detail) are served
  through `useOfflineQuery` (`src/lib/offline-cache.ts` + hook): last successful fetch in
  AsyncStorage under `codebro.offline.*` with a 5-minute stale window; stale entries
  refetch once back online, fresh ones are served offline.
- Progress writes that fail while offline (lesson completion, quiz attempt, exercise
  submission, flag solve) are enqueued in `src/lib/offline-queue.ts` and replayed by
  `useOfflineSync` through the same backend service interface. Replay is idempotent for
  every queued write kind (backend treats completions / attempts / solves as no-ops beyond
  the first award), so a retried write cannot double-award XP.
- Answers and correct flags are never read from cache or written to the queue.

### Accessibility pass

- Non-pressable `Card` forwards `accessible` / `accessibilityLabel` (the pressable branch
  already exposed button semantics).
- Shared `LevelUpBanner` exposes a screen-reader announcement (`"Level N unlocked"`) via the
  card label.
- Icon-only controls, tabs, segmented radios, progress bars, inputs and the code editor
  carry labels / roles / values; 44px minimum touch targets; dynamic type up to 130%.

### Release prep

- `eas.json`: `preview` = internal distribution Android **APK**; `production` = Android
  **AAB** with auto-incrementing version. `android.package` = `com.codebro.academy`, version
  `0.1.0`, adaptive icon + splash + notification assets present.

### Verification

- Jest is 17 suites / 122 tests (added offline cache/queue suites and the `LevelUpBanner`
  suite). Typecheck, lint and Jest are green; all seven SQL suites pass against a throwaway
  PostgreSQL 18 cluster (M8 changed no SQL).

## M9 — Admin suite

### Scope decisions (approved intake)

- Admin entry: in-app only for users with `is_admin = true` (set via the Supabase dashboard
  on `public.profiles.is_admin`; clients cannot self-assign). Deep-links to admin routes
  redirect non-admins. Hiding screens is a convenience only — the server enforces.
- Editors (lesson, quiz, question, exercise, challenge, badge) are built as Module-editor
  extensions reusing the module editor pattern and the student design tokens. Recorded as
  "not in Figma".
- Pending reviews = draft content (`is_published = false`) + unhandled account-deletion
  requests (`deletion_requested_at` set and `deletion_request_handled_at` still null).

### Security rules (implemented in M9 SQL milestone)

- `public.admin_audit_log` table (admin id, action, entity, entity id, timestamp, before /
  after jsonb) with an internal security-definer `admin_audit` writer; every admin write
  appends one row. No client grants on the table (RLS enabled, no client policy); reads go
  through the admin-only `admin_get_audit_log` RPC.
- Every admin RPC (`admin_dashboard_stats`, `admin_get_audit_log`, `admin_list_content`,
  `admin_list_users`,
  `admin_save_*`, `admin_set_published`, `admin_get_quiz_questions`,
  `admin_handle_deletion_request`, `admin_delete_user`) is security definer with `set search_path = public` and
  raises `insufficient_privilege` unless `public.is_admin()` (auth.uid() + protected
  `profiles.is_admin`) is true.

### Analytics decisions

- Active learner = any `xp_events` row in the last 7 days.
- Completion rate = share of users with at least one lesson completion.

### Verification

- `supabase/schema.sql` (M9) adds content `is_published` columns (default true), profiles
  `deletion_request_handled_at`, the unique lesson `order_index` index per module, the admin
  audit log, admin RPCs and grants. `supabase/tests/admin_suite.sql` covers non-admin denial
  on every admin RPC, admin create/publish audit flow, duplicate-order rejection and deletion
  handling. All eight SQL suites pass against a throwaway PostgreSQL 18 cluster.
- Jest is 19 suites / 137 tests (M9 prep error-mode backend, offline-sync guard, env mode
  tests; M9 (b) admin service layer added with its own suite). Typecheck and lint green.

### Milestone (c) — dashboard and content lists

- Admin entry lives in Settings and renders only when `profile.isAdmin`; `/admin` and
  `/admin/content` are registered in the root stack.
- `src/lib/admin-access.ts` is the deep-link guard: signed-out visitors go to welcome,
  signed-in non-admins go to the student home, admins pass. The server still re-checks
  `is_admin` on every admin RPC, so this is convenience only.
- Dashboard shows real aggregates from `admin_dashboard_stats` (learners, 7-day active,
  completion rate, pending reviews, library counts) and the latest `admin_get_audit_log`
  entries. Content library lists one entity at a time through `admin_list_content`
  (`module`, `lesson`, `quiz`, `exercise`, `challenge`, `badge`) with all / published /
  draft filters.
- The demo backend now treats the seeded demo account as an admin, enforces the same
  admin checks on every admin method, and lists every seeded entity. `resetDemoBackend`
  clears the in-memory audit trail.
- Verification: typecheck and lint clean; Jest 20 suites / 144 tests; all eight SQL
  suites pass on a fresh PostgreSQL 18 database; web bundle renders `/admin` and
  `/admin/content` at 390×844 and 360×640 against demo data, a non-admin deep link lands
  on the student home, a signed-out deep link lands on welcome, and the draft filter
  shows its empty state. Screenshots were captured but not visually reviewed by the
  model; admin screens still need a pass on a real device.

### Milestone (d) — editors and content writes

- **Challenge flags are hashes only.** `public.challenges` stores `flag_hash` and
  `accepted_flag_hashes text[]`; the plaintext `flag` / `accepted_flags` columns are
  backfilled and dropped by the schema migration. Normalisation is
  `sha256(lower(btrim(regexp_replace(flag, '\s+', ' ', 'g'))))`, shared by flag submission
  and the admin write (`challenge_flag_hash` is revoked from clients). Hash columns are not
  granted to `authenticated`, stripped from `admin_list_content` / `admin_set_published`
  payloads, and never written to `admin_audit_log`. Editing a challenge with a blank flag
  field keeps the existing hash; creating one requires a flag.
- **Quiz answers stay admin-only.** `quiz_questions` is revoked from `authenticated` and
  re-granted column by column without `correct_answer` / `accepted_answers`. Only
  `admin_get_quiz_questions` returns the full row, and the question editor is the only place
  those values are displayed.
- **Editor routes.** Content editors live at `/admin/content/[entity]/[id]` (id `new` creates)
  with a nested `/admin/content/quiz/[id]/questions/[questionId]` for questions. Content IDs
  are derived from the title/slug while creating and are read-only afterwards, because the
  id is the upsert key. Lesson bodies use a small block editor (paragraph, heading, code,
  callout, list) over the existing `LessonBlock` union.
- **Validation.** `src/lib/admin-validation.ts` mirrors the server checks for fast field
  errors: required id/slug/title/parent, positive unique `order_index` inside the parent,
  quiz needs at least one question before publishing, multiple-choice answer must be one of
  the options, true/false needs a boolean, fill-in/code-output needs an answer, and a new
  challenge needs a flag. The SQL RPC remains authoritative.
- **No prerequisite graph.** The content model only has unlock order (path → module → lesson
  order), so “no prerequisite cycles” reduces to “no duplicate `order_index` inside the same
  parent”. Unique indexes enforce it for lessons per module and modules per path. If a real
  prerequisite graph is added later, cycle detection belongs in SQL.
- **Exercise validators are not editable in M9.** The form preserves an existing validator
  on edit; a new exercise gets `{ successMessage: 'Checks passed.' }` in the demo backend and
  `{}` in Supabase until a validator editor exists.
- **Publishing is the destructive boundary for content.** There is no content hard-delete RPC. Unpublishing asks
  for confirmation, hides the row from learners, and keeps progress/XP. Publish and unpublish
  both append an audit row.
- **Cache invalidation.** `src/lib/admin-cache.ts` removes the offline keys `overview`,
  `challenges`, `module:*`, `lesson:*`, `quiz:*`, `challenge:*` and invalidates the
  `learning`, `challenges`, `quiz`, `gamification` and `admin` query caches after every
  admin write, so offline devices cannot serve stale content or a stale publish state.
- **Demo parity.** The demo backend stores admin-managed content in `DemoState.content`
  (seeded lazily for older states), hashes flags with `src/lib/hash.ts`, filters unpublished
  rows from every student read, and implements the same editor methods behind
  `AdminService`. `src/services/backend/__tests__/admin-e2e.test.ts` drives an admin create +
  publish, then a fresh learner sees and solves the content.
- **Verification.** `npx tsc --noEmit`, `npx expo lint` and `npx jest` are clean (24 suites /
  171 tests, including validation, cache invalidation, hashing and the admin→learner e2e).
  All eight SQL suites pass on a fresh PostgreSQL 18 database. The web bundle rendered the
  lesson, quiz and challenge editors at 390×844 and the new-module form and content library
  at 360×640; creating a badge through the form, publishing it, and unpublishing it through
  the confirmation dialog all updated the demo state. Screenshots were captured but not
  visually reviewed by the model; the editors still need a pass on a real device.

### Milestone (e) — learners and deletion requests

- **Users view data comes from one admin-only RPC.** `admin_list_users(p_search)` returns
  display name, level, XP, current streak, completed lessons, published-lesson total, join
  date, the deletion-request timestamps and `is_admin`. It deliberately omits email and any
  write surface: admins can review accounts, never impersonate a learner or edit XP. Search
  matches display names only (`ilike`), and rows with an open request sort first.
- **Progress is derived, not stored.** Completed lessons are counted from
  `lesson_completions`; the denominator is the number of published lessons, so the same
  numbers hold after content is unpublished. A learner with zero completions still appears.
- **Handling a request does not delete anything.** `admin_handle_deletion_request` only
  stamps `deletion_request_handled_at` and appends an audit row, matching the Settings copy
  (“support will confirm before anything is erased”). The confirmation dialog says the same
  thing, and the request disappears from the queue once handled.
- **No XP or role editing.** `is_admin` stays dashboard/SQL only and XP is earned through the
  gamification RPCs; the users view has no controls for either.
- **Demo parity.** The demo backend derives the same rows from `DemoState` (published lesson
  count, per-user progress), sorts open requests first and clears the request on handling.
  `src/services/backend/__tests__/admin.test.ts` covers non-admin denial, search, derived
  progress and the pending → handled transition.
- **Verification.** `npx tsc --noEmit`, `npx expo lint` and `npx jest` are clean (24 suites /
  172 tests); all eight SQL suites pass on a fresh PostgreSQL 18 database. The web bundle
  rendered `/admin/users` at 390×844 and 360×640: search filtered to one learner, the open
  deletion request showed the confirmation dialog, marking it handled removed the request
  from the queue, and the dashboard pending count dropped to zero. Screenshots were captured
  but not visually reviewed by the model; the screen still needs a pass on a real device.

### Milestone (f) — polish and final verification

- **Theme and appearance reuse the student Settings screen.** The admin dashboard links back
  to Settings and the admin entry lives there, so there is one theme source of truth and no
  duplicated admin appearance screen. No drawer or extra admin screen exists beyond the
  approved inventory; the navigation lists only screens that are actually routed.
- **Touch targets.** Admin editors and the learners view use 44px controls: `IconButton` is
  44px, picker chips are 44px tall, list remove buttons are 44×44, and admin-only actions
  that used the 36px small button now use the 44px `md` size.
- **Accessibility fix.** `Input` now prefers an explicit `accessibilityLabel` over its visual
  label/placeholder, so the learners search field is announced as “Search learners” instead
  of its placeholder.
- **Account deletion is separate from content publishing.** Publishing/unpublishing is the
  content boundary; deletion requests only clear the review queue. Real account deletion was
  added later as the explicit M14 `admin_delete_user` action.
- **Final verification.** `npx tsc --noEmit`, `npx expo lint` and `npx jest` are clean
  (24 suites / 172 tests, including the admin→learner e2e, form validation, route guard,
  cache invalidation, flag hashing and the demo admin service). All eight SQL suites pass on
  a fresh PostgreSQL 18 database (`admin_suite.sql` covers non-admin denial on every admin
  RPC, admin create/edit/publish, hashed-only flags, audit rows, protected `is_admin`,
  ordering/validation and learner listing). The web bundle was smoke-tested at 390×844 and
  360×640 across the dashboard, content library, lesson/quiz/challenge editors, new-module
  and new-badge forms, publish/unpublish confirmation, the learners view (search and
  deletion handling) and non-admin deep-link redirects.
- **Not verified on a real device.** Screenshots were captured but not visually reviewed by
  the model. Native hardware back, keyboard avoidance, haptics, screen-reader output and a
  hosted Supabase project with real RLS still need a device pass.

- Final state on master: `npx tsc --noEmit`, `npx expo lint`, `npx jest` all clean.

### M9 plan disposition

`M9_PLAN.md` was an early proposal that has been removed; the milestones
(a)–(f) above and the shipped schema are the record of what M9 actually does.
The approved M9 requirements included a lightweight `content_version` (item 5
of the revised plan). It was missed during the first acceptance pass and is now
implemented (see “Content version and cache freshness” below).

One proposal from that file was explicitly **not** implemented:

- **`current_setting('request.jwt.claim.sub')` in `list_challenge_hints()`** —
  the plan described this as a fix, but it compared a uuid to text. The shipped
  function uses `auth.uid()`; the WIP change was reverted in `2fb95de`.

The plan's trigger-based `audit_log` and service_role read policy were also not
used. M9 ships a single append-only `admin_audit_log` written by
security-definer admin RPCs, with no client table grants (milestone (a)).

### M9 acceptance follow-up

- **Existing-project migration.** `supabase/migrations/m9_admin.sql` contains
  only the M9 delta (hashed flags, publish columns, ordering indexes, quiz
  column grants, `admin_audit_log`, `is_admin()`, admin RPCs, `content_version`
  and grants). It was applied twice to a PostgreSQL 18 database loaded from
  `39a514a:supabase/schema.sql` + `39a514a:supabase/seed.sql`; the second run
  was a clean no-op. All eight SQL suites passed on that migrated database, and
  all eight also passed after loading the current `supabase/schema.sql` +
  `supabase/seed.sql` into a fresh database.
- **Content version and cache freshness.** A student’s phone now learns that
  admin content changed from a single server counter rather than from a local
  TTL. `public.content_versions` holds one row; statement-level triggers on
  `paths`, `modules`, `lessons`, `quizzes`, `quiz_questions`, `challenges`,
  `challenge_hints`, `exercises` and `badges` bump it on every insert, update
  or delete. `public.content_version()` returns the counter to `anon` and
  `authenticated`; the table itself has RLS enabled and no client grants.
  `src/lib/content-version.ts` compares the RPC result with the last value
  stored in AsyncStorage (`codebro.content.version`); on a change it clears the
  offline content prefixes and invalidates the student query keys through
  `invalidateContentCaches()`. A first successful check also clears any cache
  left by an older app version that had no counter, then records the baseline. `src/hooks/use-content-version.ts` runs the
  check on mount, on `AppState` `active` (foreground) and on an
  `expo-network` reconnect, and is mounted by `src/app/_layout.tsx`.
  The offline cache itself has no TTL, and `useOfflineQuery` deliberately
  returns an AsyncStorage entry before calling the backend. Its 5-minute
  `staleTime` (60 seconds for ordinary queries) therefore does **not** force a
  server fetch while an offline entry exists. The version check is what makes
  an admin change visible: launch, foreground or reconnect compares the
  counter, clears the offline prefixes and invalidates the student queries, so
  the next query run reaches the backend. Covered by
  `src/lib/__tests__/content-version.test.ts`,
  `src/hooks/__tests__/use-content-version.test.tsx`, the demo admin test and
  `supabase/tests/admin_suite.sql`.
- **Flag hashing uses built-in SHA-256.** `submit_challenge_flag()`,
  `challenge_flag_hash()` and the one-time M9 flag migration call
  `sha256(convert_to(..., 'UTF8'))`; no pgcrypto `digest()` call runs under
  `search_path = public`, and `schema.sql` no longer creates the extension.
  The output is byte-identical to the previous `digest(..., 'sha256')` for the
  same UTF-8 text.
- **Config error screen.** `src/components/config-error-screen.tsx` is rendered
  by `src/app/_layout.tsx` when `backendMode === 'error'` (Supabase requested
  but URL/anon key missing). It lists the missing variables instead of falling
  through to a broken app. Covered by
  `src/components/__tests__/config-error-screen.test.tsx`; env-mode selection
  remains covered by `src/lib/__tests__/env-mode.test.ts`.
- **Leaderboard screen states.** `src/components/__tests__/leaderboard-screen.test.tsx`
  renders the real screen with mocked hooks and covers the empty state
  (“No rankings yet”), a current user outside the top eight (pinned under
  “Your position”) and a current user already in the top eight (not repeated).
- **Audit log is append-only.** On the migrated database, as an authenticated
  admin, direct `update`, `delete` and `insert` on `public.admin_audit_log`
  were all rejected with “permission denied for table admin_audit_log”; the
  table has RLS enabled, no grants to `anon`/`authenticated`, and no function
  body updates or deletes its rows. Admins read it through
  `admin_get_audit_log()`.
- **Flags never leave the server.** `admin_list_content('challenge', …)` and
  `admin_save_challenge()` strip `flag_hash` and `accepted_flag_hashes` from
  their JSON results; the admin suite also asserts the save result has no hash
  keys, and the stored values are checked directly in SQL.
- **Verification.** `npx tsc --noEmit`, `npx expo lint` and `npx jest` are clean
  (28 suites / 186 tests). All eight SQL suites pass both on the M8→M9
  migration path and on a fresh schema. The web bundle was previously
  smoke-tested at 390×844 and 360×640; native-device checks (hardware back,
  keyboard avoidance, haptics, screen reader) remain unverified.

## M10 — Visual polish

### Original brand artwork

- **CodeBro mark.** An original geometric mark drawn for this project: a
  rounded shield containing a left angle bracket, a right angle bracket and a
  slash (a code glyph), plus one small cyan accent dot. It was drawn from
  scratch in `assets/brand/codebro-mark.svg` and mirrored as the SVG component
  `CodeBroMark` in `src/components/brand.tsx`. It is not copied from, derived
  from, or intended to resemble any existing brand, logo or stock artwork; the
  previous project's reused logo has been replaced.
- **Bro mascot.** An original, simple geometric character: the same shield
  silhouette with two dot eyes, a small curved smile and one waving code
  bracket. It lives in `assets/brand/bro-mascot.svg` and the `BroMascot` SVG
  component. It is not based on any existing cartoon, mascot or character.
- **Raster assets.** `icon.png`, `adaptive-icon.png`,
  `adaptive-icon-monochrome.png`, `splash-icon.png`, `notification-icon.png`
  and `favicon.png` are rendered from those original SVGs with ImageMagick.
  The adaptive foreground is transparent with the mark inside Android's safe
  zone; the monochrome layer is a single white silhouette with bracket
  cut-outs, so Android can tint it with one colour.

### Visual deviations from Figma

This section records every intentional visual change from the
"CODEBRO - COMPLETE DESIGN" Figma file. Colour and type tokens are unchanged.

- App icon/adaptive icon/splash/notification/favicon artwork replaced with the
  original CodeBro mark described above; layout and token values are unchanged.
- Welcome intro is now a swipeable four-card carousel with a visible **Get
  started**/Next action and page indicators. Each card has a screen-reader
  label, and the copy is taken only from existing app content (spot scams,
  protect passwords, practice challenges, earn XP); no statistics or counts
  were invented. The card text and ordering are new, but colour and type
  tokens are unchanged.
- Ambient motion is intentionally restrained. Code rain on welcome and
  confetti on results are capped to a handful of elements, stop when the
  screen loses focus or the app leaves the foreground, and render as a cheap
  static shape when reduce motion is on. Press feedback, XP count-up, lesson
  progress, streak flame and badge pop use the same gates; text interpolation
  runs on the JS thread while transform/opacity stay on the UI thread.
- Quiz feedback keeps a text and icon answer (`Check`/`X`, `Correct`/`Not
  quite`) plus the explanation. The glow/shake is supplemental, so the outcome
  is never communicated by motion or colour alone.
- Loading screens show a fixed-shape skeleton with one shared opacity pulse
  instead of a spinner. The pulse pauses with the app and becomes a static
  skeleton under reduce motion; the skeleton is exposed as a progress bar with
  the loading message as its label, and its fixed bar/block sizes keep the
  content swap from shifting layout.
- On web, content and the bottom navigation are capped to a centred 480px
  column so wide viewports keep the phone-sized layout. Verified at 390x844 and
  360x640 with no horizontal overflow, and at a wide viewport where the column
  centres at 480px.
- Screenshots in `docs/screenshots/` were captured from the web build at
  390x844 in the offline demo backend, in both light and dark themes, for
  welcome, home, lesson, quiz, challenge and results. Results were captured
  after a real quiz submission inside the same browser session because the
  result lives in an in-memory query cache. Native-device capture was not run.

No Figma colour or type token values changed in this milestone, and no SQL,
backend logic or security rules were modified by the visual work.

## Part 1 — One progress source of truth

Approved with seven follow-ups. Part 1 addresses the progress/caching defects only;
Parts 2–6 follow in order. Fix-first rule honoured: six failing suites were written
and committed (`505a224`) before any implementation.

### Architecture

- `ProgressData` (`src/types/index.ts`) is the one raw payload a backend returns:
  profile, paths, modules, lessons, challenges, badges and `activityDays`.
  `ProgressSnapshot extends ProgressData` adds every derived number.
- `GamificationService.getProgress()` (`src/services/backend/types.ts:102`) is the
  single read. Demo implements it from `DemoState` (`src/services/backend/demo.ts:1215`);
  Supabase calls the `get_progress` RPC once (`src/services/backend/supabase.ts:1115,1117`).
  The stub fails it like every other unimplemented method.
- The RPC now exists in SQL: appended to `supabase/schema.sql` and shipped as the
  idempotent `supabase/migrations/m11_progress.sql` (apply order `m9_admin.sql` →
  `m11_progress.sql` → Part 2's `m12`). It is `security definer`, resolves
  `auth.uid()` itself and scopes every progress subquery to that user. Published
  content only; challenge flag hashes and the solved-only explanation are stripped;
  hint text is returned only for paid reveals — the same secrecy rules as the
  existing client-facing RPCs.
- `useProgress()` (`src/hooks/use-progress.ts:18`) is the only hook screens call.
  It fetches `progressKeys.snapshot()` through the offline query and pipes the
  result through `deriveProgress`. Home, Profile, Learn, Challenges and Streak
  all read this snapshot; the header/profile identity comes from its `profile`.
- `src/lib/query-keys.ts` centralises all query-key factories so invalidation
  cannot drift from the hooks that declare the keys.

### Formulas (all in `src/lib/progress.ts`)

| Displayed value | Formula / source | Where |
| --- | --- | --- |
| Level | `levelForXp(xp)` — `floor(xp / XP_PER_LEVEL) + 1` | `progress.ts:51` |
| XP into level | `xpIntoLevel(xp)` — `xp % XP_PER_LEVEL` | `progress.ts:52` |
| XP to next level | `xpToNextLevel(xp)` — `XP_PER_LEVEL - xpIntoLevel` | `progress.ts:53` |
| Level denominator | `XP_PER_LEVEL` (500), never a UI literal | `progress.ts:53` |
| Modules done / total | count of `module.isCompleted` / `modules.length` | `progress.ts:54,55` |
| Path progress | `modulesDone / modulesTotal` (0 when empty) | `progress.ts:56` |
| Lessons done / total | count of `lesson.isCompleted` / `lessons.length` | `progress.ts:57,58` |
| Challenges solved / total | count of `challenge.isSolved` / `challenges.length` | `progress.ts:59,60` |
| Badges earned / total | count of `badge.earnedAt` / `badges.length` | `progress.ts:61,62` |
| Current streak | `currentStreakFromDays(activityDays, today)` — consecutive local days ending today or yesterday; a gap yields 0 | `progress.ts:11,63` |
| Week strip | `buildStreakWeek(activityDays, today)` — local Mon–Sun, `isToday` from the same `today` | `progress.ts:64,66` |
| Continue target | first lesson that is `!isCompleted && !isLocked` in module/lesson order; `continueModule` is its module | `progress.ts:40,41` |

`deriveProgress` sorts modules by `orderIndex` and lessons by module order then
`orderIndex`, so the continue target follows the same unlock order the content
rules enforce. `today` defaults to `todayIso()` (device local date).

### Scoring / displayed-number audit

Every number below was previously hardcoded, derived from a different query, or
faked. Line numbers refer to the pre-fix tree at `505a224`.

| Screen / number | Defect before | Fixed source now |
| --- | --- | --- |
| Home `modules done` | literal `demoStudent.modulesDone/Total` = `2/6` (`home.tsx:84`) | `modulesDone/modulesTotal` from the shared snapshot |
| Home path progress | literal `demoStudent.pathProgress` = `0.33` → `33%` (`home.tsx:90,94`) | `pathProgress` from the same module records → `25%` in tests |
| Home streak + week | literal `demoStudent.streak` = 7 and a hardcoded 6-on/1-off `demoWeek` (`home.tsx:97`) | `streakCurrent` and `weekDays` from real `activityDays` |
| Home lesson progress | literal `demoStudent.lessonProgress` = `0.4` (`home.tsx:122`) | `lessonsDone / lessonsTotal` |
| Home continue card | no real target | `continueLesson` / `continueModule` from the snapshot |
| Profile level bar | hardcoded `intoLevel / 500` and `"of 500 XP"` (`profile.tsx:142,146`) | `xpIntoLevel / xpPerLevel` and `xpToNextLevel` |
| Profile completed modules | separate `useCompletedModules()` query (`profile.tsx:67,157`) | same `modulesDone / modulesTotal` as Home |
| Profile badges | separate `useBadges()` query + `\|\| 6` fallback total (`profile.tsx:66,173`) | `badgesEarned / badgesTotal` from the snapshot |
| Profile XP / streak | separate `useProfile()` store snapshot (`profile.tsx:65,71,111`) | same `profile` inside the snapshot |
| Challenges solved | hardcoded `Math.max(stats.solved, 1)` in the detail header (`challenge/[challengeId].tsx:417`) | `challengesSolved / challengesTotal` |
| Featured challenge | fell back to a solved challenge when all were solved (`lib/challenges.ts:32`) | returns `null`; solved challenges are never featured |
| Streak week | `useStreak()` returned an independently computed summary | derived from the same `activityDays` via `deriveProgress` |

### Module audit (defects found and fixed)

| File | Defect at `505a224` |
| --- | --- |
| `src/app/(tabs)/home.tsx:29,84,90,94,97,122` | Whole screen hardcoded from `src/data/demo.ts`; never called the backend. |
| `src/app/(tabs)/profile.tsx:65–67,71,142,146,157,173` | Three independent queries plus two literal denominators; disagreed with Home. |
| `src/app/(tabs)/learn.tsx:41` | Own `useLearnOverview()` query for module/path progress. |
| `src/app/(tabs)/challenges.tsx:41–44` | Own `useChallenges()` query for the featured card and stats. |
| `src/app/streak.tsx:28` | Own `useStreak()` query for the headline number and week strip. |
| `src/app/challenge/[challengeId].tsx:117,178,417,485` | Solved review state and a `Math.max(...,1)` solved count; separate challenge catalog. |
| `src/lib/challenges.ts:31–33` | `featuredChallenge()` returned an already-solved challenge when all were solved. |
| `src/hooks/use-offline-query.ts:27,33–39` | 5-minute `staleTime` while an offline entry exists; no background fetch on mount, so a cached value could persist indefinitely. |
| `src/services/query-client.ts:9` | `refetchOnWindowFocus: false`; no reconnect revalidation. |
| `src/hooks/use-learning.ts` / `use-challenges.ts` / `use-quiz.ts` / `use-exercise.ts` | Mutations invalidated only some query families and did not clear offline copies of module/lesson/challenge/quiz progress. |
| `src/hooks/use-offline-sync.ts` | Replayed queued writes but never invalidated queries or the stored snapshot. |
| `src/data/demo.ts` | Sample data lived in a screen-imported module rather than backend state. |

Fixes: `staleTime = 0` with cached data injected first (`use-offline-query.ts:23–61`),
focus/reconnect/mount revalidation (`query-client.ts:11–13`), foreground
revalidation (`src/hooks/use-app-foreground-revalidation.ts`, mounted at
`src/app/_layout.tsx:56`), and one `refreshProgressAfterMutation` helper
(`use-progress.ts:35`) clearing every offline progress key and invalidating the
progress, learning, challenges and gamification families after every mutation and
offline replay.

### Sample-data sweep

- `src/data/demo.ts` was deleted. Its sample profile and week no longer exist as a
  screen-level module.
- The seeded demo account already carried the same data in backend state
  (`src/services/backend/demo.ts:208–236`: 1250 XP, level 3, a 7-day streak and a
  generated seven-day `activityDays`). Home now reads that state through
  `getProgress()` in both backends, so demo and Supabase use the same path.
- Guard: `src/app/__tests__/progress-screens.test.tsx` walks `src/app/` and fails if
  any screen imports `@/data/demo`; the same suite renders Home and Profile from
  one mocked snapshot and asserts identical XP/module/challenge/streak numbers.

### Test strategy note

Supabase in Jest is a **mocked-client contract test only**: `progress-contract.test.ts`
asserts the service calls `rpc('get_progress')` once and maps its payload; it is
**not proof of real Supabase behaviour**. RPC behaviour (including `get_progress`
and Part 2's `m12`) is proven only by the PostgreSQL SQL suites. The new
`supabase/tests/progress.sql` drives `get_progress` as two real `authenticated`
roles in a throwaway PG18 cluster: one learner with a lesson, a solve and one
paid hint, one fresh learner. It asserts all seven payload sections, flags that
match the write rows, no answer columns, per-hint text gating, no cross-account
leakage and no unpublished content.

### Verification

`npx jest --runInBand`: 40 suites / 226 tests green (six new Part 1 suites plus
the updated challenge-helper test). `npx tsc --noEmit` clean. `npx expo lint` clean
(no warnings).

SQL verification was run early because Part 1 adds RPC behaviour: a temporary
PostgreSQL 18 cluster (`/usr/lib/postgresql/18/bin`, superuser `postgres`, socket
in `/tmp/opencode`, trap cleanup) loaded stubs → schema → seed → `m9_admin.sql` →
`m11_progress.sql` twice, then ran **all nine SQL suites**, including the new
`progress.sql`. All passed; the migration was a clean no-op on the second apply.
`expo-doctor`, `expo export` and native-device checks are **NOT RUN** for Part 1
(Part 3 runs the full release verification).

## Part 2 — Challenge answer types

Approved with the live-data delta and secrecy rules recorded below. Fix-first
rule honoured: the failing contract suites were committed as `4dc502c` before
implementation.

### Model

- `Challenge.answerType` is one of `identification`, `multiple_choice`,
  `true_false`. Only identification renders a typed `Input`; choice types render
  `Pressable` options with stable ids and no correct marker in public data.
- `ChallengeOption` is public presentation data (`id`, `label`). The hidden
  `correctOptionId` is stripped from learner list/detail reads, `get_progress`,
  grading results, admin audit rows and all non-admin-accessible RPCs. Admins
  can round-trip it through the admin-only save RPC and editor.
- Choice answers are opaque option ids. Grading uses an exact trimmed id match;
  option labels and legacy flag text never solve a choice challenge.
- Identification keeps the M9 SHA-256 hash model, throttling, hint XP cost, XP
  floor, idempotent solves, audit logging and `content_version` behaviour.
- The canonical API is `submitAnswer(challengeId, answer)`. `submitFlag()` and
  `useSubmitFlag()` remain deprecated aliases; queued writes accept legacy
  `flag` entries and replay them through `submitAnswer()`.

### Live data and seed

- `supabase/migrations/m12_challenge_types.sql` is a safe delta for an existing
  M8 database after `m9_admin.sql` and `m11_progress.sql`. `m9_admin.sql` was not
  edited.
- The ten seeded challenges are converted **in place by id**: four
  identification (`chal-phish-invoice`, `chal-web-url`, `chal-net-hotspot`,
  `chal-net-dns`), four multiple choice (`chal-phish-lookalike` → `opt-b`,
  `chal-pass-reuse` → `opt-a`, `chal-pass-length` → `opt-c`,
  `chal-forensics-header` → `opt-c`) and two true/false (`chal-web-padlock`,
  `chal-social-otp` → `tf-false`). Points stay unchanged. No challenge is
  deleted or reseeded.
- `supabase/schema.sql` and `supabase/seed.sql` carry the final fresh-install
  definitions. M12 uses PostgreSQL's built-in `sha256()` only.
- Re-application is a true no-op. Statement-level content-version triggers fire
  even for zero-row `UPDATE`s, so M12 guards every backfill and the seed
  conversion with existence checks. The SQL suite snapshots XP, solves, hint
  reveals, XP events, audit rows, `content_version` and every challenge's points
  before reapplying, then asserts all are unchanged.

### RPC and client surface

- `submit_challenge_flag` keeps its name but branches on `answer_type`: hashed
  normalised text for identification, trimmed option id otherwise. It preserves
  the 5-wrong-answer / 30-second cooldown and the existing award payload.
- `get_progress()` exposes `answer_type` and public `options` but removes
  `flag_hash`, `accepted_flag_hashes`, `explanation` and `correct_option_id`.
- `admin_save_challenge` gains a 16-argument overload that accepts and validates
  answer type, public options and the hidden correct id. The original
  13-argument signature delegates to it as identification-only. Audit rows strip
  all hidden answer columns; the save result keeps `correctOptionId` so the
  admin editor can edit it.
- Column grants remove table-wide `select` from `authenticated` and grant only
  the public challenge columns. `correct_option_id` is revoked from
  `public`/`anon`/`authenticated`.

### Verification

`npx jest --runInBand`: **45 suites / 244 tests** green, including the new data,
service, UI and admin-editor answer-type suites. `npx tsc --noEmit` clean.
`npx expo lint` clean. Supabase Jest coverage remains a **mocked-client contract
test only**; real RPC behaviour is proven by SQL suites.

A temporary PostgreSQL 18 cluster used `/usr/lib/postgresql/18/bin`, superuser
`postgres`, a socket in `/tmp/opencode`, `ON_ERROR_STOP=1` and a trap that stopped
and deleted the cluster. Two cycles were run:

1. pre-M12 committed baseline (`4dc502c`) schema/seed → `m9_admin.sql` →
   `m11_progress.sql` → M12 twice → all ten SQL suites;
2. current `supabase/schema.sql` + `supabase/seed.sql` → M12 twice → all ten SQL
   suites.

`supabase/tests/challenge_types.sql` re-applies M12 a third time with live
progress present (one solve and two paid hint reveals) and passes. The new suite
also verifies option-id grading, no label grading, no hidden answer in progress
or grading results, and non-admin denial for table selects and admin RPCs.

`expo-doctor`, `expo export`, EAS build/submit, hosted Supabase checks and
native-device checks are **NOT RUN**; Part 3 owns the full release verification.

## Part 3 — Guidance, focus and responsive polish

Fix-first rule honoured: five failing suites (Input focus/states, SegmentedControl
layout, HelpGuide/first-run card, Part 3 wiring and the SQL runner contract) were
committed as `0ec539d` before implementation. Later edits to those suites only
corrected renderer/type mechanics while keeping the same assertions.

### Shared guidance

- `HelpGuide` (`src/components/ui/help-guide.tsx`) is one labelled modal with a
  backdrop and close action. It renders numbered, screen-specific steps from
  plain data (`CHALLENGES_GUIDE`, `CHALLENGE_GUIDE`, `QUIZ_GUIDE`,
  `EXERCISE_GUIDE`). No correct answers, hidden data or XP rules are exposed.
- The challenge trigger is in the screen body, not a second header action, and
  is present in all three detail variants: active runner, success and
  solved-earlier review. Quiz and exercise screens use the same component.
- The Challenges first-run card uses `FirstRunGuideCard` plus
  `useFirstRunGuide`; visibility is persisted with AsyncStorage key
  `codebro.guide.challenges.seen.v1`. Storage failures keep the card available
  for the session. The card is additive and never blocks loading or interaction.
- This is an intentional Figma deviation: the supplied frames have no guide
  modal or first-run card. Colour, type and spacing tokens are unchanged, and
  the copy is original product guidance.

### Input focus and form surfaces

- `Input` uses the wrapper as the single visual field. The browser outline is
  reset with the exported `NO_OUTLINE` (`outlineStyle: 'none'`,
  `outlineWidth: 0`), and focus is shown by an absolutely positioned 2px ring.
- The field border stays at `borderWidth: 1` in empty, filled, focused, error
  and disabled states; only its colour/background change. This removes the
  focus-time layout shift seen on web without changing the Figma field size.
- `NO_OUTLINE` is also applied to admin `TextArea`, `TextField` and list inputs
  and to the exercise code editor. Admin picker chips and onboarding interest
  chips now have 44px minimum height and wrap without overflow.

### Segmented control and wrapping sweep

- `SegmentedControl` gives every option `flex: 1`, `minHeight: 44`, one-line
  labels and a full-height selected pill. The container stretches its children
  and has no vertical inset, so the selected background covers the whole
  control. Learn passes `width: '100%'` to the shared control.
- Tags and chips use `maxWidth: '100%'`; wrapping rows were checked on the
  Learn filter, onboarding interests, admin picker chips and tag clusters. No
  colour or type tokens changed.

### SQL runner

- `supabase/tests/run-sql-tests.sh` is a reusable, unprivileged harness. It pins
  `/usr/lib/postgresql/18/bin`, creates a temporary data directory and socket
  under `/tmp/opencode`, uses `ON_ERROR_STOP=1`, and stops/deletes the cluster
  through an `EXIT` trap. It uses no `sudo`, `su` or `chmod` and touches no
  system files.
- It loads stubs → schema → seed from the pre-M12 baseline (`BASE_REF`, default
  `4dc502c`), replays `m9_admin.sql`, `m11_progress.sql` and M12 twice, then
  loads the current schema/seed and applies M12 twice. All ten SQL suites run
  against both databases. This is test tooling only: no SQL or backend logic
  changed in Part 3.

### Verification and deviations

- `npx jest --runInBand`: **50 suites / 262 tests** green after the final
  challenge-help additions. `npx tsc --noEmit` clean. `npx expo lint` clean.
- The SQL runner passed both the baseline and fresh cycles, all ten suites.
- `npx expo-doctor`: 20/20 checks passed. `npx expo export --platform android`
  and an `EXPO_PUBLIC_BACKEND_MODE=demo npx expo export --platform web` passed.
- DOM verification and screenshots were captured from the web export at 360×640
  and 100%, 130% and 200% page scale: first-run Challenges guide, Learn
  segments, challenge help (unsolved challenge), quiz help and exercise help.
  Screenshots are in `docs/screenshots/`. Native-device capture was **NOT RUN**.
- EAS login/build/submit, hosted Supabase checks and native-device tests are
  **NOT RUN**. Part 4 must confirm the bottom tab implementation has no
  dependency before replacing it and must record any further Figma deviation.

## Part 4 — Plan (width-based navigation)

### Bottom-tab dependency audit

A full `src` search confirmed `BottomNav`, `expo-router/js-tabs` and
`src/components/bottom-nav.tsx` are referenced **only** by
`src/app/(tabs)/_layout.tsx` and the component itself. No screen, hook, test or
service depends on them, so the bottom tab bar can be removed safely.

### Dependency decision

**No new dependency is needed.** `@react-navigation/drawer` is deliberately not
added: React Native's built-in `PanResponder` handles the 24px edge swipe, and
Expo Router's `Link` provides real link semantics and browser back/forward on
web. This avoids a second navigation tree and keeps the existing single Stack.

### Approach

- `navigationModeForWidth(width)` picks `drawer` below 768px and `top-bar` at
  768px and above. `useWindowDimensions()` drives it live on resize/rotation;
  the mode switch never remounts route state.
- The `(tabs)` group becomes the main app shell (the group name is invisible in
  URLs, so `/home`, `/learn`, `/challenges` etc. stay stable). Settings,
  Leaderboard and Streak move into that group so every student destination
  shares the shell. `admin/_layout.tsx` reuses the same shell for admin routes.
- `ScreenHeader` reads a nav context: root screens show the 44px hamburger;
  detail screens keep their back arrow. The drawer holds the app mark, display
  name, level/XP, destinations, active highlight and bottom Sign out. It closes
  on item tap, scrim tap and hardware back.
- The top bar has brand (left), links (middle), profile menu (right), an
  overflow menu when links do not fit, focus rings and centred content.
- The edge-swipe gesture is disabled on welcome/auth/onboarding, quiz, exercise
  (code editor) and challenge (answer input) routes. Leaving an active quiz
  asks for confirmation. Hardware back order is drawer → stack → exit confirm.
- **Figma deviation:** the custom 84px bottom bar and the standalone admin
  header are replaced by a responsive drawer/top bar. Tokens, light/dark, 44px
  targets, AA contrast, screen-reader labels and reduce motion are preserved.
  No SQL or backend logic changes in Part 4.

### Implementation and verification

Fix-first rule honoured: two failing suites (pure navigation config and the
drawer/top-bar components) were committed as `56f0c2b` before implementation.

- `src/lib/navigation-config.ts` owns the 768px breakpoint, destination lists,
  gesture scope, back-order resolution and top-bar link capacity. The chrome
  components contain no routing decisions of their own.
- `AppShell` holds drawer state above the mode switch, so a resize or rotation
  changes the chrome without unmounting screens or losing state. `NavChromeProvider`
  is mounted only in drawer mode, so wide screens never show a hamburger.
- `ScreenHeader` renders the 44px hamburger only when no explicit `left` or
  `onBack` is supplied. Main screens (home, learn, challenges, leaderboard,
  streak, profile, settings, admin) therefore show it; detail screens keep
  their back arrow.
- Settings, Leaderboard and Streak moved into the `(tabs)` group so every
  student destination shares the shell. The group name is invisible in URLs,
  so all paths are unchanged. `admin/_layout.tsx` reuses the same shell.
- `useQuizWebLeaveGuard` adds a `beforeunload` confirmation on web; the native
  quiz screen already confirms on back.
- **No SQL or `src/services/backend/` file changed in Part 4.**
- `npx jest --runInBand`: **52 suites / 282 tests** green. `npx tsc --noEmit`
  clean. `npx expo lint` clean (no warnings).
- `npx expo export --platform android` and
  `EXPO_PUBLIC_BACKEND_MODE=demo npx expo export --platform web` both passed.
- Web DOM verification on the built export: at 360/390px the hamburger and
  drawer render on all eight destinations, all labels are present, scrim tap
  closes it, and no top bar appears; at 768/1280px the top bar renders with
  brand, links, profile menu and overflow menu, and no hamburger appears.
  Resizing 360→1280→360 preserved the current route.
- EAS login/build/submit, hosted Supabase checks and real-device drawer/swipe
  verification are **NOT RUN**.

## Part 5 — Visual polish

Scope: no SQL, backend logic, security rules or Figma color/type tokens were
changed. All work is in brand assets, motion/UI components, screens, tests and
docs.

### Brand and mascot (5a, 5d)

- The previous project's reused logo is gone. `assets/brand/codebro-mark.svg`
  and the `CodeBroMark` component are an original shield + `< / >` code glyph
  with a small cyan accent dot. `assets/brand/bro-mascot.svg` and `BroMascot` are
  an original shield-shaped character with dot eyes, a smile and a waving code
  bracket. Neither is copied from or derived from existing artwork.
- Raster assets were regenerated from those vectors: 1024² icon/adaptive and
  monochrome, 512² splash (configured for light and dark in `app.json`), 96²
  notification icon, 48² favicon. The adaptive foreground is transparent and
  the mark sits inside the safe zone; the monochrome layer is a true single-colour
  silhouette. Dimensions and alpha were checked with a PNG header/alpha probe.
- Bro now appears on welcome, student empty states (challenges, learn, streak,
  leaderboard, module-not-found), quiz results and the two challenge-success
  states. `EmptyState` gained an optional `mascotLine`; without it the existing
  generic icon behaviour is unchanged.

### Welcome, motion, loading, a11y (5b, 5c, 5e, 5g, 5h)

- The welcome screen uses the existing four-card `IntroCarousel` (swipe, Next,
  indicators, screen-reader labels) around real app topics, plus a pulsing shield
  hero, gradient glow and faint code rain. Onboarding keeps its progress,
  focus and 44px target work.
- Reanimated components already present were verified in use: `AnimatedPressable`
  + haptics in buttons/quiz options, `AnimatedProgress`, `CountUpNumber`,
  `AnimatedFeedback`, `FlamePulse`, `BadgePop`, `LevelUpBanner` and `Celebration`.
- `LoadingState` uses fixed-size skeleton bars with one shared UI-thread opacity
  animation instead of a spinner, so the loading-to-content swap does not shift
  layout.
- Code rain is capped at six glyphs and confetti at eight pieces. Both pause when
  the screen is unfocused or the app is backgrounded and become static under
  reduce motion (`useAmbientMotion` / `useScreenAmbientMotion`).
- New tests: a `CodeRain` cap/static-fallback case in
  `motion-a11y.test.tsx` and `EmptyState` mascot cases in
  `loading-state.test.tsx`. AA contrast, 44px targets and UI-thread animation
  coverage remain from M10.

### Visual deviations from Figma

- The mascot callouts on empty states, quiz results and challenge success are
  additions not present in the Figma frames; they use existing type/colour tokens
  and are optional (`mascotLine`), so no Figma token changes were needed.
- The welcome hero's pulsing shield, gradient glow and low-opacity code rain are
  decorative extras; the underlying card copy, hierarchy and tokens match the
  existing design.
- **Drawer overlay fix:** on web the drawer's absolute overlay wrapper inherited
  z-index 0, so its panel painted behind route content even though it was in the
  DOM. It now sets `zIndex: 20`. DOM hit-testing at 390×844 confirms the scrim and
  panel are the topmost elements, and the drawer screenshots were recaptured.
  This is a defect fix, not a design deviation.

### Verification and screenshots (5f, 5i)

- `npx tsc --noEmit` clean; `npx expo lint` clean; `npx jest --runInBand`
  **52 suites / 285 tests** green; demo web export passed.
- Web DOM checks on the built export at **390×844, 360×640 and 1280×800**, light
  and dark: all root and detail routes render, no horizontal overflow, drawer on
  narrow and top bar on wide, correct back chrome on detail screens, theme body
  backgrounds `rgb(248,250,252)` / `rgb(11,17,32)`, **0 failures**.
- Screenshots in `docs/screenshots/`: `welcome`, `home`, `lesson`, `quiz`,
  `challenge`, `results`, `drawer-open` and `top-bar`, in light and dark at
  390×844 and 1280×800 (plus the challenge-solved state). Quiz results were
  completed in the demo UI so the real `results-mascot` state is captured.
- Native-device capture, EAS build/submit, hosted Supabase checks and a visual
  review of every screenshot by a human are **NOT RUN**.

## Part 6 — Final checks and report

### What was fixed, and the tests that prove it

| Area | Fixed | Covering tests |
|---|---|---|
| Part 1 progress truth | Hardcoded counts and multiple per-screen reads replaced by one `get_progress` payload and derived progress; solved challenges became read-only reviews | `deriveProgress — single source of truth formulas` (`derives module and path counts…`, `uses XP_PER_LEVEL…`, `handles a missed day…`); `progress screens share one source of truth` (`shows identical module/XP/challenge/streak numbers…`, `opens a solved challenge as a read-only review…`); `useOfflineQuery — stale-while-revalidate` (3 tests); backend `returns one coherent progress snapshot for the account`, `uses a single progress query rather than many screen-level reads` |
| Part 2 answer types | Only identification challenges use typed answers; multiple-choice/true-false grade by opaque option id; hidden correct id never leaves the server | `challenge answer types` (5 seed tests); `challenge answer grading` (4 tests, including `grades multiple choice by option id, never by option text` and `never returns the hidden correct option id…`); `reads public answer fields but never the hidden correct option id`; `sends answer-type fields to the admin save RPC`; `challenge answer UI` (3 tests); `admin challenge answer editor` |
| Part 3 guidance / inputs / responsive | Shared help guide and first-run card, single input outline and stable focus ring, equal-width segmented control, JSX whitespace cleanup | `Part 3 guidance wiring` (4 tests); `shared How it works guide` (3); `first-run Challenges guide card`; `shared Input web focus behaviour` (4); `shared SegmentedControl responsive layout` (3); `SettingsScreen JSX hygiene` |
| Part 4 navigation | Custom bottom tabs replaced by width-based drawer/top bar; live resize keeps route; admin reuses shell; back order fixed; quiz web-leave guard | `phone drawer` (5 tests, including `keeps the edge swipe available only when the route allows it` and `exposes a 44px hamburger…`); `web top bar` (3); `admin route guard` (4); `src/lib/__tests__/navigation-config.test.ts` breakpoint/destination/back-order tests |
| Part 5 visual polish | Original mark/mascot and regenerated assets; welcome carousel; Bro on empty/results/success; skeletons; capped pausable motion; drawer z-index fix | `Ambient motion accessibility` (6 tests, including `caps code rain to a handful of glyphs and renders a static fallback under reduce motion`); `LoadingState skeleton` (2); `EmptyState mascot` (2); `WelcomeScreen intro carousel` (2); `Quiz feedback accessibility` (2) |

### Commands actually run on the final tree

- `npx tsc --noEmit` — clean.
- `npx expo lint` — clean, no warnings.
- `npx jest --runInBand` — **52 suites / 285 tests** passed.
- `npx expo-doctor` — **20/20 checks passed**.
- `npx expo export --platform android` — exported successfully.
- `EXPO_PUBLIC_BACKEND_MODE=demo npx expo export --platform web` — exported
  successfully (used for the Part 5 DOM checks and screenshots).
- `git diff --check` — clean.
- `git diff --stat 50a3d50..HEAD -- supabase/ src/services/backend/` — **empty**;
  Parts 4 and 5 changed no SQL or backend files.

### Commit hashes

| Step | Failing test | Implementation |
|---|---|---|
| Part 1 | `505a224` | `4c0685b` |
| Part 2 | `4dc502c` | `a6cee34` |
| Part 3 | `0ec539d` | `50a3d50` |
| Part 4 | `56f0c2b` | `2809210` |
| Part 5 | — | `ea4b067` |
| Part 6 | — | final documentation commit |

### NOT RUN

- EAS login, `eas build`, `eas submit` and any OTA `eas update`.
- Hosted Supabase checks: no SQL was executed against a live project and no
  real-backend end-to-end flow was verified.
- Native-device capture, native drawer-swipe testing and human visual review of
  the screenshots. All "web" verification came from the built demo export in
  headless/virtual-display Chromium.

### Supabase migration steps for your project

Parts 3–5 add no migrations. For an existing M8 project, in order:

1. Back up the database.
2. `supabase/migrations/m9_admin.sql` — admin tables, RPCs and RLS.
3. `supabase/migrations/m11_progress.sql` — the `get_progress` RPC.
4. `supabase/migrations/m12_challenge_types.sql` — public answer fields,
   server-only correct option id and secure grading.
5. `supabase/migrations/m13_anon_lockdown.sql` — anon lockdown.
6. `supabase/migrations/m14_user_deletion.sql` — real admin user deletion.
7. Verify with `supabase/tests/progress.sql` against the live database.

All five migrations are idempotent. Fresh projects run `supabase/schema.sql`
then `supabase/seed.sql` instead. See the README sections "Applying M9 to an
existing Supabase project", "Single progress read" and "Challenge answer types"
for the full commands and verification queries.

### User deletion (M14)

- **Real deletion, not just queue handling.** `admin_delete_user(uuid)` is a
  security-definer RPC that re-checks `public.is_admin()`, refuses self and admin
  targets, audits the before image as `user_deleted`, then deletes `auth.users`;
  profiles and every progress table cascade. `admin_handle_deletion_request`
  still only stamps `deletion_request_handled_at` — **Mark handled** remains a
  queue action, with **Delete** as a separate destructive action in both the
  request card and the directory row.
- **No privileged client key.** The RPC runs with the owner's rights; the app
  calls it with the signed-in admin's session. No `service_role` key is bundled.
- **M13 interaction.** PostgreSQL grants EXECUTE on new functions to PUBLIC,
  which M13's one-time blanket revoke cannot cover. M14 revokes PUBLIC/anon
  EXECUTE on the new function before granting `authenticated`.
- **Demo parity and tests.** The demo backend removes the user and progress,
  blocks the same targets and audits `user_deleted`. `admin.test.ts` covers
  deletion, non-admin denial, self and admin-target rejection;
  `admin_suite.sql` covers the same guards, cascade and audit on PostgreSQL.

## M15 (leaderboard) — overview contract, privacy and redesign

The Admin Console notes below are a separate UI-only track that also used the
M15 label. The SQL delta here is `supabase/migrations/m15_leaderboard.sql`;
that filename is the authority when the two labels appear together.

### Backend contract

- Added `get_leaderboard_overview(text, integer)` as a stable security-definer
  RPC returning only `period_start`, `period_end`, `participants`, `me` and
  `entries`. Its `me` block is always present; admins and weekly zero-XP callers
  get `rank: null` rather than a fake rank. The SQL contract suite asserts the
  exact key set, so adding a convenience `entries` key would be a breaking
  change.
- `xp_to_next` is the XP difference to the next visible rank, not the next
  level threshold. `rank_change` is `past_rank - current_rank`, so a climb is
  positive; the fixture expects +3 for the weekly window.
- Competition ranks are used (ties share a rank). Stable ordering uses first
  positive XP time and `md5(user_id)` so the board does not flicker between
  calls.
- `participants` counts visible non-admin users with XP > 0 in the weekly
  scope. Admins are excluded from both scopes. Hidden learners are excluded
  from everyone else's board; a hidden caller still receives a virtual `me`
  rank with `visible: false` so they can see their own standing.
- `get_leaderboard(text)` keeps its original return type and columns. The
  client falls back to it only when Postgres reports the overview RPC missing
  (42883/PGRST202 or a name-specific message); other errors surface rather than
  being hidden.
- `profiles.nickname` and `profiles.leaderboard_visible` are added and pinned
  by `protect_profile_fields`, alongside the existing server-owned fields.
  `set_nickname(text)` validates 3–20 `[A-Za-z0-9_-]` characters and enforces
  case-insensitive uniqueness; without a nickname the board uses a deterministic
  `Learner-XXXX` label. `set_leaderboard_visibility(boolean)` updates only
  `auth.uid()`. New functions are revoked from `public`/`anon` before being
  granted to `authenticated`; `leaderboard_snapshot` stays internal. Re-assert
  the revoke/grant block whenever these functions or the trigger are replaced.
  `handle_new_user` is unchanged.

### Client behavior

- `src/lib/leaderboard-view.ts` is the single projection from either overview
  or legacy payloads. The screen reads `me`, `participants`, `gapBefore`,
  `periodStart`/`periodEnd` and entries from it; no second source of truth was
  added.
- The redesigned learner screen has a rank hero, top-three podium, 64px rows,
  tabular XP, a gap placeholder derived client-side from rank discontinuity,
  and an icon-only header help trigger. The sheet title remains
  `How rankings work`; the trigger's accessible label is
  `How the leaderboard works`.
- Weekly zero XP is unranked: the hero shows `—` and
  `Earn XP to join the ranking`. Hidden callers additionally see
  `You are hidden from the leaderboard` while keeping their virtual rank.
- `xp_to_next` uses catch-up copy (`180 XP to catch #1` in the fixture), and
  positive movement uses arrow-and-text copy (`↑ Up 3`). Rank-jump celebration
  uses a per-user AsyncStorage last-seen rank, never global state, and becomes
  a static banner under reduced motion.
- Offline state uses `expo-network`; cached rankings stay visible with
  `Offline — showing your last saved rankings` rather than an error.
- Settings → **Leaderboard profile** calls the two RPCs, invalidates
  `gamificationKeys.all` and calls `refreshProfile()`. Demo and Supabase
  profiles both map optional `nickname`/`leaderboardVisible` fields.

### Figma deviations and dev evidence

- The four requested learner-leaderboard node IDs (`1:3158`, `1:1148`,
  `1:4474`, `1:4560`) did not resolve in the Figma file. The linked frames
  beginning `192:1408`, `192:3358`, `192:1436` and `192:3386` were used; exact
  child IDs inside the last two were not recoverable, so the layout was
  transcribed from those frames plus the existing token system.
- The reference help affordance was a labelled text button. It is icon-only in
  the app header to protect the title row on 390px screens; accessible name and
  a 44px target are preserved.
- 64px rows and a top-eight plus around-me slice replace a single tall
  scrolling list. Skipped ranks are shown as one labelled gap rather than
  rendering empty rows, and no extra `entries` key was added to the RPC.
- A dev-only fixture at `/admin/debug-leaderboard` (`__DEV__`) renders static
  jump, hidden and empty states for web QA. It is not included in release
  navigation and is not native-device proof.

### Verification

Commands actually run on this working tree: `npm run typecheck` (pass),
`npm run lint` (pass), `npm test -- --runInBand` (70 suites / 409 tests, pass),
`npx expo-doctor` (20/20, pass), `npx expo export --platform android` (pass),
`bash supabase/tests/run-sql-tests.sh` (`TOTAL_FAILURES=0`,
`ALL_CHECKS_PASSED`). Native-device screenshots/layout, EAS build/submit,
hosted Supabase verification and a human visual review of web captures are
**NOT RUN**.

## M15 — Admin Console (UI only)

This section supersedes the earlier M9/Part 4 UI decisions that put admin entry
in learner Settings and reused the learner shell. No backend decision changed.

### Scope and routing

- Admins get a separate console shell (`src/app/admin/_layout.tsx`); learner
  tabs, drawer and top bar are never rendered for `profile.isAdmin`. There is no
  learner-view toggle and no learner destination in admin chrome.
- The six destinations are exactly Overview, Content, Learners, Leaderboard,
  Activity and Settings. Leaderboard is an admin console destination and does
  not import learner chrome. Admin Settings contains only appearance, account
  display name and sign out. Content editors stay nested under Content as
  non-nav routes.
- `src/lib/admin-access.ts` centralises routing: admins boot to `/admin` from
  the index route, learner deep links from an admin session redirect to
  `/admin`, and non-admins landing on `/admin/*` return to learner Home.
  `/admin/users` is a compatibility redirect to `/admin/learners`.
- Client routing remains a convenience. SQL, migrations, seed data, backend
  services, admin RPCs, RLS and `is_admin` checks were untouched;
  `git diff --stat -- supabase/ src/services/backend/` is empty.

### Layout and visual decisions

- Followed the supplied admin Figma frames first (`1:817`, `1:486`, `1:655`,
  `1:739`, `1:205`, `1:308`, `1:395`, `1:115`, `1:40`, `1:573` and their light
  twins), then reused existing tokens and UI primitives for states/details.
- Below 768px the console shows a labelled drawer opened by an always-visible
  44px menu button, with no permanent icon rail. At 768px and above it shows a
  fixed labelled ~240px sidebar with console logo, grouped items, admin name and
  `ADMIN` chip; content is capped at ~1100px. Switching on resize preserves the
  route and the drawer state.
- Both chrome modes share one 48dp row: flex/centred content, 24×24 icon and
  label boxes, `includeFontPadding: false`, `textAlignVertical: 'center'`,
  explicit `lineHeight`, and the selected pill is the row itself. The shared
  learner `NavItem` and admin row use `minHeight` so 200% font scale cannot clip.
- `src/dev/nav-item-debug.tsx` is a development-only fixture exposed at
  `/admin/debug-nav` behind `__DEV__`. It outlines the icon box, label box and
  selected pill so native text metrics can be checked on a phone. Native
  Android alignment is **NOT VERIFIED**: a phone screenshot of that route is
  still required.
- Added one semantic token, `adminAccent`, matching the Figma palette family:
  light `#6D28D9`, dark `#C4B5FD`. Measured contrast: light accent on light
  background 6.79:1, on white 7.10:1, white on accent 7.10:1; dark accent on
  dark background 10.20:1, on dark surface 8.93:1, dark text on accent 10.20:1.
- The sixth destination, Leaderboard, reuses `useLeaderboard(scope)` with
  Weekly/All-time scopes but has its own console-native composition: a muted
  violet gradient podium with a crowned champion, medallions, relative-XP bars
  and a six-row rank ladder. The champion uses a deep aubergine-to-violet
  gradient instead of the flat bright accent: white text measures 10.95:1 and
  8.98:1 on the light stops, and light text measures 15.52:1 and 11.53:1 on the
  dark stops. The gradient is applied with React Native 0.88's `backgroundImage`
  style property, so no new dependency was added.
  `leaderboardPodiumColumns(width)` stacks the podium below 600px and uses three
  columns at 600px and above. Rank and XP are written as visible labels, so the
  colour bars are decorative rather than the only signal. No backend or
  permission changed.
- The shared help guide does not set `accessibilityRole="dialog"`: React Native
  0.88 rejects that role on Android with an `RCTView` accessibility-role update
  error. The sheet uses `accessible`, `accessibilityLabel`,
  `accessibilityViewIsModal` and `importantForAccessibility="yes"` instead.
- Every admin screen has loading, empty and error states. Controls are at least
  44px, labels and roles are exposed, selected items are announced, the web
  focus ring is visible, reduce motion is honoured, and the chrome was checked
  at 130% and 200% font scale without clipping.

### Verification and screenshots

- `node scripts/check-web-console.mjs` uses deterministic demo fixtures
  (`EXPO_PUBLIC_BACKEND_MODE=demo` plus local demo email/password values) to
  sign in a non-admin learner for student captures and the seeded admin for
  console captures. No real credentials are read or printed.
- The exported web build passed with 0 console errors/warnings and all DOM
  assertions: six labelled admin rows, 44px menu trigger, 48px row geometry,
  24px icon/label boxes, no learner destinations in admin chrome, one selected
  item, 1100px content cap, a muted gradient three-card leaderboard podium with
  six ladder rows, and no clipping or horizontal overflow at 130%/200% font scale on
  390px and 1280px in light and dark.
- Screenshots in `docs/screenshots/`:
  `admin-{overview,content,learners,leaderboard,activity,settings}-{light,dark}-{390,1280}.png`
  and `admin-drawer-open-{light,dark}-390.png`. They verify rendered layout and
  chrome through DOM assertions; visual review of every image by a human is
  **NOT RUN**.
- Final commands run on this tree (all passed): `npx tsc --noEmit`,
  `npx expo lint`, `npx jest --runInBand` (64 suites / 384 tests),
  `npx expo-doctor` (20/20), `npx expo export --platform android`,
  `git diff --stat`, and `git diff --stat -- supabase/ src/services/backend/`
  (empty). Native-device screenshot capture, EAS build/submit and hosted
  Supabase checks remain **NOT RUN**.

## M16/M17 — Programming panel and guided language unlocks

This supersedes the earlier idea of free practice across all languages. The
Programming home is now a pick-a-language guide; cybersecurity Learn sequencing
is deliberately unchanged.

### Product rules

- The Programming tab shows exactly four cards — Java, Python, CSS, HTML — with
  lesson state and `solved/4` counts. There is no segmented filter and no
  separate Tutorials/Problems lists on the home screen. Cards are 96dp tall with
  flexible widths and untruncated text so 360px phones and wide layouts share
  one component.
- A language screen always opens with that language's lesson and its
  `Mark complete (+40 XP)` action. Completing it shows the success state and
  unlocks only that language's four problems immediately, without leaving the
  screen. While locked, the Problems section explains the requirement and has a
  button that scrolls to and focuses the lesson for screen readers.
- Programming problems always navigate back to the Programming home; the
  language lesson stays the single entry point. Learn sequencing for every
  other path is untouched.
- Counts mean passed/solved only. Visiting a lesson or opening a hint never
  increases a solved count.
- Exercise behaviour is unchanged: one hint at a time, a `+20` no-hint bonus,
  a solution after three failed checks, static pattern checks only, and no
  execution of learner code.

### Ownership and gates

- A programming lesson is always unlocked on both client and server
  (`freePathIds: ['path-programming']` in progression, and the `path/module/
  lesson_unlocked` functions exempt `path-programming` in SQL).
- Exercise-to-lesson mapping is by module (`ex-prog-<language>-*` belongs to
  `mod-prog-<language>` and `les-prog-<language>`). SQL derives the language from
  the exercise id prefix; the client helper also accepts the exercise language
  or module id for fixtures.
- `PROGRAMMING_LESSON_REQUIRED` (SQLSTATE `PGR01`) is returned by submit, hint
  and solution RPCs until that language's lesson is complete. The client maps it
  to a visible "finish the lesson" message. `PROGRAMMING_SOLUTION_NOT_READY`
  (SQLSTATE `PGR02`) keeps early solution requests closed.
- Hint counts and failed attempts are server-owned for programming. A client
  cannot send `hintsUsed: 0` to claim the no-hint bonus it did not earn.
- Programming hints and answers are absent from `public.exercise_catalog`;
  authenticated users no longer select from `public.exercises` directly and
  reach answers only through `reveal_exercise_hint(text)` /
  `reveal_exercise_solution(text)`. Anon execute grants on recreated functions
  are revoked again after the migration.
- Offline queue drops permanent `PROGRAMMING_LESSON_REQUIRED` writes instead of
  retrying them forever; transient failures stay queued.

### Migrations

- `m16_programming.sql` was wrapped in a single `begin; … commit;` so the SQL
  harness accepts it. `m17_programming_unlock.sql` adds the gates, guarded
  reveals and catalog view in one idempotent transaction; it never updates or
  deletes user rows, so solved submissions and XP are preserved. The final state
  is mirrored in `supabase/schema.sql`, and SQL tests run the migrations twice
  to prove idempotency.
- Setup order is m16 then m17; see `docs/PROGRAMMING_SETUP.md`.

### Verification

Code-level checks actually run on this working tree: `npm run typecheck` (exit
0), `npx expo lint` (exit 0), `npm test -- --runInBand` (exit 0; 79 suites /
492 tests), `git diff --check` (exit 0) and
`bash supabase/tests/run-sql-tests.sh` (exit 0; `TOTAL_FAILURES=0`,
`ALL_CHECKS_PASSED`). Emulator/device runs, screenshots, live hosted Supabase
checks, commit and push are **NOT RUN**.
