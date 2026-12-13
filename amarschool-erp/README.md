# SSPoint ERP — School & College Management

Live: **https://sspoint.website** (Vercel) · Data: **Supabase** (`iaxgggfdxtlwirafuyqc`, ap-southeast-1)
Instant notifications: **Supabase Realtime (~250 ms)** + **Web Push (VAPID, background)**

A complete school-ERP sandbox — 48 routes, 4 roles, Bangla labels with English data —
now backed by a real Postgres database and real push delivery. No mock-only screens:
every action writes to Supabase and every dependent view (list, dashboard, report, audit log)
updates from the same store.

---

## 1. Stack

| Layer | Choice |
|---|---|
| UI | React 19 + Vite 8, custom design system (`src/styles.css`), bundled Noto Sans Bengali |
| State | `DataContext` — local store + debounced batched mirror to Supabase |
| Database | Supabase Postgres — typed tables (`students`, `teachers`, `invoices`, `exams`, `notices`, `app_users`, `sms_log`, `audit_log`, `push_*`) + `erp_docs` JSONB for the long-tail modules |
| Notifications | Realtime channel on `push_messages` + `sspoint-push` edge function (RFC 8291 aes128gcm, VAPID ES256, zero deps) |
| Hosting | Vercel project `sspoint-erp`, custom domain `sspoint.website` |
| PWA | `sw.js` service worker, web manifest, app icons |

## 2. Demo logins

| Role | Mobile | Password |
|---|---|---|
| Admin / Principal | `01711-000111` | `admin123` |
| Teacher | `01711-000222` | `teacher123` |
| Student | `01711-000333` | `student123` |
| Parent | `01711-000444` | `parent123` |

Login screen par one-click demo chips ache (admin / teacher / student / parent).

## 3. Push notifications — how "super fast" is achieved

```
browser ──insert──► push_messages ──trigger(net.http_post)──► sspoint-push ──► Web Push endpoints
                          │
                          └── Supabase Realtime ──► every open tab in ~200-400 ms
```

* **Composer:** bell icon → *Push পাঠান* → title/message/target page/audience. The browser
  inserts the row directly, so the open tabs get it in **~240–400 ms** (measured).
* **Background:** the DB trigger fans the same row out to all `push_subscriptions`;
  the edge function encrypts and sends with VAPID `urgency: high`, TTL 300.
* **Enable on a device:** bell → *🔕 Push চালু করুন* → allow permission. Device is stored in
  `push_subscriptions`; dead endpoints (404/410) are pruned automatically.
* Edge function is warmed on app load so the first real push never pays a cold start.
* Verified: in-app delivery 1 live notification in the bell within 0.6 s of the toast.

## 4. Data model

Typed tables keep a column-per-field mirror of the app store (`id` is the app id —
`STD-1001`, `INV-2041`, … — so client upserts are idempotent):

`schools · app_users · students · teachers · attendance · invoices · exams · marks · notices · sms_log · push_subscriptions · push_messages · audit_log`

Every other module collection (admissions, certificates, scholarships, library, inventory,
events, feedback, online classes, alumni, transport, hostel, gate, backups, branches,
payroll, expenses, leaves, assignments, results, subjects, fee heads) is stored in
`erp_docs (school_id, key, id, data jsonb)` — one row per record, realtime-enabled.

Sync behaviour (`src/lib/sync.js`):
1. On load → pull every collection from Supabase (cloud wins over the local seed).
2. On change → debounce 900 ms → upsert only the slices whose JSON changed.
3. Offline / error → local state keeps working, status shown in the console panel.

## 5. Module map (48 routes)

* **Main** — Dashboard (4 role variants), Calendar
* **Admission & Students** — Admissions (select → admit → appears in Students), Students (+add, promotion), Teachers, Classes & Sections, Subjects
* **Academic** — Attendance (+report), Class Routine, Assignments (+grading), Examination (schedule, marks entry, result publish, marksheet with live merit), Online Classes, Library (issue/return/add), ID Cards, Syllabus tracker
* **Finance** — Fees & Collection (collect, invoice generate, heads), Accounts (income/expense, payroll run, ledger, CSV export), Reports (9 live reports + CSV/print)
* **Operations** — Transport, Hostel, Leaves (apply/approve), Notices, SMS gateway (balance, top-up, log), Payroll, Users & roles, Settings, Backup & restore, Audit log, Notification prefs
* **Modules** — Certificates, Scholarships, Inventory, Events, Feedback, Alumni, Branches, Gate/visitor, Meal plan, Appearance

