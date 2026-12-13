# Plan — Student / Teacher লগইন + Admin অনুমোদন (approval) সিস্টেম

**তারিখ:** 2026-12-13 · **অ্যাপ:** `amarschool-erp` · **Stack:** React + Vite + Firebase (Google Auth + Firestore)

---

## 1. Summary (কী বানাব)

বর্তমানে লগইন **শুধু Google**, আর ভিতরে ঢুকতে হয় `admins/{uid}.admin === true` থাকলে — অর্থাৎ সব ইউজারই অ্যাডমিন। এই প্ল্যানে যোগ হবে:

1. **লগইন ফর্মে তিনটি রোল ট্যাব** — `Student` · `Teacher` · `Admin`। (লগইন এখনো Google popup দিয়েই — ইউজারের সিদ্ধান্ত।)
2. **Admin approval সিস্টেম** — অ্যাডমিন Students/Teachers-এর জন্য Google-ইমেইল-ভিত্তিক লগইন অ্যাকাউন্ট তৈরি করবে (একটি নতুন `directory` collection-এ, ডক আইডি = ইমেইল)।
3. **প্রতি-ইউজার on/off toggle** — `directory/{email}.approved`। `off` (pending/blocked) থাকলে সেই ইউজার ঢুকতে পারবে না, "অ্যাডমিন অনুমোদনের অপেক্ষায়" মেসেজ পাবে।
4. **অ্যাডমিন সব ইউজার দেখতে পারবে** — Users পেজে লগইন অ্যাকাউন্টের তালিকা + রোল + অনুমোদন টগল।

লগইন ফ্লো (সিদ্ধান্ত চূড়ান্ত):
- ইউজার ট্যাব বেছে Google দিয়ে সাইন-ইন করে → অ্যাপ তার ইমেইল দিয়ে role resolve করে → ট্যাবের রোলের সাথে মিললে এবং `approved === true` হলে ভিতরে ঢোকে (নিজের রোলের সাইডবার নিয়ে), নাহলে ব্লক মেসেজ।

> **পরিধি:** শুধু লগইন + অনুমোদন + অ্যাডমিন ভিউ। ইউজারের ভিন্ন ভিন্ন ডেটা-দৃশ্যমানতা (per-role data) এই প্ল্যানের বাইরে — বর্তমান আর্কিটেকচারে বুটে সব slice লোড হয়, তাই member-রা সব school ডেটা **পড়তে** পারবে কিন্তু **লিখতে** পারবে না (লেখা শুধু অ্যাডমিন)।

---

## 2. Current State Analysis (যাচাই করে যা পেয়েছি)

