/* ─────────────────────────────────────────────────────────────
   SSPoint · Firebase (Auth + Firestore) — round 29
   Google sign-in is the ONLY way in. Only accounts whose
   `admin === true` document exists in `admins/{uid}` get a session.
   Everything (settings, users, every module slice) is stored in
   Firestore, so a second device sees exactly the same data.
   ───────────────────────────────────────────────────────────── */
import { initializeApp } from 'firebase/app'
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, onAuthStateChanged, signOut as fbSignOut, setPersistence, browserLocalPersistence,
} from 'firebase/auth'
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs, deleteDoc,
  query, where, onSnapshot,
} from 'firebase/firestore'
import { normalizeForms } from './forms'
import { normalizeExams } from './exams'

export const firebaseConfig = {
  apiKey: 'AIzaSyDh4NtVQ7gLIzljzkh0zDmb7lKmcsm-UKQ',
  authDomain: 'students-study-point.firebaseapp.com',
  projectId: 'students-study-point',
  storageBucket: 'students-study-point.firebasestorage.app',
  messagingSenderId: '471469834244',
  appId: '1:471469834244:web:2a179c2e97604903383551',
  measurementId: 'G-P9D1RBZZXL',
}

export const SCHOOL_ID = 'SSPoint-Main'
export const DB_DEBUG = (() => { try { return sessionStorage.getItem('sspoint_dbg') === '1' } catch { return false } })()
export const ADMIN_COLLECTION = 'admins'

/* Google accounts allowed to become admins (Firestore admins/__policy also lists them) */
export const ALLOWED_ADMIN_EMAILS = ['ru.cse29@gmail.com', 'radha@cmsc.edu.bd', 'principal@cmsc.edu.bd', 'royradha92@gmail.com', 'ru.cse29.1@gmail.com']
export const isAllowedEmail = (email) => ALLOWED_ADMIN_EMAILS.includes(String(email || '').toLowerCase())

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: 'select_account' })

/* keep the Firebase session across reloads */
setPersistence(auth, browserLocalPersistence).catch(() => {})

/* ── data paths: everything is namespaced per school ────────── */
const root = () => collection(db, 'schools', SCHOOL_ID, 'data')
const docPath = (key, id) => doc(db, 'schools', SCHOOL_ID, 'data', `${key}__${id}`)

/* ── auth ──────────────────────────────────────────────────── */
export const isAdmin = async (uid) => {
  if (!uid) return false
  try {
    const snap = await getDoc(doc(db, ADMIN_COLLECTION, uid))
    return snap.exists() && snap.data()?.admin === true
  } catch { return false }
}

/* returns {ok, user?, error?} */
export const signInWithGoogle = async () => {
  try {
    await signInWithPopup(auth, provider)
    return { ok: true }
  } catch (e) {
    const code = String(e?.code || '')
    /* popups are blocked in some in-app browsers — fall back to a redirect */
    if (/popup-blocked|popup-closed-by-user|cancelled-popup-request|operation-not-supported/.test(code)) {
      await signInWithRedirect(auth, provider)
      return { ok: true, redirect: true }
    }
    if (/unauthorized-domain/.test(code)) {
      return { ok: false, error: 'এই ডোমেইন Firebase-এ authorized নয় — Firebase Console → Authentication → Settings → Authorized domains এ যোগ করুন।' }
    }
    if (/operation-not-allowed/.test(code)) {
      return { ok: false, error: 'Google sign-in এখনো চালু করা হয়নি — Firebase Console → Authentication → Sign-in method → Google → Enable।' }
    }
    return { ok: false, error: String(e?.message || e) }
  }
}

export const finishRedirect = async () => {
  try { return await getRedirectResult(auth) } catch { return null }
}

export const watchAuth = (cb) => onAuthStateChanged(auth, cb)
export const signOutGoogle = async () => { try { await fbSignOut(auth) } catch { /* ignore */ } }

/* bootstrap: only an allow-listed Google account may create its own admins/{uid}
   doc. everyone else must already have one (granted by an existing admin). */
export const ensureBootstrap = async (fbUser) => {
  if (!fbUser) return false
  if (await isAdmin(fbUser.uid)) return true
  if (!isAllowedEmail(fbUser.email)) return false
  try {
    await setDoc(doc(db, ADMIN_COLLECTION, fbUser.uid), {
      admin: true,
      owner: true,
      email: fbUser.email || '',
      name: fbUser.displayName || '',
      addedAt: new Date().toISOString(),
    })
    return true
  } catch { return false }
}

/* ── login directory: admin-created student/teacher accounts ──
   one doc per account, doc id = lowercased Google email, `approved` is the on/off toggle. */
export const DIRECTORY_COLLECTION = 'directory'
const emailKey = (e) => String(e || '').trim().toLowerCase()

