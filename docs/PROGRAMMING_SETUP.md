# Programming panel — Supabase setup

The app code is complete. To use the Programming tab against Supabase, apply two migrations in order. Nothing else needs to be installed.

## Steps

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Copy the entire contents of [`supabase/migrations/m16_programming.sql`](../supabase/migrations/m16_programming.sql) into the editor and click **Run**. It adds the programming path, four language modules, tutorials and problems.
3. In a **new query**, copy the entire contents of [`supabase/migrations/m17_programming_unlock.sql`](../supabase/migrations/m17_programming_unlock.sql) and click **Run**. It adds the per-language lesson gate, guarded hint/solution reveals and the safe catalog view.
4. Verify with this query:

```sql
select
  (select count(*) from public.paths where id = 'path-programming') as paths,
  (select count(*) from public.modules where path_id = 'path-programming') as modules,
  (select count(*) from public.lessons l
     join public.modules m on m.id = l.module_id
    where m.path_id = 'path-programming') as tutorials,
  (select count(*) from public.exercises e
     join public.modules m on m.id = e.module_id
    where m.path_id = 'path-programming') as problems,
  (select count(*) from public.badges
    where id in ('badge-code-starter', 'badge-bug-squasher')) as badges;
```

Expected: `1 | 4 | 4 | 16 | 2`.

5. Reload the app. The Programming home now shows exactly four language cards; opening one shows its lesson first and its four problems once that lesson is complete.

Both migrations are safe to re-run. m16 only upserts programming content by id, so existing safety lessons, exercises, badges and admin edits are untouched; m17 is one idempotent transaction and never changes user rows, solved submissions or XP.

## What it changes

### m16 — content

- Adds `exercises.kind` and `exercises.solution` with a check constraint.
- Replaces `submit_exercise(text, text, date)` with `submit_exercise(text, text, date, integer)`; the extra argument is the number of hints opened. First solve awards `xp_reward`, plus 20 XP when no hint was used. Answers are compared as normalized text or static patterns — no user code is executed.
- Replaces `admin_save_exercise(...)` so saving without `kind`/`solution` preserves the existing values.
- Inserts the programming path, 4 modules, 4 tutorials, 16 problems and the 2 new badges.

### m17 — guided unlock

- Programming lessons are always open; the sequential Learn rules for all other paths are unchanged.
- A programming problem can only be checked, hinted or revealed after the lesson in the **same** language module is complete. The server rejects earlier requests with `PROGRAMMING_LESSON_REQUIRED` (SQLSTATE `PGR01`); the client shows a "finish the lesson" message.
- Hints are revealed one at a time through `reveal_exercise_hint(text)`; the answer key comes from `reveal_exercise_solution(text)` only after three failed checks (`PROGRAMMING_SOLUTION_NOT_READY`, SQLSTATE `PGR02`). Client-supplied hint counts cannot earn the no-hint bonus.
- The client reads `public.exercise_catalog`, which blanks programming hints and answers; authenticated users can no longer select them from `public.exercises`. Anon access to the recreated functions is revoked.
- Programming exercises and lessons from m16 do not need to be reinserted.

## Demo mode alternative

If you do not want to touch Supabase yet, add these to `.env` and restart Expo:

```dotenv
EXPO_PUBLIC_BACKEND_MODE=demo
EXPO_PUBLIC_DEMO_EMAIL=your-demo-email
EXPO_PUBLIC_DEMO_PASSWORD=your-demo-password
```

The offline demo backend already contains all programming content, the same per-language lesson locks and badge logic, so no SQL migration is needed in demo mode.
