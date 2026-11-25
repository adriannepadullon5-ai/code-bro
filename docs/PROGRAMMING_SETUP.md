# Programming panel — Supabase setup

The app code is complete. To use the Programming tab against Supabase, apply one migration. Nothing else needs to be installed.

## Steps

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Copy the entire contents of [`supabase/migrations/m16_programming.sql`](../supabase/migrations/m16_programming.sql) into the editor and click **Run**.
3. Verify with this query:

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

4. Reload the app. The Programming tab now lists Java, Python, CSS and HTML tutorials and their problems.

The migration is safe to re-run. It only upserts programming content by id, so existing safety lessons, exercises, badges and admin edits are untouched.

## What it changes

- Adds `exercises.kind` and `exercises.solution` with a check constraint.
- Replaces `submit_exercise(text, text, date)` with `submit_exercise(text, text, date, integer)`; the extra argument is the number of hints opened. First solve awards `xp_reward`, plus 20 XP when no hint was used. Answers are compared as normalized text or static patterns — no user code is executed.
- Replaces `admin_save_exercise(...)` so saving without `kind`/`solution` preserves the existing values.
- Inserts the programming path, 4 modules, 4 tutorials, 16 problems and the 2 new badges.

## Demo mode alternative

If you do not want to touch Supabase yet, add these to `.env` and restart Expo:

```dotenv
EXPO_PUBLIC_BACKEND_MODE=demo
EXPO_PUBLIC_DEMO_EMAIL=your-demo-email
EXPO_PUBLIC_DEMO_PASSWORD=your-demo-password
```

The offline demo backend already contains all programming content and badge logic.