export const getDirectoryEntry = async (email) => {
  if (!email) return null
  try {
    const snap = await getDoc(doc(db, DIRECTORY_COLLECTION, emailKey(email)))
    return snap.exists() ? { email: emailKey(email), ...snap.data() } : null
  } catch { return null }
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

/* map a firebase user to the app user object:
   `admins/{uid}.admin === true` → admin; otherwise the `directory` entry decides the role. */
export const resolveUser = async (fbUser) => {
  if (!fbUser) return null
  let allowed = await isAdmin(fbUser.uid)
  if (!allowed) allowed = await ensureBootstrap(fbUser)
  if (allowed) {
    const meta = fbUser.providerData?.[0] || {}
    return {
      id: fbUser.uid,
      uid: fbUser.uid,
      name: fbUser.displayName || (fbUser.email || '').split('@')[0],
      email: fbUser.email || '',
      avatar: fbUser.photoURL || meta.photoURL || null,
      mobile: fbUser.phoneNumber || '',
      role: 'admin',
      admin: true,
      provider: 'google',
      status: 'Active',
    }
  }
  const entry = await getDirectoryEntry(fbUser.email)
  if (!entry) return { blocked: true, reason: 'no-account', email: fbUser.email || '', uid: fbUser.uid }
  if (entry.approved !== true) {
    return { blocked: true, reason: 'pending', role: String(entry.role || '').toLowerCase(), email: fbUser.email || '', uid: fbUser.uid }
  }
  const meta = fbUser.providerData?.[0] || {}
  const d = (entry.data && typeof entry.data === 'object') ? entry.data : {}
  return {
    id: fbUser.uid,
    uid: fbUser.uid,
    name: entry.name || fbUser.displayName || (fbUser.email || '').split('@')[0],
    email: fbUser.email || '',
    avatar: fbUser.photoURL || meta.photoURL || null,
    mobile: fbUser.phoneNumber || entry.phone || d.mobile || '',
    role: String(entry.role || 'student').toLowerCase(),
    provider: 'google',
    status: 'Active',
    studentId: entry.studentId || '',
    roll: entry.roll || d.roll || entry.studentId || '',
    cls: entry.studentClass || entry.cls || d.studentClass || d.cls || '',
    guardian: entry.guardian || d.guardian || '',
  }
}

/* ── generic store used by sync.js ────────────────────────────
   rows are {id, ...data}; one Firestore doc per row so writes are
   per-record (no whole-collection rewrites). */
export const fsList = async (key) => {
  const snap = await getDocs(query(root(), where('__k', '==', key)))
  const out = []
  snap.forEach((d) => {
    const v = d.data() || {}
    const { __k, __id, ...rest } = v
    out.push({ ...rest, id: __id ?? d.id })
  })
  return out
}

export const fsPut = async (key, rows) => {
  for (const r of rows) {
    const id = String(r.id ?? r.key ?? r.name ?? r.date ?? 'item')
    const { id: _drop, ...rest } = r
    await setDoc(docPath(key, id), { ...rest, __k: key, __id: id }, { merge: true })
  }
  return rows.length
}

export const fsDelete = async (key, id) => {
  await deleteDoc(docPath(key, String(id)))
}

export const fsClear = async (key) => {
  const snap = await getDocs(query(root(), where('__k', '==', key)))
  const jobs = []
  snap.forEach((d) => jobs.push(deleteDoc(d.ref)))
  await Promise.all(jobs)
}

/* single object / scalar (settings, routine, resultPublished …) */
export const fsGetSingleton = async (key) => {
  const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'singles', key))
  return snap.exists() ? snap.data()?.value : null
}
export const fsSetSingleton = async (key, value) => {
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'singles', key), { value }, { merge: true })
}

/* ── realtime: subscribe to one slice (array collection or singleton) ──
   callback receives the parsed rows (array) or value (object/scalar).
   Returns an unsubscribe function. Permission/network errors are swallowed
   so a non-admin or offline tab does not crash. */
const SINGLETON_KEYS = new Set([
  'syllabus', 'notifications', 'resultPublished', 'smsBalance', 'school',
  'routine', 'meals', 'notifConfig', 'preferences', 'settings', 'rolesMatrix',
])
export const subscribeSlice = (key, callback) => {
  try {
    if (SINGLETON_KEYS.has(key)) {
      return onSnapshot(
        doc(db, 'schools', SCHOOL_ID, 'singles', key),
        (snap) => {
          const v = snap.exists() ? snap.data()?.value : null
          callback(v)
        },
        () => { /* permission/network error — ignore */ },
      )
    }
    return onSnapshot(
      query(root(), where('__k', '==', key)),
      (snap) => {
        const out = []
        snap.forEach((d) => {
          const v = d.data() || {}
          const { __k, __id, ...rest } = v
          out.push({ ...rest, id: __id ?? d.id })
        })
        callback(out)
      },
      () => { /* ignore */ },
    )
  } catch {
    return () => {}
  }
}

/* ── public admission form ────────────────────────────────────
   A signed-out visitor may CREATE one admission row (doc id `admissions__*`).
   Reads / updates / deletes stay admin-only — see firestore.rules. */
