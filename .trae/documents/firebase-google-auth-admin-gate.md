# Plan — Firebase-only: Google login + `admin=true` gate + সব ডেটা Firestore + hosting `sspoint1`

**তারিখ:** 2026-12-13 · **অ্যাপ:** `amarschool-erp` (package `sspoint-erp`) · **Firebase project:** `students-study-point` · **Hosting site:** `sspoint1`

---

## 1. Summary (কী করব)

লক্ষ্য একটাই — অ্যাপটা **সম্পূর্ণ Firebase-only** করা এবং **`https://sspoint1.web.app`**-এ লাইভ করা:

1. **লগইন শুধু Google** দিয়ে, আর ডোকুমেন্ট `admins/{uid}`-এ `admin: true` থাকলে তবেই ভিতরে ঢুকবে — নাহলে আটকে যাবে।
2. **সব ডেটা Firestore-এ** থাকবে (লোকাল `localStorage` শুধু ক্যাশ)।
3. **Supabase-এর সব অবশিষ্টাংশ সরানো** — `supabase.js`, `AuthCallback.jsx`, Operations.jsx-এর Supabase RPC, `vite.config.js`-এর Supabase Storage base, `@supabase/supabase-js` dependency, `.env.example`।
4. **`firebase deploy --only hosting:sspoint1`** দিয়ে ডিপ্লয় (Firebase Hosting ~ `sspoint1.web.app`)।

> কোডের একটা বড় অংশ (round 29) আগেই হয়ে আছে। এই প্ল্যানের মূল কাজ: **ভাঙা/অসম্পূর্ণ অংশ ঠিক করা, Supabase পুরোপুরি কাটা, security hole বন্ধ করা, আর hosting deploy চালু করা।**

---

## 2. Current State Analysis (যা যাচাই করে পেয়েছি)