## 6. Local development

```bash
npm install
npm run dev        # http://localhost:5173 (host 0.0.0.0 for preview)
npm run build      # dist/
npm run preview
node ssrtest.mjs   # SSR smoke test: all 48 routes × 4 roles
node e2e.mjs       # Playwright flows (needs a dev server on :5173)
```

Environment (`.env.example`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON`, `VITE_VAPID_PUBLIC`.
Only the anon/publishable key is ever shipped to the browser.

## 7. Deploy

Vercel project **sspoint-erp** → domain `sspoint.website`.

DNS to point the domain at Vercel (`get_domain_config` currently reports `misconfigured`):

| Type | Name | Value |
|---|---|---|
| A | `@` | `216.198.79.1` (secondary: `76.76.21.21`) |
| CNAME | `www` | `dcd6bc3fb1ba5f9b.vercel-dns-017.com` |

Once DNS resolves, Vercel issues the certificate and the deployment protection is bypassed
for the custom domain — no extra step needed.

## 8. Notes

* Row-level security: every table has a permissive sandbox policy (`demo_all`) so the demo
  works without auth; swap in role policies when real auth is enabled.
* Screenshots for each major screen live in `docs/`.
* `sspoint-ping` / `sspoint-ping2` edge functions are diagnostics only and can be deleted.

---

## 9. Mobile app mode

`@media (max-width: 900px)` e mobile-first layer:

- **Bottom tab bar** — Home · Students/Routine · Fees · Notices · Menu, safe-area aware.
- **Flat surfaces** — card/stat border + shadow baad, content edge-to-edge, stats 2×2 hairline grid.
- **Top bar = app header** — shudhu page name + 3 icon (search / theme / bell).
- **Duplicate title removed** — page-head h2 mobile e hide.
- **Lists** — table horizontally scrollable, first column (name) sticky.
- **Forms** — 2-column grid mobile e stack, input 16px (iOS zoom off), modal bottom sheet.
- **Login** — full-screen, gradient header top e.
- **Bell** — full-width sheet.
- Desktop (>=901px) layout ager moto-i.

Bundle `live/app.js` · CSS `live/app.css` (stable names, `?v=10`) · production `dpl_8pv5B8qFqN3SkuMPmuVFozzdDiVJ` (READY / PROMOTED).

## 9b. Database write-through (round 10)

Every in-app action now lands in Supabase the moment it happens:

- `patch()` in `DataContext.jsx` calls `syncNow(slice, next)` → immediate upsert per action (students, teachers, invoices, exams, notices, users, audit, sms → typed tables; everything else → `erp_docs`).
- Failures go to a localStorage **outbox** (`sspoint_outbox_v1`), retried every 15 s and on `online`.
- Realtime: `alter publication supabase_realtime add table …` for all 13 tables (before this round only 3 were published, so cross-device updates never arrived).
- Scalars (`resultPublished`, `smsBalance`) are stored as `{value: x}` and unwrapped on read — the wrapper used to leak into the UI and freeze the Publish button.
- Singletons keep stable ids: `settings→config`, `school→profile`, `syllabus→plan`, `notifications→prefs` (prefs is one document containing the whole array, not one row per switch).

### Routes on Vercel

`vercel.json` rewrites cannot be shipped through the connector, so **every route has its own static entry file** (`<route>/index.html`, same 1-line shell). Directory-style URLs (`/fees`, `/students/new`, `/classes/subjects`) all return 200 and render; `/sw.js` is a single file at the root.

## 9c. Sync correctness + remaining write paths (round 12)

Fixes that came out of a route-by-route write audit on production:

- **Push loop was re-uploading the whole local store.** The 900 ms debounced push compared every
  `CLOUD_KEYS` slice and re-upserted all of them whenever one changed; a realtime echo of its own
  write could then land a *stale* copy over a fresh edit (a routine cell flipped back within 4 s).
  Now a `dirty` ref marks only the slices the user actually touched, and a slice with an unflushed
  edit ignores realtime echoes until its own POST returns.
- **Object singletons vs array singletons.** `routine` / `meals` / `notifConfig` are single objects
  (`DOC_ID` ids `routine`, `meals`, `notif`), while `notifications` is one document that legitimately
  holds an array. `OBJ_SINGLETONS` normalises `[doc] → doc` only for the former — collapsing
  `notifications` broke every notification toggle.
- **Cloud prune.** After an `erp_docs` upsert the write path deletes rows of that key that no longer
  exist locally, so in-app deletes reach Postgres (before, only inserts/updates did).
- **Unseeded slices keep their demo seed.** A slice whose cloud copy is an empty array (never written,
  e.g. `transport`) now falls back to the local seed instead of rendering blank.
- **New write paths:** routine grid (click a cell → subject → `routine` doc), calendar events
  (create/edit/delete against `events`), meal menu / per-meal rate / meals-served (`meals`),
  notification channel + quiet hours + language (`notifConfig`), admission applications
  (new application + real merit-list ranking).

Verified: `routinetest.mjs` 7/7, `ctatest.mjs` 8/8, `broad2.mjs` 20 routes
(routine · meals · notifConfig · calendar · admissions · feedback · certificate · inventory now all
persist), `live2.mjs` (fee payment + notification prefs), `live3.mjs` (cross-browser realtime),
`ssrtest.mjs` 192/192, `prodcheck.mjs` 9/9 on `sspoint-edu.vercel.app`, `prodroute.mjs` 45/45 routes
with zero page errors.

### Shipping a rebuild (no Vercel deploy needed)

`vite.config.js` sets `base` to the Storage URL, so font/asset URLs inside `app.css` are absolute.
Rebuild and upload only these four objects to `app-assets/live/` (POST + `x-upsert: true`):

```
app.js  ← dist/assets/index-*.js
app.css ← dist/assets/index-*.css
assets/noto-bengali-DeF8kf4m.woff2
assets/noto-latin-BEfni1Yl.woff2
```

The shell already fetches `app.js?v=10` with `cache: 'no-cache'`; bump the `?v=` in
`deploy/shell.html` (+ the 51 `<route>/index.html` copies) only when you want a hard cache break.

## 9d. Push notifications — VAPID key pair fix (round 13)

Push was configured but **could never deliver**. Three different VAPID P-256 keys were in play:

| Where | Key |
|---|---|
| `push_subscriptions` (browser) | `BOd76S3…` (`04e77be9…` hex) — old default in `src/lib/supabase.js` |
| function secrets `VAPID_PUBLIC_KEY` | `39993d3f…` |
| function secret `VAPID_PRIVATE_KEY` | derived public `1e2e726d…` — **unrelated to both** |

FCM therefore answered 401 for every device (`push_messages.failed = 1`). Step 4 also gave a 500:
the function built its insert URL as `push_messages?select=*&skip_fanout=1`, and PostgREST parsed
`skip_fanout` as a filter (`PGRST100 dev.log`).

Fixed:
1. Generated one fresh P-256 pair; secrets `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`
   now come from it (`nl5wdM…` private, `BIYLxdfu…` public).
2. `src/lib/supabase.js` + `.env.example` carry the matching public key.
3. `sspoint-push` v5: plain REST insert (`POST rest/v1/push_messages` + `Prefer: return=representation`).
4. `enablePush()` compares `subscription.options.applicationServerKey` with the current key and
   re-subscribes when it differs, so old browsers heal themselves instead of staying silently dead.
5. Stale FCM subscriptions from the old key were deleted.

Verified: `push_messages` insert → **bell feed 0 → 1 in <5 s** (Realtime), DB trigger → `pg_net` →
`sspoint-push` no longer errors, and a fan-out with zero devices returns `{devices:0}` instead of 500.
Turning the bell's **🔕 Push চালু করুন** toggle on registers the device; after that
`delivered` should be ≥ 1 on each send.

## 9e. Google sign-in (round 14)

Wired end-to-end through Supabase Auth (OAuth 2.0 + PKCE), no new dependency.

- Login page: **Google দিয়ে সাইন ইন** button between the password form and the demo chips
  (`.btn-google`, bilingual, dark-theme aware).
- `signInWithGoogle()` → `supabase.auth.signInWithOAuth({ provider:'google', redirectTo: origin + '/login' })`.
  `/login` is used as the return URL on purpose: it is an existing deployed route, so the
  round-trip needs no new Vercel file. `src/pages/AuthCallback.jsx` is also wired at
  `/auth/callback` for a future deploy that ships that route.
- Login page detects `?code=…` / `#access_token`, exchanges it (`completeOAuth`), resolves the
  Google profile onto an `app_users` row by email (`resolveGoogleUser`) and calls
  `loginWithGoogle()` → same `ams_user` session the rest of the app already uses.
- Role mapping: `app_users.role` (admin/teacher/student/parent); unknown email → `student`
  with `status: Guest`, `roleSource: new-google-account`.
- Client auth config changed from `persistSession:false` to PKCE + persisted session so the
  OAuth result survives the redirect (data queries still run on the anon key).
- Project auth config: Site URL `https://sspoint-edu.vercel.app`, allow-list
  `/login`, `/auth/callback`, `https://sspoint-edu.vercel.app/**`, `sspoint-erp.vercel.app/login`,
  localhost 5173/5199/3000.

**Remaining manual step (Google secret):** create the OAuth client in Google Cloud and paste
Client ID / secret into Supabase → Authentication → Providers → Google. Until then the button
returns `Unsupported provider: provider is not enabled` (verified). Full walkthrough:
`docs/GOOGLE-LOGIN.md`.

## 9f. Zero dummy data — everything lives in Postgres (round 15)

Target: no screen may show data that is not in Supabase, and no button may fake success.

### Removed from source
- `src/data/mock.js` **deleted** (46 exports, 11 importing files). `grep -r "data/mock" src/` → 0 hits.
- `DataContext` no longer seeds a dataset: `buildSeed()` → `buildEmpty()`. A missing table now
  renders an empty state instead of demo rows.
- Fake generators deleted: attendance report pseudo-random marks `(attend + d*7) % 10`
  (now reads `db.attendance` rows for the selected month/class), hardcoded routine grids in
  Dashboard / Teachers / Calendar / Routine (now `db.routine`), hardcoded certificate letterhead
  and "07 Dec 2026" date (now `db.settings`), hardcoded payment student/head text (now live
  invoices), seeded meal menu / notification prefs, `rolesMatrix` from code (now `erp_docs`).

### Authentication is server-side
- Migration `app_users_credentials_and_verify_login`: `pass_hash` + `designation` columns,
  bcrypt via `extensions.crypt`/`gen_salt`; **no plain-text password anywhere in the bundle**.
- `verify_login(p_mobile, p_pass)` — security definer, matches phone digits-only, ignores
  `Inactive`, grants `anon`. Wrong password → `[]`.
- `demoAccounts()` reads active `app_users` rows, so the login chips are database accounts.
- `update_profile`, `change_password` (raises on wrong current password), `update_app_user` RPCs.
- Profile page now writes through `update_profile` / `change_password`; verified: designation
  change survived reload and is stored in `app_users.designation`.

### Write-through verified live (sspoint-edu.vercel.app)
| Action | Result |
|---|---|
| Login `01711-000111 / admin123` (bcrypt RPC) | dashboard ✅, wrong password rejected |
| Profile save | `app_users.designation` updated, survives reload |
| Notification toggle | `erp_docs.key=notifications` updated |
| Appearance accent | `erp_docs.key=preferences` = `{"accent":"#0f766e"}`, re-applied on boot (`AppearanceSync`) |
| Meal menu edit | `erp_docs.key=meals` updated, survives reload |
| Backup Now | real `dumpStore()` snapshot of 10 tables, row written to `erp_docs.key=backups` |
| 41 routes × admin | all render non-empty from DB, no page errors |

### Still environment-dependent (not fake, just unconfigured)
- Google provider disabled until the OAuth client secret is pasted in Supabase (§9e).
- SMS gateway / payment gateways are recorded as settings + logs (`sms_log`, `gateways` flags);
  nothing claims a message was delivered by a provider that is not connected.
- Web Push delivery needs a device subscription (§9d).

## 9g. Access control + real actions (round 16)

### Security fix (was critical)
Every table carried a `demo_all` policy with `qual: true` for `anon`, so the public anon key
could read and write everything — **including `app_users.pass_hash` once passwords moved there**.
Proven with a curl dump of bcrypt hashes. Fixed by:

- `public.app_credentials` — passwords moved out of `app_users` (the column is dropped) into a
  table with **`revoke all` from `anon, authenticated`** and RLS on. Anon read → `42501 permission denied`.
- `public.app_sessions` — server-side sessions. `login()` returns an opaque `uuid` token
  (7-day expiry, deleted on logout / deactivate / password change). Same revoke treatment.
- `session_user(token)` — `security definer` resolver used by every privileged function.
- Privileged RPCs now take `p_token` and enforce both authentication **and** authorisation:
  `update_profile` (own row only), `change_password` (bcrypt verify, old signature dropped),
  `admin_create_user`, `admin_update_user`, `admin_set_user_status`, `admin_reset_password`
  (role must be `admin`). The unauthenticated `update_user` variants were dropped.
- `demo_accounts()` RPC replaces the direct `app_users` select for the login chips.
- Client keeps the token in `ams_token`, sends it with every privileged call, and clears it on
  logout (`logout()` server-side).

### Role-based route guards
`rolesForPath()` in `src/nav.js` derives permissions from the same navigation tree the sidebar
uses (child routes inherit their group's roles). Every route in `App.jsx` is wrapped in
`RoleGuard`; 39 routes now answer 403-style for the wrong role instead of rendering admin tools.

| role | /dashboard | /students | /accounts | /users |
|---|---|---|---|---|
| admin | ok | ok | ok | ok |
| teacher | ok | ok | blocked | blocked |
| student | ok | blocked | blocked | blocked |
| parent | ok | blocked | blocked | blocked |

### Per-user data scoping
`DataContext` exposes `myStudent`, `myInvoices`, `myResults` (matched by name, else by phone).
`/my-payments`, Result/Marksheet and the student dashboard use them, so a guardian sees only
their child. Verified: student and parent logins show `Rafiul Islam` and **no other student's
invoices**.

### Fake buttons replaced with real behaviour
| Button | Now |
|---|---|
| Tabulation Sheet | downloads a CSV of every result row |
| Fee Receipt | downloads `receipt-<invoice>.txt` with school letterhead |
| Payslip | downloads `payslip-<name>.txt` from the payroll row |
| Marksheet Print | opens the print dialog for a real PDF save |
| Transport "View Students" | modal listing students assigned to that route |
| Hostel "Details" | room-level occupancy table |
| Assignment / Notice "Remind" | writes an SMS outbox row (per class or per guardian) |
| Online class CSV / link / recording | real download, clipboard write, real URL open |

### SMS honesty
`sendSms` only marks a message `Sent` when a gateway is configured **and** the balance covers it;
otherwise it is stored as `Queued` with the reason, and the toast says so. No delivery is claimed
for a provider that is not connected.

### Verified live (sspoint-edu.vercel.app)
- admin: 39/39 routes render from DB, 0 page errors · SSR 48 × 4 roles = 192/192
- users page: deactivate → DB status change (survived reload) → reactivated
- downloads: tabulation CSV, fee receipt, payslip all produced real files
- student/parent: `/users` blocked, `/my-payments` scoped to their own record

## 9h. Username login + Radha admin (round 17)

- New column `app_users.username` (unique, case-insensitive index). `login()` and
  `verify_login()` now match **either** the username **or** the phone number, so
  `01711-000111 / admin123` keeps working while `radha / radha@2026` also works.
- Admin account created in the database (no credentials in the bundle):
  `USR-9 · Radha · username "radha" · role admin`, password stored as a bcrypt hash in the
  locked-down `app_credentials` table.
- Login page: the first field is now **User ID / Mobile No** and no longer strips non-digits,
  so a username like `radha` is accepted (it was being reduced to an empty string before).
- Admin side: "নতুন ইউজার" form gained **User ID** and **Password** fields, and the user list
  gained a **Set ID** action (admin-only RPC `admin_set_username`) for accounts created before
  usernames existed. The table shows a **Login ID** column, and the login chips show usernames.
- Verified live: `radha / radha@2026` → dashboard, wrong password rejected, token issued,
  `/users` opens for the new admin and lists `radha` in the Login ID column.

## 9i. Login page redesign — flat + shimmer (round 18)

- Removed: the left gradient hero panel, the brand/feature cards, the "2,300+ institutions"
  blurb, the card container + drop shadow, the "Demo accounts / 2300+" copy, the gradient header
  strip, and the marketing footer (all `login-wrap` / `login-art` / `login-card` / `login-feature`
  styles, including their dead mobile + dark-theme overrides).
- Now: one centred column (max 348px) on a flat `#f4f6fa` surface — logo, `Sign in`, school
  name from the database, two inputs, remember + forgot, one dark primary button, Google button,
  compact quick-sign-in chips, one-line footer.
- **Shimmer (skeleton)**: `.sk` + `.sk-chip` placeholders with a translating gradient sweep are
  shown for the quick-sign-in area while `demo_accounts()` is in flight, plus an inline spinner
  inside the Sign in button while authenticating. `prefers-reduced-motion` disables both.
- Regression caught while doing it: the shared `.field` / `.row-between` / `.input-group` rules
  lived inside the deleted login block and are used by 180+ form fields across the app — they were
  restored as shared primitives, and `.input-group input` got `flex: 1 1 auto` (the input was
  overflowing its 348px field and making it look like a stray box).
- Verified live: desktop + 390px mobile screenshots clean, 5 shimmer tiles on load, login
  `radha / radha@2026` → dashboard, no page errors, SSR 48 × 4 still green.

## 9j. Responsive inner panel (round 19)

Goal: the admin panel itself must adapt on phone and desktop — no sideways scrolling, no filler
cards/text, no chrome.

### What changed
- **Tables become stacked rows on ≤900px.** A tiny `MutationObserver` (`src/lib/tableLabels.js`)
  stamps each cell with its column name as `data-label`; CSS then renders the first cell as the
  row title and every other cell as `LABEL — value`. No per-page markup was touched, so all
  ~40 tables (students, invoices, users, attendance, payroll, audit…) behave the same.
  Horizontal table scrolling is gone.
- **Attendance register** gets its own compact grid: `roll · avatar+name · P L A` on one line
  (was 3 stacked blocks per student, one class filled 3 screens — now fits one).
- **Card chrome removed on mobile**: no borders, no shadows, no rounding, no subtitles
  (`card-h p` is the filler copy), stats lose the decorative icon tile, stat value sits above
  its label, page titles are hidden (the top bar already names the page) and the description
  clamps to one line. Page actions scroll horizontally as a chip row.
- **No horizontal overflow anywhere.** `grid-2/grid-3` children get `min-width: 0`, `.card`
  in a grid gets `overflow: hidden`, `.table-wrap` owns the scroll. The `/users` table also
  dropped its always-empty "Last Login" column and widened its grid track.
- Desktop/tablet keep the card look; ≤1100px drops 3-column grids to 2.

### Fake data found and replaced while doing this
- Student "Attendance %" was reading a **non-existent** `attend` field (the column is
  `attendance` and is null) — the progress bar was empty for every student. Now derived from the
  real `attendance` register (`rateOf()` in DataContext), showing `—` when no register exists.
  Same fix applied to Dashboard, Reports export and the student detail panel.
- Dashboard "Fee collection breakdown" donut had hardcoded `168000 / 42000 / 36500 / 21500`;
  now grouped live from `invoices` by fee head, with the defaulter % computed.
- Fees "Payment Method" bars were fixed `42/24/21/13%`; now counted from invoice payments.
  Added `invoices.method` + `invoices.trx` columns so the split is real data.

### Verified
- Automated audit over **28 routes × 3 viewports** (390 / 768 / 1440): `scrollWidth -
  clientWidth === 0` on every page, no page errors, every page non-empty.
- SSR 48 routes × 4 roles: 192/192.
- Screenshots checked on phone: students list (stacked rows), attendance (single-line rows),
  fees, dashboard.

## 9k. Logo + round-19 polish (round 19)

Request: **school-er nijer logo use koro** (supplied Google image), panel auto-responsive,
no extra box/card/text.

### Logo
- The supplied `lh3.googleusercontent.com/...=s96-c` URL turned out to be a **96×96 thumbnail of
  the real crest**. Google serves the same image at larger sizes, so the build uses
  `...=s512-c` (512×512, 346 KB) downscaled to **160×160 / 47 KB** (`src/assets/logo.png`).
- **Bundled, never hotlinked.** The preview iframe is `sandbox="allow-scripts"` with no network,
  so an external URL would not render. `components/icons.jsx` → `<Logo>` is now
  `<img src={logoUrl} …>` (Vite hashes it to `assets/logo-BnmDpDOJ.png` on Storage).
- Used at: sidebar brand (38 px), login mark (40 px), auth-callback (52 px), favicon +
  apple-touch-icon (`icon-512.png`), PWA manifest (`192`, `512`, maskable) and the service
  worker's notification icon (`app-assets/live/icon-512.png`, was a stale `v1/icon-192.png`).
- Display size stays ≤ 40 px so the true 160 px asset is never upscaled.

### Dashboard re-layout (found while screenshotting)
- **Defaulter count was counting invoices, not students** → `130%` inside the donut. `stats.defaulters`
  is now the distinct set of students with an unpaid balance (`26`), and the attendance rate no
  longer falls back to a hardcoded `92`.
- Donut centre now shows the **largest fee head's share** with that head's name; the legend values
  are real taka (`format` prop on `<Donut>`, was raw `70200`).
- "Monthly Collection" no longer renders one lone bar in a 190 px-tall empty box — it is a compact
  `month → track → ৳` row list, and its subtitle is derived (`Dec 2026`, was the hardcoded
  `Jul – Dec 2026`). "Class performance" uses the same inline bars, so no column of dead space.
- The three chart cards moved into the right column beside the recent-students table
  (`.dash-split` = `1.7fr / 1fr`, top-aligned); on ≤900 px they stack before the long list and the
  cards lose their chrome, the donut shrinks to 118 px.
- Login: the "QUICK SIGN-IN" label, the shimmer line and the bordered chip cards are gone — the real
  accounts from `app_users` now render as plain hairline rows (`01711-000111 — Admin`), each a
  one-tap sign-in. No marketing copy, no box.

### Verified
- 28 routes × 390/768/1440 → **0 px overflow**, no page errors, all non-empty (re-run after every
  upload); `ssrtest.mjs` 192/192.
- Live `/login` + `/dashboard` screenshots at both widths: crest renders (`naturalWidth 160`,
  1 network fetch, 200), login form present, no console errors.
- Deploy: **Storage upload only** (`app.js`, `app.css`, `manifest.webmanifest`, `icon-*.png`) —
  the previously deployed shell already points at `live/`, so no Vercel redeploy is needed.
  ⚠️ Do **not** `create_deployment` with just `index.html`/`404.html`: the connector-created
  deployment has no `vercel.json` rewrites and every inner route 404s. The multi-route tree was
  restored by redeploying `dpl_653BaWrdDKrvbyJxtiQ1r3yhfUpL`.

## 9. Deploy status (verified live)

| Item | Status |
|---|---|
| **Live app** | ✅ **https://sspoint-edu.vercel.app** (public, no SSO) |
| Deep links (`/dashboard`, `/fees`, `/students/STD-1002`) | ✅ work via `404.html` shell fallback (Vercel reroutes unmatched paths) |
| `/sw.js` (Web Push) | ✅ 200, registers after login |
| PWA manifest | ✅ Storage `app-assets/live/manifest.webmanifest` |
| Supabase `sspoint-erp` (`iaxgggfdxtlwirafuyqc`) | ✅ 13 tables + `erp_docs`, realtime on `push_messages`/`notices`/`erp_docs` |
| Push | ✅ `পাঠানো হয়েছে · Realtime ~240 ms · Web Push ব্যাকগ্রাউন্ডে যাচ্ছে` |
| Mobile (iPhone 13 viewport) | ✅ login renders, no errors |
| `ssrtest.mjs` | ✅ `ALL OK (48 × 4 = 192)` |

### Deploy recipe (Vercel connector limits)

The Vercel connector rejects JSON-looking file contents and only reliably lands **one-line text** files, so the deployed root contains exactly:
`index.html` (shell, one line), `404.html` (same shell — gives SPA deep links), `sw.js` (one line), `robots.txt`.

The React bundle/CSS/fonts/icons/manifest stay in Supabase Storage `app-assets/live/` and are loaded by the shell.
Current bundle: `live/index-D-uZwU6v.js`. **Rebuild korle** ei hash-ta shell-e update korte hobe (`deploy/index.html`).

### URL niyom

| URL | Ki |
|---|---|
| `https://sspoint-edu.vercel.app` | ✅ canonical (share this) |
| `https://sspoint-erp.vercel.app` | ✅ same app (old alias) |
| `https://sspoint.vercel.app` | ❌ onno karor project |
| `https://sspoint.website` | ❌ removed (DNS kokhono set hoy ni) |
## 9l. "সাইট কিছু দেখায় না" — ফিক্স (২০২৬-১২-০৭)

**লক্ষণ:** `sspoint-edu.vercel.app` খুললে সাদা/ফাঁকা পেজ — লগইন ফর্ম আসে না।

**আসল কারণ:** সার্ভার ঠিকই ছিল (`/`, `/login`, `app.js`, `app.css` সব 200, CORS `*`)।
সমস্যা ছিল **পুরোনো খোলা ট্যাব + বড় ৮১৮ KB বান্ডল** — বান্ডল লোড ফেল করলে শেল স্ক্রিপ্ট কিছুই
দেখাত না, ফলে ফাঁকা পেজ।

**ফিক্স — split boot loader (v15, এখন লাইভ):**
- `index.html` (প্রতি রুটে আলাদা ফাইল, ~২৯০ B): শুধু `<div id=root>` + `<script src=/boot.js>`।
  **কোনো CSS/ফন্ট/আইকন লিংক নেই** (আগের ভারী শেলে ওগুলোই ভাঙছিল)।
- `/boot.js` (৩.৫ KB): নিজেই ইনলাইন `<style>` দিয়ে স্প্ল্যাশ বানায়, তারপর `app.css` ও
  `app.js` ইনজেক্ট করে। ৩ ধাপে চেষ্টা: `import()` → `fetch`+Blob `import()` → `<script type=module>`।
  সব ফেল করলে বাংলায় "অ্যাপ লোড হয়নি" + **Retry** বাটন দেখায়; স্প্ল্যাশ তখনই লুকায় যখন `#root`-এ
  সত্যিই DOM তৈরি হয় (টাইমারে নয়)।
- `/sw.js`: আগের ফেচ-হ্যান্ডলার সরানো হয়েছে (ক্যাশ-স্টেল সমস্যা + ব্যান্ডউইথ); এখন শুধু
  push/notification + `postMessage('kill')` দিয়ে নিজেকে unregister করার সুযোগ।
  ম্যানুয়ালি সার্ভিস ওয়ার্কার মুছতে: `https://sspoint-edu.vercel.app/sw.js` কনসোল থেকে
  `navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()))`, বা
  DevTools → Application → Service workers → Unregister।

**ডিপ্লয়ের নিয়ম (গুরুত্বপূর্ণ):** connector দিয়ে ডিপ্লয় করলে **পুরো ৫৪-ফাইল পেলোড** প্রতিবার
যেতে হবে (`index.html` + ৫০ রুটের `index.html` + `boot.js` + `sw.js` + `robots.txt`)।
শুধু `index.html` দিলে বাকি সব রুট 404 হয়। `vercel.json` কানেক্টর গ্রহণ করে না (400
`files[N].data should be string`) — তাই ৫০টি রুট-ফাইল হাতে রাখতেই হবে।
সোর্স: `/home/user/deploy_files.json`।

**যাচাই (লাইভ, ২০২৬-১২-০৭):** `dpl_Htt4qABvqoGfG5G2qdCtUiYBAR9b` → READY, alias
`sspoint-edu.vercel.app`। ৩৯০px-এ `/login`, `/dashboard`, `/students`, `/fees`, `/exam/marks`
সব রেন্ডার, `overflow: false`, console error শূন্য; `radha / radha@2026` লগইন করে
`/dashboard` ("স্বাগতম, Radha")।

## 9m. Home page — BunonPrep-style (২০২৬-১২-১০)

- `src/components/Hero.jsx` নতুন: গ্রেডিয়েন্ট প্যানেল + pill + বড় টাইটেল (accent line) + বুলেট লিস্ট +
  CTA + ডানে লাইভ "কার্ড"। সব সংখ্যা DataContext থেকে (stats / db.students / db.teachers / db.classes)।
- `/login` = landing + লগইন: টপবার (লোগো, EIIN, সেশন), hero, নিচে বাঁয়ে লগইন কার্ড + ডানে ৬টি ফিচার টাইল
  (প্রতিটির সাবলাইন আসল সংখ্যা সহ), ফুটার। `#auth` / `#feat` অ্যাংকর।
- `/dashboard` = একই hero কম্প্যাক্ট আকারে (pill, "স্বাগতম, X", তারিখ, রোল-ভিত্তিক CTA, ডানে ৫টি KPI চিপ)।
- রং: ব্র্যান্ড নেভি `#142b52 → #1e3c72 → #2a5298` + হলুদ accent `#f5b301` (BunonPrep-এর সবুজ নয়)।
- বাগ ফিক্স: পুরোনো `.btn-google`-এ `'Hind Siliguri'` ফন্ট ছিল (বান্ডলে নেই) → বাংলা লেখা ☐☐☐ দেখাচ্ছিল;
  এখন `var(--font)`। ৩৯০/১৪৪০-এ overflow নেই, কনসোল এরর নেই।
- লাইভ: dpl_BbVgu7zcXuxJQNR4tDUodE12a9D5, boot.js → `app.js?v=17` / `app.css?v=17`।
