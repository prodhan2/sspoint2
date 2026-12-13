# SSPoint ERP — Firebase migration plan & status

**Round 29 · 2026-12-07**

---

## 1. Ki ki hoye geche (done, code-e ache)

| # | Kaj | Status |
|---|-----|--------|
| 1 | Login page theke **username/password, "মনে রাখুন", ডেমো চিপস, Supabase Google — sob bade** | ✅ |
| 2 | Login e **shudhu Google button** | ✅ |
| 3 | **admin = true** na hole dhoka jabe na (`admins/{uid}.admin === true`) | ✅ |
| 4 | Firebase SDK + config add (`src/lib/firebase.js`) | ✅ |
| 5 | **Sob data Firestore-e** — Supabase theke 237 ta document migrate kora hoyeche | ✅ |
| 6 | App er sob read/write Firestore diye (`src/lib/sync.js` rewrite) | ✅ |
| 7 | Firebase Hosting config `sspoint1` (`firebase.json`, `.firebaserc`) | ✅ file ready |
| 8 | `firestore.rules` — admin-only read/write | ✅ file ready |
| 9 | Vercel-e deploy: **v30 live**, `/` landing, `/login` Google-only | ✅ |

### Firestore data map

```
schools/SSPoint-Main/singles/settings      -> school profile (name, eiin, session…)
schools/SSPoint-Main/singles/{routine, syllabus, meals, notifConfig, notifications,
                              preferences, school, resultPublished, smsBalance, rolesMatrix}
schools/SSPoint-Main/data/{key}__{id}      -> students(20), teachers(8), invoices(31),
                                              exams(6), notices(5), app_users(9),
                                              audit_log(30), sms_log(5) + 20+ module
                                              collection (subjects, payroll, results…)
admins/{uid}                               -> { admin: true }  ← ei dokumент thakleই login
admins/__policy                            -> allowedEmails list (info)
```

---

## 2. Tomar ekbar console-e korte hobe (10 min)

### 2.1 Google sign-in chalu koro
Firebase Console → **Authentication → Sign-in method → Google → Enable**
(Support email select koro, Save)

### 2.2 Domain authorize koro
**Authentication → Settings → Authorized domains** e ei duto add koro:
- `sspoint-edu.vercel.app`
- `sspoint1.web.app` (hosting deploy korle auto thake)

> `students-study-point.firebaseapp.com` default e thake.

### 2.3 Nijer Google account-ke admin banao
Ei 3 ta email code-e allow-list kora ache — **je kono ekta diye Google diye login korlei
`admins/{uid}` auto create hobe** (first-run bootstrap):

- `ru.cse29@gmail.com`
- `radha@cmsc.edu.bd`
- `principal@cmsc.edu.bd`

Onno kono account admin korte hole Firestore-e document banao:

```
Collection: admins
Document ID: <firebase uid>        (Authentication → Users theke copy koro)
Fields:      admin  (boolean) = true
```

### 2.4 Rules deploy (test-mode bondho korte)
Firestore-e boshe ache aaj test-mode e. Niche `firebase deploy` command diye rules boshao —
tahole **shudhu admin** data porতে/lekhতে parbe.

---

## 3. CLI commands (ja tumi cheyecho)

```bash
# ekbar
npm install -g firebase-tools
firebase login

# project folder: /home/user/amarschool-erp
cd /home/user/amarschool-erp
firebase init            # already kora ache (firebase.json + .firebaserc ready)

# build + deploy hosting (site: sspoint1)
npm run build            # dist/ folder
firebase deploy --only hosting:sspoint1

# rules + indexes
firebase deploy --only firestore:rules,firestore:indexes

# sob ek sathe
firebase deploy
```

`firebase.json` e `site: "sspoint1"` set kora ache, tai `hosting:sspoint1` target kaj korbe.

---

## 4. Firebase config (jemon pathiye96)

```js
import { initializeApp } from 'firebase/app'
import { getAnalytics } from 'firebase/analytics'

const firebaseConfig = {
  apiKey: 'AIzaSyDh4NtVQ7gLIzljzkh0zDmb7lKmcsm-UKQ',
  authDomain: 'students-study-point.firebaseapp.com',
  projectId: 'students-study-point',
  storageBucket: 'students-study-point.firebasestorage.app',
  messagingSenderId: '471469834244',
  appId: '1:471469834244:web:2a179c2e97604903383551',
  measurementId: 'G-P9D1RBZZXL',
}
```

Ei config e i file-e ache: **`src/lib/firebase.js`**
(analytics add kora hoy nai — headless/preview e error dey; dorkar hole add kora jabe)

---

## 5. Kothay kothay ki hoy

| File | Ki |
|------|----|
| `src/lib/firebase.js` | Firebase init, Google sign-in, `admins/{uid}` gate, Firestore helpers |
| `src/pages/Login.jsx` | Google-only login card |
| `src/context/AppContext.jsx` | `loginWithGoogle` ekhon ekoi login path |
| `src/lib/sync.js` | sob slice Firestore-e read/write (per-record doc, no whole-collection rewrite) |
| `src/components/Shell.jsx` | push message log Firestore-e |
| `src/lib/push.js` | browser push no-op (Supabase VAPID backend chilo) |
| `firebase.json` / `.firebaserc` | hosting site `sspoint1`, rules path |
| `firestore.rules` | admin-only school data |
| `tools/migrate-to-firestore.mjs` | ekbar-er migration script (Supabase dump → Firestore) |

---

## 6. Note / limitation

- **Google login popup ta headless browser-e test kora jay na** — ei karone flow ta code-level verify kora, live e tomar ek click lagbe.
- Supabase ekhono data-r backup hisebe ache (write bondho). Chaile Supabase project delete korte paro.
- Purano password login (radha / radha@2026) **ar kaj korbe na** — ekhon shudhu Google.
- `firebase deploy` ei sandbox theke `firebase login` er browser step cross korte pare na, tai hosting deploy tomar nijer terminal theke ekbar chalate hobe (upore section 3).
  Vercel e kintu ekhon e v30 live ache — `https://sspoint-edu.vercel.app`
