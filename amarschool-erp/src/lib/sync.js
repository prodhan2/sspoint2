/* ─────────────────────────────────────────────────────────────
   SSPoint · local-doc  ⇄  Firebase/Firestore sync
   Every array in the store (`db.students`, `db.feesHead`, …) is
   mapped to one Firestore doc per record under schools/SSPoint-Main/data.
   Writes are debounced, batched, and idempotent (upsert by id).
   ───────────────────────────────────────────────────────────── */
import {
  fsList, fsPut, fsDelete, fsClear, fsGetSingleton, fsSetSingleton, subscribeSlice, SCHOOL_ID, DB_DEBUG,
} from './firebase'

/* store key -> collection marker (all slices live in Firestore now) */
export const TABLE_MAP = {
  students: 'students', teachers: 'teachers', invoices: 'invoices', exams: 'exams',
  notices: 'notices', users: 'users', audit: 'audit', sms: 'sms',
}

/* plain values (true/false/number/string) kept as a single document */
export const SCALAR_KEYS = new Set(['resultPublished', 'smsBalance'])

/* every slice that mirrors to Firestore — must match DataContext.CLOUD_KEYS */
export const ALL_KEYS = [
  'students', 'teachers', 'invoices', 'exams', 'notices', 'users', 'audit', 'sms',
  'subjects', 'feeHeads', 'payroll', 'expenses', 'leaves', 'assignments', 'admissions',
  'certificates', 'scholarships', 'library', 'inventory', 'events', 'feedback',
  'onlineClasses', 'alumni', 'transport', 'hostel', 'gate', 'backups', 'branches',
  'results', 'attendance', 'classes', 'meals', 'routine', 'examSubmissions',
  'syllabus', 'notifications', 'resultPublished', 'smsBalance', 'school', 'notifConfig',
  'preferences', 'rolesMatrix',
]

/* ── document id rules ─────────────────────────────────────── */
/* objects / scalars (settings, school, resultPublished, smsBalance, …) get a stable doc id */
const DOC_ID = { settings: 'config', school: 'profile', syllabus: 'plan', notifications: 'prefs', routine: 'routine', meals: 'meals', notifConfig: 'notif' }

const docRows = (key, docs) => {
  if (Array.isArray(docs)) {
    const seen = new Map()
    for (const d of docs) {
      if (!d) continue
      const id = d.id ?? d.key ?? d.date ?? d.name
      if (id === undefined || id === null) continue
      seen.set(String(id), { id: String(id), ...d })
    }
    return [...seen.values()]
  }
  return []
}

/* ── write side ─────────────────────────────────────────────── */
const uniq = (rows) => {
  const seen = new Map()
  for (const r of rows) seen.set(r.id, r)
  return [...seen.values()]
}

export const pushCollection = async (key, docs) => {
  if (docs === undefined || docs === null) return 0
  if (Array.isArray(docs)) {
    const rows = docRows(key, docs)
    if (!rows.length) { await fsClear(key); return 0 }
    if (DB_DEBUG) console.log('[sspoint db] ->', key, rows.length, 'rows')
    await fsPut(key, rows)
    /* mirror the local slice exactly: drop rows deleted locally */
    const keep = new Set(rows.map((r) => String(r.id)))
    const cloud = await fsList(key)
    for (const r of cloud) if (!keep.has(String(r.id))) await fsDelete(key, r.id)
    return rows.length
  }
  if (typeof docs === 'object' || SCALAR_KEYS.has(key) || DOC_ID[key]) {
    await fsSetSingleton(key, docs)
    return 1
  }
  await fsSetSingleton(key, docs)
  return 1
}

/* ── immediate, durable write path ────────────────────────────
   Every user action calls syncNow() with the exact slice/record it touched, so the
   row reaches Firestore right away instead of waiting for a debounce. Failures are
   queued in an outbox and retried, so nothing is silently lost. */

const OUTBOX = 'sspoint_outbox_v1'
let flushing = false

const queue = () => {
  try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]') } catch { return [] }
}
const saveQueue = (q) => {
  try { q.length ? localStorage.setItem(OUTBOX, JSON.stringify(q.slice(-200))) : localStorage.removeItem(OUTBOX) }
  catch { /* quota / private mode */ }
}

export const outboxSize = () => queue().length

export const syncNow = async (key, docs) => {
  try {
    const n = await pushCollection(key, docs)
    if (DB_DEBUG) console.log('[sspoint db] syncNow', key, n)
    return n
  } catch (e) {
    const q = queue()
    const i = q.findIndex((x) => x.key === key)
    const entry = { key, docs, at: Date.now() }
    if (i >= 0) q[i] = entry
    else q.push(entry)
    saveQueue(q)
    console.warn('[sspoint sync] queued', key, e?.message || e)
    throw e
  }
}

export const flushOutbox = async () => {
  if (flushing) return 0
  flushing = true
  let ok = 0
  try {
    const q = queue()
    if (!q.length) return 0
    const keep = []
    for (const item of q) {
      try { await pushCollection(item.key, item.docs); ok++ }
      catch { keep.push(item) }
    }
    saveQueue(keep)
  } finally { flushing = false }
  return ok
}

export const deleteDoc = async (key, id) => {
  await fsDelete(key, String(id))
}

/* ── read side ──────────────────────────────────────────────── */
export const fetchCollection = async (key) => {
  const single = SCALAR_KEYS.has(key) || DOC_ID[key]
  if (single) return fsGetSingleton(key)
  const rows = await fsList(key)
  return rows
}

/* delete a whole slice from the cloud (used by reset / restore) */
export const clearDocs = async (key) => {
  await fsClear(key)
}

/* realtime: one onSnapshot listener per slice. When a doc changes in Firestore
   (another tab/device edit), the callback fires with the slice key so DataContext
   can re-fetch and update local state. Returns a single unsubscribe. */
export const subscribeTables = (onChange) => {
  const unsubs = []
  for (const key of ALL_KEYS) {
    try {
      unsubs.push(subscribeSlice(key, () => onChange(key)))
    } catch { /* listener failed — skip this slice */ }
  }
  return () => unsubs.forEach((u) => { try { u() } catch {} })
}

export const fetchSettings = async () => {
  const v = await fsGetSingleton('settings')
  if (!v) return null
  return {
    name: v.name, nameBn: v.nameBn, eiin: v.eiin,
    phone: v.phone, email: v.email, address: v.address, session: v.session,
  }
}

export const saveSettings = async (settings) => {
  try { await fsSetSingleton('settings', settings); return null } catch (e) { return e }
}

/* ── bulk seed (first run of a fresh browser) ───────────────── */
export const bulkSeed = async (db) => {
  const keys = ['students', 'teachers', 'invoices', 'exams', 'notices', 'users', 'audit', 'sms']
  for (const k of keys) if (Array.isArray(db[k])) await pushCollection(k, db[k])
  const docKeys = [
    'subjects', 'feeHeads', 'payroll', 'expenses', 'leaves', 'assignments', 'admissions',
    'certificates', 'scholarships', 'library', 'inventory', 'events', 'feedback',
    'onlineClasses', 'alumni', 'transport', 'hostel', 'gate', 'backups', 'branches',
    'results', 'attendance', 'classes', 'meals', 'routine',
  ]
  for (const k of docKeys) if (Array.isArray(db[k])) await pushCollection(k, db[k])
  for (const k of ['syllabus', 'notifications', 'resultPublished', 'smsBalance']) {
    if (db[k] !== undefined) await pushCollection(k, db[k])
  }
  if (db.settings) await saveSettings(db.settings)
  return true
}
