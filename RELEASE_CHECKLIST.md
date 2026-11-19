# CodeBro release checklist

Run these in order. Never commit `.env`, keys, or this device's local build output.

## A. Steps I run

### 1. Apply the database migration

Use the Supabase SQL editor (or `psql`) against the real project.

- Existing project with M8 data: run **only** `supabase/migrations/m9_admin.sql`.
  It is idempotent, so running it twice is safe. It creates
  `public.content_versions`, the content-version triggers, and the
  `public.content_version()` RPC.
- Brand-new project: run `supabase/schema.sql`, then `supabase/seed.sql`.

Verify afterwards:

```sql
select proname
  from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('is_admin', 'admin_dashboard_stats', 'admin_list_users',
                   'admin_get_audit_log', 'admin_save_lesson', 'content_version');

select count(*) from public.content_versions;
```

### 2. Make the teacher account an admin

In *Table Editor → public.profiles*, find the teacher row and set
`is_admin = true`. The client cannot set this field.

```sql
update public.profiles set is_admin = true where email = 'you@example.com';
```

Sign out and back in so the app refreshes the profile.

### 3. Log in to EAS

```bash
npx eas-cli@latest login
```

### 4. Create the build environment variables

Required (both, per environment):

```bash
npx eas-cli@latest env:create --environment preview EXPO_PUBLIC_SUPABASE_URL <value>
npx eas-cli@latest env:create --environment preview EXPO_PUBLIC_SUPABASE_ANON_KEY <value>
npx eas-cli@latest env:create --environment production EXPO_PUBLIC_SUPABASE_URL <value>
npx eas-cli@latest env:create --environment production EXPO_PUBLIC_SUPABASE_ANON_KEY <value>
```

Optional: `EXPO_PUBLIC_BACKEND_MODE=supabase` (Supabase is already inferred from
the two keys) or `EXPO_PUBLIC_BACKEND_MODE=demo` for a demo build.

A build with **no** Supabase variables must show the configuration error screen,
not demo mode. A demo build must show the **Demo mode** label in the header.

### 5. Build the preview APK

```bash
npx eas-cli@latest build -p android --profile preview
```

The production profile builds an AAB (`app-bundle`) for the Play Store:

```bash
npx eas-cli@latest build -p android --profile production
```

### 6. Install the APK

Download the APK from the link EAS prints, install it on a real Android device,
open it, and confirm:

- With Supabase variables: the sign-in screen, no **Demo mode** label.
- Without Supabase variables: the configuration error screen.
- With `EXPO_PUBLIC_BACKEND_MODE=demo`: the **Demo mode** label, and admin screens
  only for the seeded demo admin account.

## B. Real-device test list

Test on at least one small phone and one large phone, with a real Supabase project.

### Navigation

- [ ] Hardware back works on every screen: welcome, sign-in, register, forgot
      password, recovery, onboarding, all four tabs, lesson, module, quiz,
      quiz results, exercise, challenge, leaderboard, streak, settings, and every
      admin screen.
- [ ] Back from a tab returns to Home, and back from Home exits the app (no trap).
- [ ] Back from a modal/confirmation closes it instead of leaving the screen.
- [ ] Deep link to `/admin` as a non-admin redirects to Home; the server also
      rejects admin RPCs.

### Keyboard avoidance

- [ ] Sign-in: the password field and the submit button stay visible when the
      keyboard opens, including on a small screen.
- [ ] Register: name, email, password and the terms checkbox stay reachable.
- [ ] Flag input on a challenge: the input and submit button stay above the
      keyboard.
- [ ] Exercise editor: the code input scrolls so the caret line stays visible.
- [ ] Onboarding and forgot-password: no field is hidden behind the keyboard.

### Layout and appearance

- [ ] Safe areas: nothing under the notch, punch-hole, status bar, or gesture bar
      on any screen, in portrait.
- [ ] Dark mode: every screen readable; no white flashes or invisible text;
      status bar icons switch with the theme.
- [ ] Font scaling at the largest system setting: no clipped text, no overlapping
      buttons, headers and stat tiles still readable.
- [ ] Rotation is locked to portrait and the layout does not break.

### Offline and sync

- [ ] Airplane mode: previously opened lessons still open from the cache.
- [ ] Offline progress is queued, then syncs after reconnect; XP increases once.
- [ ] Repeating the same lesson/quiz/exercise offline then reconnecting does not
      double-award XP.
- [ ] While offline, the app shows a clear offline state instead of hanging.
- [ ] After reconnect, content version is checked and stale content is refreshed.

### Content freshness

- [ ] Publish a new lesson as admin in the dashboard.
- [ ] As a student, background the app and foreground it (or reconnect): the new
      lesson appears without reinstalling or clearing data.
- [ ] Editing or unpublishing content invalidates the student cache.

### Admin and access

- [ ] A non-admin sees no Admin entry in Settings and is redirected from `/admin`.
- [ ] An admin sees the Admin entry, dashboard totals, content editors and the
      learners list.
- [ ] Challenge flags and quiz answers are never visible in the admin UI outside
      the editor, and never in the student app.
