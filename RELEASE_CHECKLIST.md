# CodeBro release checklist

Run these in order. Never commit `.env`, keys, or this device's local build output.

## A. Steps you run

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

### 3. Log in and link the project

```bash
npx eas-cli@latest login
# Run only if app.json has no expo.projectId yet:
npx eas-cli@latest init
```

### 4. Create the preview environment variables

Only these two are required. Names only are shown; paste each value at the CLI
prompt. Do not put values in shell history, docs or logs. Do not use
`--visibility secret` for `EXPO_PUBLIC_*` values because they are embedded in
the app.

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --environment preview --visibility sensitive
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --environment preview --visibility sensitive
```

The CLI marks `env:create` as deprecated in favour of `env:set`; the commands
above still work. `EXPO_PUBLIC_BACKEND_MODE` is optional. A demo build also
needs `EXPO_PUBLIC_DEMO_EMAIL` and `EXPO_PUBLIC_DEMO_PASSWORD` in the preview
environment; no demo credentials are bundled by default.

A build with **no** Supabase variables must show the configuration error screen,
not demo mode and not the admin screens.

### 5. Build the preview APK

```bash
npx eas-cli@latest build -p android --profile preview
```

Free-plan builds are queued and can take several minutes. EAS prints the build
page and APK download link when it finishes.

### 6. Install and smoke-test the APK

Download the APK, allow *Install unknown apps* for the browser/file manager,
install it on a real Android device and confirm:

- With Supabase variables: sign-in screen loads, no **Demo mode** label and no
  configuration error screen.
- As a non-admin: no Admin entry in Settings; deep-linking to `/admin`
  redirects to Home.
- As an admin (`profiles.isAdmin` is true): Admin entry and dashboard open.
- With Supabase variables removed from the environment and a fresh build:
  configuration error screen only, no **Demo mode** label and no admin screens.
- With demo mode explicitly configured: **Demo mode** label is visible and only
  the seeded demo account has admin access.

This preview APK is sideload-only; it is not a Play Store artifact. Each update
must be installed manually, and `android.versionCode` in `app.json` must
increase for the new APK to install over the old one.

### 7. Production AAB (Play Store)

Use the `production` environment. The AAB cannot be sideloaded directly; upload
it to Play Console, or use the preview APK for direct installs.

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --environment production --visibility sensitive
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --environment production --visibility sensitive
npx eas-cli@latest build -p android --profile production
```

### 8. Local verification before building

```bash
npx tsc --noEmit
npx expo lint
npx jest --runInBand
npx expo-doctor
npx expo export --platform android
```

### 9. Troubleshooting

| Symptom | What to do |
|---|---|
| `Not logged in` | Run `npx eas-cli@latest login`. |
| Project not linked / no `expo.projectId` | Run `npx eas-cli@latest init`. |
| Configuration error screen | Create both preview variables above and rebuild; env changes are baked into the APK. |
| URL reported invalid | `EXPO_PUBLIC_SUPABASE_URL` must be `https` on a `*.supabase.co` host. |
| `env:create` says the variable exists | Use `--force` only when intentionally replacing that variable. |
| Build stays queued | Free plans are queued behind paid builds; wait or retry later. |
| Install blocked by Android | Allow *Install unknown apps* and accept the Play Protect warning. |
| New APK will not install over old one | Increase `android.versionCode` in `app.json` and rebuild. |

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