### 2.1 যা ইতিমধ্যে ঠিক আছে
| বিষয় | ফাইল | অবস্থা |
|---|---|---|
| Google-only login card + blocked message | [Login.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Login.jsx) | ✅ |
| `admins/{uid}.admin === true` gate (client) | [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L50-L133) | ✅ |
| Firestore data layer (per-record doc) | [sync.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/sync.js) | ✅ |
| Hosting config `site: sspoint1`, `public: dist` | [firebase.json](file:///d:/Projects/sspointedu/amarschool-erp/firebase.json) | ✅ |
| Project + site target | [.firebaserc](file:///d:/Projects/sspointedu/amarschool-erp/.firebaserc) | ✅ |
| `firebase` dependency | [package.json](file:///d:/Projects/sspointedu/amarschool-erp/package.json#L16) | ✅ |

### 2.2 যেগুলো **ভাঙা বা অসম্পূর্ণ** (এই প্ল্যানে ঠিক করব)
| # | সমস্যা | ফাইল | প্রভাব |
|---|---|---|---|
| 1 | **`base` Supabase Storage-এ point করা** → build করলে asset URL `iaxgggfdxtlwirafuyqc.supabase.co/storage/...` হয়, Firebase Hosting-এ asset 404 | [vite.config.js](file:///d:/Projects/sspointedu/amarschool-erp/vite.config.js#L6-L10) | 🔴 Hosting deploy ভাঙবে |
| 2 | **`admins/{uid}` create-এ security hole** — যে কেউ নিজের ডক `admin:true` বানিয়ে অ্যাডমিন হতে পারে (rules-এ `|| request.resource.data.admin == true`) | [firestore.rules](file:///d:/Projects/sspointedu/amarschool-erp/firestore.rules#L16-L22) | 🔴 যেকেউ ঢুকে পড়বে |
| 3 | **`ensureBootstrap` open bootstrap** — কোনো অ্যাডমিন না থাকলে প্রথম Google অ্যাকাউন্ট নিজেই অ্যাডমিন হয়ে যায় | [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L87-L112) | 🔴 অনিরাপদ |
| 4 | **PushComposer ভাঙা** — `logPush(...).select('id').single()` কোড; `error`/`callPush` undefined (Supabase era leftover) | [Shell.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/Shell.jsx#L287-L304) | 🔴 Push send TypeError দেয় |
| 5 | **Backup ভাঙা** — `dumpStore()` stub `{ok:true}` ফেরত দেয়, আসল ডেটা না | [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L187), [DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L642-L660) | 🟠 Backup খালি |
| 6 | **Supabase code রয়ে গেছে** — `supabase.js`, `AuthCallback.jsx`, Operations.jsx-এর user/profile RPC, `@supabase/supabase-js` | multiple | 🟠 "everything Firebase" ভঙ্গ |
| 7 | Users/Profile পেজ এখনো Supabase RPC+password ধরে (Google-only-তে password নেই) | [Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx#L535-L889) | 🟠 ভাঙা UI |

### 2.3 Firestore data map (আগেই migrated, ২৩৭ ডকুমেন্ট)
```
schools/SSPoint-Main/singles/{settings,routine,syllabus,meals,notifConfig,notifications,
                              preferences,school,resultPublished,smsBalance,rolesMatrix}
schools/SSPoint-Main/data/{key}__{id}   -> students, teachers, invoices, exams, notices, users,
                                            audit, sms + 20+ module collection
admins/{uid}                            -> { admin: true }   ← এই ডকুমেন্ট থাকলেই login
```

---

## 3. Decisions (তোমার উত্তরে চূড়ান্ত)

- **Cleanup scope:** Full Firebase-only — Supabase পুরোপুরি সরানো হবে।
- **Admin grant:** `firestore.rules`-এ **allow-list email**; শুধু অনুমোদিত Google অ্যাকাউন্ট নিজের `admins/{uid}` বানাতে পারবে। কোনো open bootstrap নেই।
- **Deploy target:** শুধু **Firebase Hosting site `sspoint1`** (`sspoint1.web.app`)।

---

## 4. Proposed Changes (ফাইল ধরে ধরে)

### Group A — Auth + admin gate (সবচেয়ে গুরুত্বপূর্ণ)

**A1. [firestore.rules](file:///d:/Projects/sspointedu/amarschool-erp/firestore.rules) — সম্পূর্ণ rewrite**
- `isAdmin()` রাখব (আগের মতোই)।
- নতুন `isAllowlisted()` — `request.auth.token.email` allow-list-এ থাকলে এবং `email_verified == true` হলে true।
- `admins/{uid}`:
  - `read`: signed-in যেকোনো user।
  - `create`: `(request.auth.uid == uid && isAllowlisted()) || isAdmin()`।
  - `update, delete`: শুধু `isAdmin()`।
- `schools/{school}/{document=**}`: read/write শুধু `isAdmin()`।
- catch-all `deny`।
- ডেড `noAdminsYet()` / `admins/__any__` লজিক মুছে ফেলব।

```text
function isAllowlisted() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && request.auth.token.email in [
         'ru.cse29@gmail.com', 'radha@cmsc.edu.bd', 'principal@cmsc.edu.bd'
       ];
}
```

**A2. [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js) — bootstrap কঠোর করা**
- `ensureBootstrap()` সরল করব: `isAdmin(uid)` true → ok; নাহলে `isAllowedEmail(email)` true হলে `admins/{uid}` বানাবে; নাহলে `false` (blocked)।
- `anyAdmin()` helper ও "প্রথম অ্যাকাউন্টই মালিক" লজিক **মুছব** (rules-এর সাথে সাংঘর্ষিক, অনিরাপদ)।
- `ALLOWED_ADMIN_EMAILS` অক্ষত রাখব — **rules-এর list-এর সাথে হুবহু মিল থাকতে হবে**।
- ডেড compat shims মুছব: `supabase`, `getToken`, `setToken`, `dumpStore`, `qLimitDoc` (নিচে DataContext-এ `dumpStore` সরাচ্ছি)।
- [Login.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Login.jsx)-এ functional বদল লাগবে না (আগেই Google-only + blocked UI)।

### Group B — Supabase পুরোপুরি সরানো / full Firebase-only

**B1. ফাইল delete**
- `amarschool-erp/src/lib/supabase.js`
- `amarschool-erp/src/pages/AuthCallback.jsx`
- `amarschool-erp/.env.example` (পুরোটাই Supabase key)

**B2. [App.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/App.jsx)**
- `import AuthCallback from './pages/AuthCallback'` মুছব।
- `/auth/callback` `<Route>` মুছব এবং `publicHome` থেকে `'/auth/callback'` বাদ দেব।
- (Firebase redirect flow নিজেই origin-এ ফেরে; `Login.jsx`-এর `finishRedirect()` হ্যান্ডেল করে — আলাদা callback route লাগে না।)

**B3. [Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx)**
- `import { ... } from '../lib/supabase'` মুছব।
- **`Users()`**:
  - `toggleStatus` → শুধু `setUserStatus(u.id, next)` (Firestore write থাকবে `DataContext.patch`-এ)।
  - `createUser` → লোকাল id জেনারেট করে `addUser({ ...form, id, role })`; `adminCreateUser` বাদ। helper টেক্সট থেকে bcrypt/password বাদ।
  - `setUsername` → শুধু `updateUserName(u.id, id)`।
  - `resetPassword()` ফাংশন + "Reset PW" বাটন **মুছব** (Google-only-তে পাসওয়ার্ড নেই)।
  - New-User Modal থেকে **Password field** + bcrypt নোট মুছব; নোট: "Google অ্যাকাউন্ট দিয়েই লগইন"।
- **`Profile()`**:
  - `saveProfile` → `refreshUser({ ...user, ...form })` + `patch('users', ...)` (Firestore); `updateProfile` RPC বাদ।
  - `savePassword()` + "পাসওয়ার্ড পরিবর্তন" Card **মুছব**; তার জায়গায় ছোট "Google অ্যাকাউন্ট" তথ্য Card।
  - "পাসওয়ার্ড Supabase-এ bcrypt…" hint মুছব।

**B4. [Shell.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/Shell.jsx) — PushComposer ঠিক করা**
- `await logPush({...}).select('id').single()` → `await logPush({...})`।
- `if (error) throw error` ও `callPush({...})` লাইন মুছব; Supabase edge-function কমেন্ট বদলে "Firestore-এ সেভ + in-app দেখাও"।
- `logPush` আগেই Firestore-এ লিখছে ([firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L179-L181)) — টোস্টের মেসেজও সেভ-অনুযায়ী ঠিক করব।

**B5. [DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx) — backup ঠিক করা**
- `import { dumpStore } from '../lib/firebase'` মুছব।
- `runBackup()` → `dumpStore()` বাদ দিয়ে সরাসরি লাইভ store (`db`) দিয়ে snapshot বানাব (সব slice JSON)। count/size ঠিক হবে।
- এই ফাইলে Supabase/Postgres লেখা পুরোনো কমেন্ট যেখানে স্পর্শ করছি সেখানে "Firestore" করব (শুধু টাচ করা লাইন)।

**B6. [package.json](file:///d:/Projects/sspointedu/amarschool-erp/package.json)**
- `"@supabase/supabase-js": "^2.109.0"` dependency মুছব → `npm install` চালাব।

**B7. [push.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/push.js)**
- ইতিমধ্যেই Supabase-মুক্ত no-op compat — কোনো বদল লাগবে না (verify only)।

### Group C — Build + Hosting config

**C1. [vite.config.js](file:///d:/Projects/sspointedu/amarschool-erp/vite.config.js)**
- `const ASSET_BASE = 'https://iaxgggfdxtlwirafuyqc.supabase.co/...'` ও কমেন্ট মুছব।
- `base: '/'` করব (Firebase Hosting origin থেকে asset লোড হবে)।
- বাকি build config অপরিবর্তিত।

**C2. [firebase.json](file:///d:/Projects/sspointedu/amarschool-erp/firebase.json) / [.firebaserc](file:///d:/Projects/sspointedu/amarschool-erp/.firebaserc)**
- আগেই ঠিক আছে (`site: sspoint1`, `public: dist`, `rewrites → /index.html`, firestore rules/indexes; default project `students-study-point`, target `sspoint1`)। **কোনো বদল নেই** — শুধু যাচাই।

**C3. [index.html](file:///d:/Projects/sspointedu/amarschool-erp/index.html)**
- `/icon-512.png`, `/manifest.webmanifest` — `base:'/'`-এ ঠিকভাবে রিজলভ হবে। বদল নেই।

### Group D — CLI + Firebase Console (tumি/আমি করব)

**D1. CLI — আমি চালাব**
```bash
npm install -g firebase-tools
cd amarschool-erp
npm install                 # @supabase বাদ যাওয়া dep reflect
npm run build               # dist/ তৈরি
firebase use students-study-point
```
**D2. CLI — তোমার নিজের terminal-এ (interactive, sandbox থেকে সম্ভব না)**
```bash
firebase login              # browser-এ Google দিয়ে লগইন
cd amarschool-erp
firebase deploy --only hosting:sspoint1
firebase deploy --only firestore:rules,firestore:indexes
# অথবা একসাথে: firebase deploy
```
> `firebase init` **চালানোর দরকার নেই** — `firebase.json` + `.firebaserc` আগেই তৈরি। ভুলে চালালে "Use an existing project" বেছে **overwrite করো না**।

**D3. Firebase Console (একবার, ~১০ মিনিট)**
1. **Authentication → Sign-in method → Google → Enable** (support email দিয়ে Save)।
2. **Authentication → Settings → Authorized domains**-এ যোগ করো:
   - `sspoint1.web.app`
   - `sspoint-edu.vercel.app`
   - `localhost`
   - (`students-study-point.firebaseapp.com` default-এ থাকে)
3. **Hosting → Add site** — `sspoint1` site-টা আছে কিনা নিশ্চিত করো (তোমার দেওয়া `"site": "sspoint1"` এই সাইটেই যাবে)।
4. **প্রথম অ্যাডমিন:** allow-list-এর একটাই Google অ্যাকাউন্ট (`ru.cse29@gmail.com` / `radha@cmsc.edu.bd` / `principal@cmsc.edu.bd`) দিয়ে `sspoint1.web.app/login`-এ Google লগইন করো → `admins/{uid}` auto তৈরি হবে → ড্যাশবোর্ড।
   অন্য কাউকে অ্যাডমিন করতে চাইলে: Authentication → Users থেকে UID কপি → Firestore → `admins/<uid>` ডকুমেন্ট, ফিল্ড `admin` (boolean) = `true`।

---

## 5. Assumptions & Decisions

- Google login-এর কারণে অ্যাপে সব ইন-অ্যাপ ইউজার **admin** (resolveUser `role:'admin'` সেট করে)। তাই Users পেজের role matrix এখন informational; login আর role দিয়ে গেট হয় না — গেট হয় `admins/{uid}.admin` দিয়ে। (UI রিডিজাইন করছি না, শুধু Firestore-backed করে ভাঙা কল বাদ দিচ্ছি।)
- Google-only হওয়ায় password/bcrypt concept নেই → Users/Profile-এর password UI সরানো হচ্ছে।
- `firestore.rules`-এর allow-list ইমেইল আর `firebase.js`-এর `ALLOWED_ADMIN_EMAILS` **হুবহু এক** রাখতে হবে।
- `firebase login` ও Console-এর ধাপ শুধু তোমার পক্ষে সম্ভব (sandbox-এ browser নেই) — বাকি সব কোড/build আমি করব।
- Vercel config (`vercel.json`) সরানো হচ্ছে না, কিন্তু primary/target শুধু Firebase `sspoint1`।

---

## 6. Verification (কীভাবে প্রমাণ করব কাজ করছে)

1. **Build:** `npm run build` সফল; `dist/index.html`-এ asset path `/assets/...` (Supabase URL নয়) — grep করে দেখব।
2. **গোপন URL নেই:** গোটা `src/`-এ `supabase` / `VITE_SUPABASE` / `dumpStore`-এর কোনো reference নেই (grep)।
3. **Rules:** `firestore.rules` allow-list version; `firebase deploy --only firestore:rules` সফল (তোমার login-এর পর)।
4. **Live login (তোমার ব্রাউজারে):**
   - `https://sspoint1.web.app/login` → শুধু Google বাটন।
   - allow-list Google অ্যাকাউন্ট → ড্যাশবোর্ডে ঢোকে (popup বা redirect)।
   - অন্য Google অ্যাকাউন্ট → "অ্যাডমিন হিসেবে অনুমোদিত নয়" ব্লক মেসেজ, ঢুকতে পারে না।
5. **Data persistence:** ড্যাশবোর্ডে কিছু এডিট (যেমন notice যোগ) → reload → ডেটা থাকে; অন্য ব্রাউজার/ডিভাইসে সাইন-ইন করলেও একই ডেটা (Firestore)।
6. **Firestore Console:** `schools/SSPoint-Main/data`-এ লেখা বাড়ছে; `admins/{uid}` = `{admin:true}`।
7. **Push:** Shell-এর push composer দিয়ে সেন্ড → কোনো TypeError নেই; `schools/SSPoint-Main/push`-এ ডক যোগ হয়।

---

## 7. Execution order (ছোট টু-লিস্ট)

1. Group A (rules + firebase.js bootstrap) — security first
2. Group B1–B4 (Supabase delete + App/Operations/Shell ঠিক)
3. Group B5–B6 (DataContext backup + package.json)
4. Group C (vite base)
5. `npm install` → `npm run build` → build verification
6. `firebase deploy --only hosting:sspoint1` (তোমার login-এর পর) + rules deploy
7. Console ধাপ + live login verification