export const submitApplication = async (payload) => {
  const id = 'APP-' + Date.now().toString(36).toUpperCase()
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'data', `admissions__${id}`), {
    ...payload,
    id,
    __k: 'admissions',
    __id: id,
    date: new Date().toISOString().slice(0, 10),
    docs: 'Incomplete',
    test: '—',
    status: 'Pending',
    source: 'public',
  })
  return id
}

/* ── admin-built public forms ─────────────────────────────────
   Every public form (admission / registration) lives in one tiny,
   world-readable schema doc: `schools/{id}/public/forms` = { list: [Form] }.
   Each Form's `id` is its unique public address — /f/<id>.
   An older doc (`public/registrationForm`) is still read as a fallback
   so nothing breaks before an admin saves the new list. */
export const getForms = async () => {
  try {
    const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'public', 'forms'))
    if (snap.exists()) return normalizeForms(snap.data())
    const legacy = await getDoc(doc(db, 'schools', SCHOOL_ID, 'public', 'registrationForm'))
    return normalizeForms(legacy.exists() ? legacy.data() : null)
  } catch { return normalizeForms(null) }
}

export const saveForms = async (list) => {
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'public', 'forms'), { list }, { merge: true })
  return true
}

/* ── online MCQ exams ─────────────────────────────────────────
   The exam definitions live in one world-readable doc
   `schools/{id}/public/exams` = { list: [Exam] } — the same
   pattern as public/forms. Each Exam's `id` is its public
   address (/x/<id>). A signed-out visitor may CREATE one
   attempt row (`data/examSubmissions__*`) — see firestore.rules. */
export const getOnlineExams = async () => {
  try {
    const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'public', 'exams'))
    return normalizeExams(snap.exists() ? snap.data() : null)
  } catch { return normalizeExams(null) }
}

export const saveOnlineExams = async (list) => {
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'public', 'exams'), { list }, { merge: true })
  return true
}

export const submitExamAttempt = async (payload) => {
  const id = 'ATT-' + Date.now().toString(36).toUpperCase()
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'data', `examSubmissions__${id}`), {
    ...payload,
    id,
    __k: 'examSubmissions',
    __id: id,
    submittedAt: new Date().toISOString(),
  })
  return id
}

/* public leaderboard read — all attempts of one exam. The rule in
   firestore.rules lets anyone READ a `__k == 'examSubmissions'` row,
   so a signed-out student can see the ranking right after submitting.
   The two equality filters below keep the query inside that rule. */
export const getExamAttempts = async (examId) => {
  if (!examId) return []
  try {
    const q = query(
      collection(db, 'schools', SCHOOL_ID, 'data'),
      where('__k', '==', 'examSubmissions'),
      where('examId', '==', examId),
    )
    const snap = await getDocs(q)
    return snap.docs.map((d) => d.data())
  } catch (e) {
    console.warn('[sspoint] getExamAttempts failed', e)
    return []
  }
}

/* one attempt per student per exam: the moment a student STARTS an exam we
   write a lock row (`examLocks__<examId>__<email>`). Once it exists, that
   account can never take (or re-enter) that exam again — even after a
   refresh, tab close or the browser back button. */
const examLockId = (examId, email) => `examLocks__${examId}__${String(email || '').trim().toLowerCase()}`

export const getExamLock = async (examId, email) => {
  const key = String(email || '').trim().toLowerCase()
  if (!examId || !key) return null
  try {
    const snap = await getDoc(doc(db, 'schools', SCHOOL_ID, 'data', examLockId(examId, key)))
    return snap.exists() ? snap.data() : null
  } catch (e) {
    console.warn('[sspoint] getExamLock failed', e)
    return null
  }
}

export const saveExamLock = async ({ examId, email, name, roll, cls, examTitle }) => {
  const key = String(email || '').trim().toLowerCase()
  if (!examId || !key) throw new Error('exam lock প্রয়োজন হয় examId ও email')
  await setDoc(doc(db, 'schools', SCHOOL_ID, 'data', examLockId(examId, key)), {
    examId,
    examTitle: examTitle || '',
    email: key,
    name: String(name || '').trim(),
    roll: String(roll || '').trim(),
    cls: String(cls || '').trim(),
    __k: 'examLocks',
    startedAt: new Date().toISOString(),
  })
  return key
}

/* public self-registration → `directory/{email}` with approved:false.
   Firebase rules allow this create-only; only an admin may approve. */
export const submitRegistration = async ({ role, name, email, data }) => {
  const key = emailKey(email)
  if (!key) throw new Error('email প্রয়োজন')
  await setDoc(doc(db, DIRECTORY_COLLECTION, key), {
    email: key,
    name: String(name || '').trim(),
    role: String(role || 'student').toLowerCase(),
    approved: false,
    source: 'self',
    registeredAt: new Date().toISOString(),
    data: data || {},
  })
  return key
}

/* push notification log (Shell) */
export const logPush = async (payload) => {
  try { await addDoc(collection(db, 'schools', SCHOOL_ID, 'push'), { ...payload, at: Date.now() }) } catch { /* ignore */ }
}