| বিষয় | ফাইল | অবস্থা |
|---|---|---|
| Google-only login (একটি বাটন) | [Login.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Login.jsx) | 🔧 ট্যাব যোগ করব |
| `resolveUser` সবসময় `role:'admin'` | [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L106-L124) | 🔧 role-aware করব |
| `admins/{uid}` gate + allow-list bootstrap | [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js#L50-L103) | ✅ অপরিবর্তিত রাখব |
| Rules: `schools/**` শুধু `isAdmin()` | [firestore.rules](file:///d:/Projects/sspointedu/amarschool-erp/firestore.rules#L35-L41) | 🔧 approved member-দের read দেব |
| রোল + per-route guard আগেই আছে | [nav.js](file:///d:/Projects/sspointedu/amarschool-erp/src/nav.js#L118-L167) | ✅ verify only |
| Users পেজ (vestigial `users` slice, Activate/Deactivate) | [Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx#L534-L659) | 🔧 directory ম্যানেজার বানাব |
| বুটে সব slice Firestore থেকে লোড | [DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L74-L128) | ✅ অপরিবর্তিত |
| `.lg-chip` / `.lg-chip-role` CSS আগেই আছে (unused demo-পিকার) | [styles.css](file:///d:/Projects/sspointedu/amarschool-erp/src/styles.css#L131-L141) | ✅ ট্যাবের জন্য reuse |

**Why a new `directory` collection (existing `users` slice নয়):** `users` slice `schools/SSPoint-Main/data`-এ থাকে এবং শুধু অ্যাডমিন read করতে পারে; rules-এ list-query সীমাবদ্ধতার কারণে একজন student নিজের রেকর্ডও list করতে পারবে না। তাই লগইনের জন্য একটি আলাদা, **email-keyed top-level `directory`** collection সবচেয়ে পরিষ্কার ও নিরাপদ — একজন signed-in ইউজার rules-এ শুধু **নিজের** ডক (ইমেইল মিলে) পড়তে পারবে।

---

## 3. Decisions (ইউজারের উত্তরে চূড়ান্ত)

- **লগইন পদ্ধতি:** Google + Role ট্যাব (Student / Teacher / Admin)। Email/Password provider চালু করার দরকার নেই।
- **Toggle:** প্রতি-ইউজার অনুমোদন (`approved` boolean) — গ্লোবাল মাস্টার সুইচ নেই।
- **Onboarding:** অ্যাডমিন Users পেজ থেকে Student/Teacher অ্যাকাউন্ট বানাবে (নিজে রেজিস্ট্রেশন নেই)।
- **Data source:** নতুন top-level Firestore collection `directory`, ডক আইডি = lowercased email।
- **অ্যাডমিন অ্যাকাউন্ট:** আগের মতোই `admins/{uid}` + `ALLOWED_ADMIN_EMAILS` (directory-তে অ্যাডমিন রাখা হবে না)।

---

## 4. Proposed Changes (ফাইল ধরে ধরে)

### Group A — Firestore rules (ভিত্তি, security-first)

**A1. [firestore.rules](file:///d:/Projects/sspointedu/amarschool-erp/firestore.rules)** — `directory` যোগ + member read

- বিদ্যমান `isAdmin()` ও `isAllowlisted()` অপরিবর্তিত।
- নতুন helper:

```text
function isApprovedMember() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && exists(/databases/$(database)/documents/directory/$(request.auth.token.email.lower()))
    && get(/databases/$(database)/documents/directory/$(request.auth.token.email.lower())).data.approved == true;
}
```

- নতুন match block (schools-এর আগে):

```text
match /directory/{email} {
  // নিজের entry পড়তে পারবে (email মিললে), অ্যাডমিন সব
  allow read: if isAdmin()
              || (request.auth != null && request.auth.token.email.lower() == email);
  // শুধু অ্যাডমিন তৈরি/পরিবর্তন/মুছতে পারবে
  allow create, update, delete: if isAdmin();
}
```

- `schools/{school}/{document=**}` বদলাও:
  - `allow read: if isAdmin() || isApprovedMember();`
  - `allow write: if isAdmin();`
- catch-all deny অপরিবর্তিত।

> নোট: Google ইমেইল সর্বদা lowercase; `directory` ডক আইডি সবসময় lowercase করে লেখা হবে, তাই `email.lower()` তুলনা নির্ভরযোগ্য।

### Group B — [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js) — directory helpers + role-aware resolve

**B1. নতুন export (existing `getDoc/setDoc/getDocs/collection/deleteDoc` import আগেই আছে):**

```js
export const DIRECTORY_COLLECTION = 'directory'
const emailKey = (e) => String(e || '').trim().toLowerCase()

export const getDirectoryEntry = async (email) => {
  if (!email) return null
  const snap = await getDoc(doc(db, DIRECTORY_COLLECTION, emailKey(email)))
  return snap.exists() ? { email: emailKey(email), ...snap.data() } : null
}

export const listDirectory = async () => {
  const snap = await getDocs(collection(db, DIRECTORY_COLLECTION))
  const out = []
  snap.forEach((d) => out.push({ email: d.id, ...d.data() }))
  return out
}

export const saveDirectoryEntry = async (entry) => {
  const email = emailKey(entry?.email)
  if (!email) throw new Error('email প্রয়োজন')
  const { email: _drop, ...rest } = entry
  await setDoc(doc(db, DIRECTORY_COLLECTION, email),
    { ...rest, email, addedAt: entry.addedAt || new Date().toISOString() }, { merge: true })
  return email
}

export const deleteDirectoryEntry = async (email) => {
  await deleteDoc(doc(db, DIRECTORY_COLLECTION, emailKey(email)))
}
```

**B2. `resolveUser(fbUser)` rewrite** (admin-চেক আগেই থাকবে; এরপর directory lookup):

```js
export const resolveUser = async (fbUser) => {
  if (!fbUser) return null
  // 1) admin / allow-list bootstrap (আগের মতোই)
  let admin = await isAdmin(fbUser.uid)
  if (!admin) admin = await ensureBootstrap(fbUser)
  if (admin) { /* আগের রিটার্ন: role:'admin' */ }
  // 2) directory member
  const entry = await getDirectoryEntry(fbUser.email)
  if (!entry) return { blocked: true, reason: 'no-account', email: fbUser.email || '', uid: fbUser.uid }
  if (entry.approved !== true) return { blocked: true, reason: 'pending', role: entry.role || '', email: fbUser.email || '', uid: fbUser.uid }
  return {
    id: fbUser.uid, uid: fbUser.uid,
    name: entry.name || fbUser.displayName || (fbUser.email || '').split('@')[0],
    email: fbUser.email || '', avatar: fbUser.photoURL || null, mobile: fbUser.phoneNumber || '',
    role: String(entry.role || 'student').toLowerCase(), status: 'Active', provider: 'google',
  }
}
```

- `ensureBootstrap`, `isAdmin`, `signInWithGoogle`, `finishRedirect` অপরিবর্তিত।

### Group C — [Login.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Login.jsx) — তিনটি রোল ট্যাব

- নতুন state: `const [role, setRole] = useState('student')` (ডিফল্ট **Student**; সেকশন 8-এ যাচাই করব)।
- হেডিং-এর নিচে ট্যাব-রো (existing `.lg-chip` / `.lg-chip-role` CSS reuse):

```jsx
<div className="lg-chips" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 14 }}>
  {[['student','Student'],['teacher','Teacher'],['admin','Admin / Principal']].map(([v,label]) => (
    <button key={v} type="button" className="lg-chip"
      aria-pressed={role === v} onClick={() => { setRole(v); setBlocked(null); setErr('') }}
      style={{ borderColor: role === v ? '#1e3c72' : undefined, borderWidth: role === v ? 2 : 1 }}>
      <span className="lg-chip-role">{label}</span>
    </button>
  ))}
</div>
```

- সাব-টেক্সট: `role === 'admin' ? 'Google অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন' : 'Google অ্যাকাউন্ট দিয়ে সাইন ইন (অ্যাডমিন অনুমোদিত)'`।
- **popup ও redirect দুই পথেই** `resolveUser` এর পর ভ্যালিডেশন (একটি shared helper `finish(profile)` বানাব):
  1. `profile?.blocked && reason === 'no-account'` → ব্লক: "**{email}** সিস্টেমে নেই — অ্যাডমিনকে অ্যাকাউন্ট বানাতে বলুন।"
  2. `profile?.blocked && reason === 'pending'` → ব্লক: "**{email}** অ্যাডমিন অনুমোদনের অপেক্ষায়।"
  3. `profile.role !== role` → ব্লক: "আপনি **{roleLabel[role]}** ট্যাবে আছেন, কিন্তু এই অ্যাকাউন্ট **{roleLabel[profile.role]}**। সঠিক ট্যাব বেছে নিন।"
  4. সব ঠিক → `loginWithGoogle(profile)` → `toast(...)` → `/dashboard`।
- `roleLabel` import করব `../nav` থেকে (আগেই আছে)।
- ব্লকড মেসেজে (blocked state) উপরে থাকা পুরোনো "admins/{uid}" টেক্সট বদলে directory-ভিত্তিক টেক্সট দেব।

### Group D — [Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx#L534-L659) — Users পেজ = লগইন অ্যাকাউন্ট ম্যানেজার

`Users()` কম্পোনেন্ট রিরাইট (রোল-ম্যাট্রিক্স কার্ড অপরিবর্তিত রাখব):

- `useData()` থেকে `addUser/setUserStatus/updateUserName` বাদ (directory ব্যবহার করব), `useApp()` থেকে `toast` থাকবে।
- `useEffect`-এ `listDirectory()` ডেকে `rows` state-এ রাখব (loader + error)।
- মূল টেবিল (vestigial `db.users` টেবিলের জায়গায়):

| User (name / email) | Role | Login Access (toggle) | Status | Actions |

- **Login Access toggle:** একটি switch/checkbox → `saveDirectoryEntry({ ...u, email: u.email, approved: !u.approved })` → রিলোড → toast `"{name} → অনুমোদিত/ব্লকড"`।
- **"নতুন ইউজার" modal** (currently বিদ্যমান মডালের জায়গায়): fields = Full name, **Email (Google account)**, Role select `['Teacher','Student','Parent']`, আর `approved` ডিফল্ট `true`। Save → `saveDirectoryEntry()` → `listDirectory()` রিলোড।
- **Delete** বাটন প্রতি row-তে → `deleteDirectoryEntry(email)` → রিলোড।
- hint টেক্সট: "লগইন Google দিয়ে; অনুমোদিত (on) হলেই ঢুকতে পারবে।"
- `addUser`/`setUserStatus`/`updateUserName` DataContext থেকে **মুছব না** — `db.users` slice ও `me` memo ([DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L719-L723)) এখনো এটা ব্যবহার করে; সরানো অ-প্রয়োজনীয় refactor হবে।

### Group E — nav / guards (verify only, কোনো কোড বদল নেই)

- `navFor(role)` ([nav.js](file:///d:/Projects/sspointedu/amarschool-erp/src/nav.js#L125-L137)) ট্যাব-রোল অনুযায়ী সাইডবার ফিল্টার করবে।
- `RoleGuard` + `canAccess` ([App.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/App.jsx#L34-L52)) URL ভিত্তিক অ্যাক্সেস আটকাবে।
- App.jsx routing অপরিবর্তিত (login এর পর Shell-এ যায়)।

---

## 5. Assumptions & Decisions

- **রোল ম্যাচিং:** লগইনে বেছে নেওয়া ট্যাব == অ্যাকাউন্টের resolved role; নাহলে ব্লক (স্পষ্ট "student login form vs teacher login" সেমান্টিক্স)।
- **ডিফল্ট ট্যাব:** `student` (school অ্যাপ, বেশিরভাগ ইউজার ছাত্র/শিক্ষক)। চাইলে সহজে বদলানো যায়।
- **অ্যাডমিনেরাও** চাইলে Google অ্যাকাউন্ট দিয়েই ঢুকবে (Admin ট্যাব); directory-তে অ্যাডমিন লাগবে না।
- **Member write:** teachers/students স্কুল ডেটা **লিখতে পারবে না** এই প্ল্যানে (লেখা শুধু অ্যাডমিন)। ভবিষ্যতে teacher-দের নির্দিষ্ট write চাইলে আলাদা কাজ।
- **ইমেইল matching:** হুবহু Google অ্যাকাউন্ট ইমেইল লাগবে (case-insensitive)।
- `firebase.json` / `.firebaserc` অপরিবর্তিত; deploy target আগের মতোই Firebase Hosting `sspoint1`।

---

## 6. Verification (কীভাবে প্রমাণ করব)

1. **Build:** `npm run build` সফল (`amarschool-erp`)।
2. **Rules deploy (ইউজার চালাবে):** `firebase deploy --only firestore:rules` সফল।
3. **Admin login:** allow-list Google অ্যাকাউন্ট → Admin ট্যাব → ড্যাশবোর্ড (আগের মতোই)।
4. **Directory create:** অ্যাডমিন Users পেজে একটি টেস্ট ইমেইল দিয়ে Student entry তৈরি।
5. **Student login (on):** সেই Google অ্যাকাউন্ট দিয়ে Student ট্যাব → student রোলে ঢোকে; সাইডবারে শুধু অনুমোদিত পেজ।
6. **Toggle off:** অ্যাডমিন টগল off করলে ওই student পুনরায় লগইনে "অনুমোদনের অপেক্ষায়" ব্লক মেসেজ।
7. **অজানা ইমেইল:** directory-তে নেই এমন ইমেইল → "সিস্টেমে নেই" মেসেজ, ঢুকতে পারে না।
8. **Role mismatch:** Student অ্যাকাউন্ট Teacher ট্যাবে → mismatch ব্লক মেসেজ।
9. **rules security:** non-admin থেকে `schools/**`-এ write গেলে Firestore permission-denied (console-এ warn)।
10. **Firestore Console:** `directory/{email}` ডকে `approved` boolean সঠিকভাবে বদলায়।

---

## 7. Execution order (ছোট টু-লিস্ট)

1. Group A — `firestore.rules` (directory + member read)  → security first
2. Group B — `firebase.js` (directory helpers + `resolveUser`)
3. Group C — `Login.jsx` (রোল ট্যাব + ভ্যালিডেশন)
4. Group D — `Operations.jsx` Users পেজ (directory ম্যানেজার + toggle)
5. `npm install` (দরকার হলে) → `npm run build` → build verify
6. `firebase deploy --only firestore:rules` (ইউজারের login-এর পর) + hosting deploy (ইউজার)
7. Console-এ directory entry + live login verification (সেকশন ৬)
