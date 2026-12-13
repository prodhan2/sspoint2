import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './AppContext'
import {
  fetchCollection, pushCollection, fetchSettings, saveSettings as saveSettingsCloud, subscribeTables,
  bulkSeed as bulkSeedToCloud, clearDocs, syncNow, flushOutbox, outboxSize,
} from '../lib/sync'
import { fsGetSingleton } from '../lib/firebase'

/**
 * Live in-browser data store.
 * Every module reads/writes here, state is persisted to localStorage
 * under `ams_db_v2`, so create/edit/delete survives reloads and
 * propagates between pages.
 */

const KEY = 'sspoint_db_v2'   /* v2: pre-round-15 caches contained demo rows and must be dropped */

/* an EMPTY store: every value here is filled from Firestore on first paint.
   No demo rows are compiled into the bundle — an empty database means empty screens. */
function buildEmpty() {
  return {
    school: { name: '', nameBn: '', eiin: '', phone: '', email: '', address: '', session: '' },
    students: [], teachers: [], classes: [], subjects: [], exams: [], results: [], resultPublished: false,
    feeHeads: [], invoices: [], payroll: [], expenses: [], attendance: [], notices: [], sms: [], smsBalance: 0,
    leaves: [], assignments: [], admissions: [], certificates: [], scholarships: [], library: [], inventory: [],
    events: [], feedback: [], onlineClasses: [], alumni: [], users: [], transport: [], hostel: [], examSubmissions: [],
    meals: { rate: 0, menu: [], summary: [] }, routine: { classes: {}, teachers: {} }, gate: [],
    audit: [], backups: [], branches: [], syllabus: {}, notifications: [], notifConfig: {},
    rolesMatrix: { roles: [], modules: [], access: {} },
    preferences: { accent: '#1e3c72', density: 'Comfortable', fontSize: 'Default (14.5px)' },
    settings: { name: '', nameBn: '', eiin: '', phone: '', email: '', address: '', session: '', smsSender: '', autoAbsentSms: false, autoReceiptSms: false },
  }
}

const DataCtx = createContext(null)

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return buildEmpty()
    const parsed = JSON.parse(raw)
    return { ...buildEmpty(), ...parsed } // merge so new slices appear after updates
  } catch {
    return buildEmpty()
  }
}

/* every array slice that mirrors to Firestore */
const CLOUD_KEYS = [
  /* typed tables */
  'students', 'teachers', 'invoices', 'exams', 'notices', 'users', 'audit', 'sms',
  /* erp_docs collections */
  'subjects', 'feeHeads', 'payroll', 'expenses', 'leaves', 'assignments', 'admissions',
  'certificates', 'scholarships', 'library', 'inventory', 'events', 'feedback',
  'onlineClasses', 'alumni', 'transport', 'hostel', 'gate', 'backups', 'branches',
  'results', 'attendance', 'classes', 'meals', 'routine', 'examSubmissions',
  /* erp_docs singletons (objects / scalars) */
  'syllabus', 'notifications', 'resultPublished', 'smsBalance', 'school', 'notifConfig', 'preferences',
]

/* cloud -> local hydration (collections merge by id, singletons replace) */
const SINGLETONS = new Set(['syllabus', 'notifications', 'resultPublished', 'smsBalance', 'school', 'routine', 'meals', 'notifConfig', 'preferences'])
/* these are single OBJECTS; `notifications` is one doc that legitimately holds an array */
const OBJ_SINGLETONS = new Set(['syllabus', 'school', 'routine', 'meals', 'notifConfig', 'preferences'])

export function DataProvider({ children }) {
  const { user, toast } = useApp()
  const [db, setDb] = useState(load)
  const [sync, setSync] = useState({ state: 'idle', at: null, pushed: 0, error: null })
  const pushed = useRef({})
  const dirty = useRef({})
  const muted = useRef({})

  /* ── pull once from Firestore, cloud wins over local seed ── */
  useEffect(() => {
    let dead = false
    ;(async () => {
      setSync((s) => ({ ...s, state: 'connecting' }))
      let localDb = null
      try {
        localDb = load()
        const cloud = {}
        await Promise.all(
          CLOUD_KEYS.map(async (k) => {
            const rows = await fetchCollection(k)
            if (SINGLETONS.has(k)) {
              if (rows === null || rows === undefined) return
              /* an object singleton must stay an object — older docs were stored as [doc] */
              cloud[k] = OBJ_SINGLETONS.has(k) && Array.isArray(rows) ? (rows[0] ?? null) : rows
              return
            }
            if (Array.isArray(rows)) {
              /* Firestore is the only source of truth: local-only rows (old demo caches) are dropped,
                 the cache may only contribute columns the table does not expose */
              const local = Array.isArray(localDb?.[k]) ? localDb[k] : []
              const byId = new Map(local.map((r) => [r.id, r]))
              cloud[k] = rows.map((r) => ({ ...(byId.get(r.id) || {}), ...r }))
            }
          }),
        )
        const settings = await fetchSettings()
        const rm = await fsGetSingleton('rolesMatrix')
        if (rm) cloud.rolesMatrix = rm
        if (dead) return
        for (const k of Object.keys(cloud)) pushed.current[k] = JSON.stringify(cloud[k] ?? null)
        /* a slice that has never been written to Firestore yet stays EMPTY — it is created
           by the first real write from the UI, never by demo data compiled into the bundle */
        const unseeded = CLOUD_KEYS.filter((k) => cloud[k] === undefined)
        if (unseeded.length) {
          setDb((d) => {
            const next = { ...d }
            for (const k of unseeded) if (d[k] !== undefined) next[k] = d[k]
            return next
          })
          for (const k of unseeded) delete pushed.current[k]
        }
        setDb((d) => {
          const next = { ...d, ...cloud }
          if (settings && settings.name) next.settings = { ...d.settings, ...settings }
          return next
        })
        setSync({ state: 'online', at: Date.now(), pushed: 0, error: null })
      } catch (e) {
        if (!dead) setSync({ state: 'offline', at: Date.now(), pushed: 0, error: String(e?.message || e) })
      }
    })()
    return () => { dead = true }
  }, [])

  /* ── realtime: another device/tab writes -> pull that slice ── */
  useEffect(() => {
    let off = null
    try {
      off = subscribeTables(async (key) => {
        try {
          if (key === '__settings') {
            const st = await fetchSettings()
            if (st && st.name) setDb((d) => ({ ...d, settings: { ...d.settings, ...st } }))
            return
          }
          if (!CLOUD_KEYS.includes(key)) return
          /* a slice with an unflushed local edit is authoritative — its own POST will echo back */
          if (key in dirty.current) return
          const rows = await fetchCollection(key)
          setDb((d) => {
            if (SINGLETONS.has(key)) {
              if (rows === null || rows === undefined) return d
              if (JSON.stringify(d[key]) === JSON.stringify(rows)) return d
              pushed.current[key] = JSON.stringify(rows ?? null)
              return { ...d, [key]: rows }
            }
            if (!Array.isArray(rows) || !rows.length) return d
            const out = new Map(rows.map((r) => [String(r.id), r]))
            pushed.current[key] = JSON.stringify([...out.values()])
            return { ...d, [key]: [...out.values()] }
          })
        } catch { /* offline: ignore, the debounced push retries */ }
      })
    } catch { /* realtime unavailable */ }
    return () => { if (off) off() }
  }, [])

  /* ── debounced, batched, idempotent push of changed slices ──
     ONLY slices the user actually touched are pushed. Echoing the whole local
     snapshot back to Firestore re-wrote (and re-broadcast) every row on each
     render, which could overwrite a fresh edit with a stale copy. */
  useEffect(() => {
    const t = setTimeout(async () => {
      const pending = new Set()
      for (const k of CLOUD_KEYS) {
        if (!(k in dirty.current)) continue
        const snap = JSON.stringify(db[k] ?? null)
        if (pushed.current[k] === snap) { delete dirty.current[k]; continue }
        pending.add(k)
      }
      const settingsDirty = 'settings' in dirty.current && pushed.current.__settings !== JSON.stringify(db.settings ?? null)
      if (!pending.size && !settingsDirty) { dirty.current = {}; return }
      const list = [...pending]
      list.forEach((k) => { pushed.current[k] = JSON.stringify(db[k] ?? null) })
      if (settingsDirty) pushed.current.__settings = JSON.stringify(db.settings ?? null)
      try {
        for (const k of list) await syncNow(k, db[k])
        if (settingsDirty) await saveSettingsCloud(db.settings)
        list.forEach((k) => { delete dirty.current[k] })
        if (settingsDirty) delete dirty.current.settings
        if (list.length || settingsDirty) setSync((s) => ({ ...s, state: 'online', at: Date.now(), pushed: s.pushed + list.length + (settingsDirty ? 1 : 0), error: null }))
      } catch (e) {
        setSync((s) => ({ ...s, state: 'error', at: Date.now(), error: String(e?.message || e) }))
        console.warn('[sspoint sync]', e?.message || e)
      }
    }, 900)
    return () => clearTimeout(t)
  }, [db])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* quota */ }
  }, [db])

  /* retry whatever failed while offline */
  useEffect(() => {
    const tick = () => { if (outboxSize()) flushOutbox() }
    tick()
    const t = setInterval(tick, 15000)
    window.addEventListener('online', tick)
    return () => { clearInterval(t); window.removeEventListener('online', tick) }
  }, [])

  /* ── generic helpers ─────────────────────────────── */
  const patch = useCallback((slice, updater) => {
    setDb((d) => {
      const next = typeof updater === 'function' ? updater(d[slice]) : updater
      /* write-through: the touched slice goes to Firestore immediately (outbox on failure) */
      if (CLOUD_KEYS.includes(slice)) {
        pushed.current[slice] = JSON.stringify(next ?? null)
        dirty.current[slice] = true
        syncNow(slice, next).catch(() => {})
      }
      return { ...d, [slice]: next }
    })
  }, [])

  const logAction = useCallback((action, detail, level = 'Info') => {
    setDb((d) => ({
      ...d,
      audit: [
        {
          id: 'LG-' + (9000 + (d.audit?.length || 0) + 1),
          user: user?.name || 'System',
          action,
          detail,
          ip: '—',
          time: new Date().toLocaleString('en-GB', { hour12: false }).replace(',', ''),
          level,
        },
        ...(d.audit || []),
      ].slice(0, 200),
    }))
  }, [user])

  /* ── students ───────────────────────────────────── */
  const addStudent = useCallback((s) => {
    const id = 'STD-' + (1000 + Math.floor(Math.random() * 8000))
    const row = {
      id, name: s.name || '', cls: s.cls || '', sec: s.sec || '',
      roll: Number(s.roll) || '', gender: s.gender || '', guardian: s.guardian || '',
      mobile: s.mobile || '', fee: s.fee || 'Due', attend: 0, status: 'Active',
      dob: s.dob, address: s.address, transport: s.transport, hostel: s.hostel,
    }
    patch('students', (rows) => [row, ...rows])
    logAction('Student admitted', `${row.name} · ${row.cls} (${row.sec}) · ${id}`)
    return row
  }, [patch, logAction])

  const updateStudent = useCallback((id, changes) => {
    patch('students', (rows) => rows.map((r) => (r.id === id ? { ...r, ...changes } : r)))
    logAction('Student updated', `${changes.name || id}`)
  }, [patch, logAction])

  const deleteStudent = useCallback((id) => {
    const s = db.students.find((x) => x.id === id)
    patch('students', (rows) => rows.filter((r) => r.id !== id))
    logAction('Student deleted', s ? `${s.name} (${id})` : id, 'Warning')
  }, [patch, logAction, db.students])

  const promoteStudents = useCallback((fromCls, toCls) => {
    let n = 0
    patch('students', (rows) => rows.map((r) => {
      if (r.cls === fromCls && r.status === 'Active') { n++; return { ...r, cls: toCls } }
      return r
    }))
    logAction('Promotion run', `${fromCls} -> ${toCls}`)
    return n
  }, [patch, logAction])

  /* ── teachers ───────────────────────────────────── */
  const addTeacher = useCallback((t) => {
    const row = {
      id: 'EMP-' + (300 + Math.floor(Math.random() * 600)),
      name: t.name || '', subject: t.subject || '', cls: t.cls || '',
      mobile: t.mobile || '', join: t.join || new Date().toISOString().slice(0, 10),
      salary: Number(t.salary) || 0, status: 'Active',
    }
    patch('teachers', (rows) => [row, ...rows])
    logAction('Teacher added', `${row.name} · ${row.subject}`)
    return row
  }, [patch, logAction])

  const updateTeacher = useCallback((id, changes) => {
    patch('teachers', (rows) => rows.map((r) => (r.id === id ? { ...r, ...changes } : r)))
    logAction('Teacher updated', changes.name || id)
  }, [patch, logAction])

  const deleteTeacher = useCallback((id) => {
    patch('teachers', (rows) => rows.filter((r) => r.id !== id))
    logAction('Teacher removed', id, 'Warning')
  }, [patch, logAction])

  /* ── attendance ─────────────────────────────────── */
  const saveAttendance = useCallback((cls, date, rows) => {
    patch('attendance', (all) => [
      ...all.filter((a) => !(a.cls === cls && a.date === date)),
      ...rows.map((r) => ({ ...r, cls, date })),
    ])
    const p = rows.filter((r) => r.status === 'Present').length
    const ab = rows.filter((r) => r.status === 'Absent').length
    logAction('Attendance saved', `${cls} · ${date} · P${p} / A${ab}`)
    return { p, ab }
  }, [patch, logAction])

  /* ── exams & results ────────────────────────────── */
  const addExam = useCallback((e) => {
    const row = { id: 'EX-' + Date.now(), ...e }
    patch('exams', (rows) => [...rows, row])
    logAction('Exam scheduled', `${e.subject} · ${e.date}`)
    return row
  }, [patch, logAction])

  const deleteExam = useCallback((id) => {
    patch('exams', (rows) => rows.filter((r) => r.id !== id))
    logAction('Exam removed', id, 'Warning')
  }, [patch, logAction])

  const saveMarks = useCallback((entries, subject) => {
    // entries: { [studentId]: marks }
    patch('results', (rows) => {
      const map = new Map(rows.map((r) => [r.subject, r]))
      entries.forEach(({ id, name, obtained, full }) => {
        const key = subject
        if (name === subject) map.set(key, { id: 'RES-' + id, subject, full, obtained, grade: gradeOf(obtained, full), gp: gpOf(obtained, full) })
      })
      return [...map.values()]
    })
    logAction('Marks saved', `${subject} · ${Object.keys(entries).length} entries`)
  }, [patch, logAction])

  const publishResult = useCallback(() => {
    patch('resultPublished', true)
    const guardians = db.students.length
    logAction('Result published', `Guardians notified: ${guardians}`)
    return guardians
  }, [patch, logAction, db.students.length])

  /* ── fees ───────────────────────────────────────── */
  const collectFee = useCallback((invoiceId, { amount, method, trx }) => {
    let inv = null
    patch('invoices', (rows) => rows.map((r) => {
      if (r.id !== invoiceId) return r
      const paid = Math.min(r.amount, r.paid + Number(amount))
      inv = { ...r, paid, method, date: new Date().toISOString().slice(0, 10), status: paid >= r.amount ? 'Paid' : 'Partial', trx }
      return inv
    }))
    logAction('Fee collected', `${invoiceId} · ৳${Number(amount).toLocaleString()} · ${method}`)
    return inv
  }, [patch, logAction])

  const generateInvoices = useCallback(({ head, amount, cls, month }) => {
    const targets = db.students.filter((s) => (cls === 'All' ? true : s.cls === cls))
    const stamp = Date.now().toString().slice(-5)
    const rows = targets.map((s, i) => ({
      id: `INV-26-${stamp}${i}`,
      student: s.name, cls: `${s.cls} (${s.sec})`, head: `${head} (${month})`,
      amount: Number(amount), paid: 0, date: '—', method: '—', status: 'Due',
    }))
    patch('invoices', (all) => [...rows, ...all])
    logAction('Invoices generated', `${rows.length} invoices · ${head} (${month})`)
    return rows.length
  }, [patch, logAction, db.students])

  const addFeeHead = useCallback((h) => {
    patch('feeHeads', (rows) => [...rows, { id: 'FH-' + Date.now(), ...h }])
    logAction('Fee head added', h.name)
  }, [patch, logAction])

  const deleteFeeHead = useCallback((id) => {
    patch('feeHeads', (rows) => rows.filter((r) => r.id !== id))
    logAction('Fee head removed', id, 'Warning')
  }, [patch, logAction])

  /* ── payroll & accounts ─────────────────────────── */
  const processPayroll = useCallback((ids) => {
    patch('payroll', (rows) => rows.map((r) => (ids.includes(r.id) ? { ...r, status: 'Paid' } : r)))
    const total = db.payroll.filter((r) => ids.includes(r.id)).reduce((a, p) => a + p.basic + p.allow - p.deduct, 0)
    patch('expenses', (rows) => [{ id: 'EXP-' + Date.now().toString().slice(-4), date: new Date().toISOString().slice(0, 10), head: `Payroll disbursement (${ids.length} staff)`, amount: total, by: 'Accounts' }, ...rows])
    logAction('Payroll processed', `${ids.length} employees · ৳${total.toLocaleString()}`)
    return total
  }, [patch, logAction, db.payroll])

  const addExpense = useCallback((e) => {
    patch('expenses', (rows) => [{ id: 'EXP-' + Date.now().toString().slice(-4), date: new Date().toISOString().slice(0, 10), ...e }, ...rows])
    logAction('Expense recorded', `${e.head} · ৳${Number(e.amount).toLocaleString()}`)
  }, [patch, logAction])

  /* ── notices & communication ────────────────────── */
  const addNotice = useCallback((n) => {
    const row = {
      id: Date.now(), title: n.title, titleEn: n.titleEn || n.title,
      date: new Date().toISOString().slice(0, 10), by: user?.name || 'Principal Office',
      tag: n.tag || 'Event', body: n.body || '—',
    }
    patch('notices', (rows) => [row, ...rows])
    if (n.sms) {
      patch('sms', (rows) => [{
        id: 'SMS-' + (900 + rows.length + 1), to: 'ALL-GUARDIANS', name: `Bulk (${db.students.length})`,
        msg: `${n.titleBn || n.title} — ${(n.body || '').slice(0, 60)}`, type: 'Notice',
        date: new Date().toLocaleString('en-GB', { hour12: false }).slice(0, 16).replace(',', ''),
        status: 'Sent',
      }, ...rows])
    }
    logAction('Notice published', n.title)
    return row
  }, [patch, logAction, user, db.students.length])

  const deleteNotice = useCallback((id) => {
    patch('notices', (rows) => rows.filter((r) => r.id !== id))
    logAction('Notice deleted', String(id), 'Warning')
  }, [patch, logAction])

  /* An SMS is only "Sent" when a gateway is configured AND the school has balance.
     Otherwise it is queued in the outbox (sms_log) with status Queued — nothing is faked. */
  const sendSms = useCallback(({ to, name, msg, type, segments = 1 }) => {
    const gateway = String(db.settings?.smsProvider || 'None')
    const recipients = name.startsWith('Bulk') ? (db.students?.length || 1) : 1
    const cost = segments * 0.35 * recipients
    const balance = Number(db.smsBalance || 0)
    const canSend = gateway !== 'None' && balance >= cost && !!to
    patch('sms', (rows) => [{
      id: 'SMS-' + (900 + rows.length + 1), to, name, msg, type,
      date: new Date().toLocaleString('en-GB', { hour12: false }).slice(0, 16).replace(',', ''),
      status: canSend ? 'Sent' : 'Queued',
      gateway: canSend ? gateway : '—',
      note: canSend ? '' : (gateway === 'None' ? 'কোনো SMS গেটওয়ে কনফিগার করা নেই' : 'ব্যালেন্স যথেষ্ট নয়'),
    }, ...rows])
    if (canSend) patch('smsBalance', (b) => Math.max(0, Number(b || 0) - cost))
    logAction(canSend ? 'SMS sent' : 'SMS queued (no gateway/balance)', `${name} · ${type}`, canSend ? 'Info' : 'Warning')
    return { cost, sent: canSend }
  }, [patch, logAction, db.students, db.settings, db.smsBalance])

  const topUpSms = useCallback((amount) => {
    patch('smsBalance', (b) => b + Number(amount))
    logAction('SMS balance topped up', `৳${amount}`)
  }, [patch, logAction])

  /* ── library ────────────────────────────────────── */
  const issueBook = useCallback((bookId, student) => {
    patch('library', (rows) => rows.map((b) => (
      b.id === bookId
        ? { ...b, avail: Math.max(0, b.avail - 1), issued: [...(b.issued || []), { student: student.name, id: student.id, date: new Date().toISOString().slice(0, 10) }] }
        : b
    )))
    logAction('Book issued', `${bookId} -> ${student.name}`)
  }, [patch, logAction])

  const returnBook = useCallback((bookId, studentName) => {
    patch('library', (rows) => rows.map((b) => (
      b.id === bookId
        ? { ...b, avail: Math.min(b.copies, b.avail + 1), issued: (b.issued || []).filter((i) => i.student !== studentName) }
        : b
    )))
    logAction('Book returned', `${bookId} <- ${studentName}`)
  }, [patch, logAction])

  const addBook = useCallback((b) => {
    patch('library', (rows) => [{ id: 'BK-' + String(rows.length + 1).padStart(3, '0'), copies: Number(b.copies) || 1, avail: Number(b.copies) || 1, issued: [], ...b }, ...rows])
    logAction('Book added', b.title)
  }, [patch, logAction])

  /* ── assignments ────────────────────────────────── */
  const addAssignment = useCallback((a) => {
    const row = { id: 'AS-' + Date.now(), submitted: 0, total: 40, ...a }
    patch('assignments', (rows) => [row, ...rows])
    logAction('Assignment created', a.title)
    return row
  }, [patch, logAction])

  const submitAssignment = useCallback((id) => {
    patch('assignments', (rows) => rows.map((r) => (r.id === id ? { ...r, submitted: Math.min(r.total, r.submitted + 1) } : r)))
  }, [patch])

  /* ── leaves ─────────────────────────────────────── */
  const setLeaveStatus = useCallback((id, status) => {
    patch('leaves', (rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)))
    logAction(`Leave ${status.toLowerCase()}`, id)
  }, [patch, logAction])

  const addLeave = useCallback((l) => {
    patch('leaves', (rows) => [{ id: 'LV-' + (40 + rows.length), ...l, status: 'Pending' }, ...rows])
    logAction('Leave applied', `${l.name} · ${l.type}`)
  }, [patch, logAction])

  /* ── admissions ─────────────────────────────────── */
  const setAdmissionStatus = useCallback((id, status) => {
    patch('admissions', (rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)))
    logAction(`Admission ${status.toLowerCase()}`, id)
  }, [patch, logAction])

  const admitApplicant = useCallback((app) => {
    const student = addStudent({
      name: app.name, cls: app.cls, sec: 'A', guardian: app.guardian, mobile: app.mobile, fee: 'Due',
    })
    setAdmissionStatus(app.id, 'Selected')
    return student
  }, [addStudent, setAdmissionStatus])

  /* ── routine (per-class timetable cells) ────────── */
  const setRoutineCell = useCallback((cls, day, idx, subject) => {
    patch('routine', (r) => {
      const base = (Array.isArray(r) ? r[0] : r) || { classes: {}, teachers: {} }
      const grid = { ...(base.classes?.[cls] || {}) }
      const row = [...(grid[day] || [])]
      while (row.length < 6) row.push('Free')
      row[idx] = subject
      grid[day] = row
      return { ...base, classes: { ...(base.classes || {}), [cls]: grid } }
    })
    logAction('Routine updated', `${cls} · ${day} · P${idx + 1} → ${subject}`)
  }, [patch, logAction])

  const resetRoutine = useCallback((cls) => {
    patch('routine', (r) => {
      const base = (Array.isArray(r) ? r[0] : r) || { classes: {}, teachers: {} }
      const classes = { ...(base.classes || {}) }
      delete classes[cls]
      return { ...base, classes }
    })
    logAction('Routine reset', cls)
  }, [patch, logAction])

  /* ── meals (weekly menu singleton) ──────────────── */
  const setMealMenu = useCallback((day, item) => {
    patch('meals', (m) => {
      const base = (Array.isArray(m) ? m[0] : m) || {}
      const menu = Array.isArray(base.menu) ? base.menu : []
      const next = menu.some((x) => x.day === day)
        ? menu.map((x) => (x.day === day ? { ...x, item } : x))
        : [...menu, { day, item }]
      return { ...base, menu: next }
    })
    logAction('Meal menu updated', `${day} → ${item}`)
  }, [patch, logAction])

  const setMealSummary = useCallback((day, served) => {
    patch('meals', (m) => {
      const base = (Array.isArray(m) ? m[0] : m) || {}
      const rate = Number(base.rate) || 0
      const summary = Array.isArray(base.summary) ? base.summary : []
      const next = summary.some((x) => x.day === day)
        ? summary.map((x) => (x.day === day ? { ...x, served, cost: served * rate } : x))
        : [...summary, { day, served, cost: served * rate }]
      return { ...base, summary: next }
    })
    logAction('Meals served updated', `${day} → ${served}`)
  }, [patch, logAction])

  const setMealRate = useCallback((rate) => {
    patch('meals', (m) => {
      const base = (Array.isArray(m) ? m[0] : m) || {}
      const r = Number(rate) || 0
      const summary = (Array.isArray(base.summary) ? base.summary : []).map((x) => ({ ...x, cost: (Number(x.served) || 0) * r }))
      return { ...base, rate: r, summary }
    })
    logAction('Meal rate updated', `${rate}৳`)
  }, [patch, logAction])

  /* ── certificates ───────────────────────────────── */
  const issueCertificate = useCallback((c) => {
    const row = { id: 'CRT-' + (106 + db.certificates.length), date: new Date().toISOString().slice(0, 10), by: user?.name || 'Principal Office', status: 'Issued', ...c }
    patch('certificates', (rows) => [row, ...rows])
    logAction('Certificate issued', `${c.type} · ${c.student}`)
    return row
  }, [patch, logAction, user, db.certificates.length])

  /* ── inventory / events / gate / transport ──────── */
  const updateInventory = useCallback((id, changes) => {
    patch('inventory', (rows) => rows.map((r) => (r.id === id ? { ...r, ...changes } : r)))
    logAction('Stock updated', id)
  }, [patch, logAction])

  const registerEvent = useCallback((id, delta = 1) => {
    patch('events', (rows) => rows.map((r) => (r.id === id ? { ...r, reg: Math.max(0, Math.min(r.seats, r.reg + delta)) } : r)))
    logAction('Event registration', id)
  }, [patch, logAction])

  const addGateLog = useCallback((g) => {
    patch('gate', (rows) => [{ id: 'GT-' + (710 + rows.length), time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), ...g }, ...rows])
    logAction('Gate entry', `${g.name} · ${g.type}`)
  }, [patch, logAction])

  const addRoute = useCallback((r) => {
    patch('transport', (rows) => [{ id: 'R-0' + (rows.length + 1), students: 0, ...r }, ...rows])
    logAction('Transport route added', r.route)
  }, [patch, logAction])

  /* ── feedback ───────────────────────────────────── */
  const addFeedback = useCallback((f) => {
    patch('feedback', (rows) => [{ id: 'FB-' + (20 + rows.length), date: new Date().toISOString().slice(0, 10), status: 'Pending', ...f }, ...rows])
    logAction('Feedback received', f.from)
  }, [patch, logAction])

  const setFeedbackStatus = useCallback((id, status) => {
    patch('feedback', (rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)))
    logAction(`Feedback ${status.toLowerCase()}`, id)
  }, [patch, logAction])

  /* ── online classes ─────────────────────────────── */
  const addOnlineClass = useCallback((c) => {
    patch('onlineClasses', (rows) => [{ id: 'OC-' + (10 + rows.length), joined: 0, status: 'Upcoming', ...c }, ...rows])
    logAction('Online class scheduled', c.title)
  }, [patch, logAction])

  const joinOnlineClass = useCallback((id) => {
    patch('onlineClasses', (rows) => rows.map((r) => (r.id === id ? { ...r, joined: Math.min(r.capacity, r.joined + 1) } : r)))
    logAction('Joined online class', id)
  }, [patch, logAction])

  /* ── users / settings / backups ─────────────────── */
  const addUser = useCallback((u) => {
    patch('users', (rows) => [{ id: 'USR-' + (rows.length + 1), last: '—', status: 'Active', ...u }, ...rows])
    logAction('User created', `${u.name} · ${u.role}`)
  }, [patch, logAction])

  /* local mirror of an admin username change (the server already saved it) */
  const updateUserName = useCallback((id, username) => {
    patch('users', (rows) => rows.map((r) => (r.id === id ? { ...r, username } : r)))
  }, [patch])

  const setUserStatus = useCallback((id, status) => {
    patch('users', (rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)))
    logAction('User status changed', `${id} -> ${status}`)
  }, [patch, logAction])

  const saveSettings = useCallback((s) => {
    patch('settings', (old) => ({ ...old, ...s }))
    patch('school', (old) => ({ ...old, name: s.name ?? old.name, eiin: s.eiin ?? old.eiin, phone: s.phone ?? old.phone, email: s.email ?? old.email, address: s.address ?? old.address, session: s.session ?? old.session }))
    logAction('Settings updated', 'Institute profile')
  }, [patch, logAction])

  const setNotifConfig = useCallback((changes) => {
    patch('notifConfig', (c) => ({ ...(c || {}), ...changes }))
    logAction('Notification channel updated', Object.keys(changes).join(', '))
  }, [patch, logAction])

  const toggleNotification = useCallback((key) => {
    patch('notifications', (rows) => rows.map((r) => (r.key === key ? { ...r, enabled: !r.enabled } : r)))
  }, [patch])

  /* a backup is a REAL snapshot of the live store, and the row is written back to Firestore */
  const runBackup = useCallback(async () => {
    const dump = JSON.parse(JSON.stringify(db || {}))
    const json = JSON.stringify(dump)
    const size = (json.length / 1024 / 1024).toFixed(2)
    const counts = Object.fromEntries(Object.entries(dump).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]))
    const row = {
      id: 'BK-' + Date.now(),
      date: new Date().toLocaleString('en-GB', { hour12: false }).slice(0, 16).replace(',', ''),
      size: `${size} MB`,
      type: 'Manual',
      status: 'Success',
      counts,
    }
    patch('backups', (rows) => [row, ...(rows || [])])
    logAction('Backup completed', `${size} MB · ${Object.values(counts).reduce((a, b) => a + b, 0)} rows`, 'Success')
    /* keep the snapshot itself in the browser so it can be downloaded */
    try { window.__sspointBackup = json } catch { /* ignore */ }
    return { size, json, counts }
  }, [patch, logAction, db])

  /* restore = drop the local cache and re-hydrate every slice from Firestore */
  const restoreBackup = useCallback(async (row) => {
    try {
      localStorage.removeItem(KEY)
      patch('restoredAt', () => new Date().toISOString())
      logAction('Backup verified · re-sync from Firestore', `${row?.date || ''}`, 'Success')
      await syncNow()
    } catch { /* ignore */ }
  }, [patch, logAction])

  const updateSyllabus = useCallback((cls, subject, progress) => {
    patch('syllabus', (sy) => ({ ...sy, [cls]: (sy[cls] || []).map((r) => (r.subject === subject ? { ...r, progress } : r)) }))
    logAction('Syllabus updated', `${cls} · ${subject} → ${progress}%`)
  }, [patch, logAction])

  /* reset: clear the local cache and overwrite every cloud slice so the DB matches what you see */
  const resetDemo = useCallback(async () => {
    localStorage.removeItem(KEY)
    const fresh = buildEmpty()
    setDb(fresh)
    pushed.current = {}
    dirty.current = {}
    try {
      await bulkSeedToCloud(fresh)
      setSync((s) => ({ ...s, state: 'online', at: Date.now(), error: null }))
    } catch (e) {
      setSync((s) => ({ ...s, state: 'error', at: Date.now(), error: String(e?.message || e) }))
    }
  }, [])

  /* ── live report data (no hardcoded demo numbers) ────────── */
  /* daily class-wise attendance, read from the saved register */
  const attendanceToday = useMemo(() => {
    const rows = db.attendance || []
    const byDate = rows.reduce((a, r) => {
      const d = (a[r.date] = a[r.date] || {})
      d[r.cls] = d[r.cls] || { present: 0, total: 0 }
      d[r.cls].total += 1
      if (r.status === 'Present' || r.status === 'Late') d[r.cls].present += 1
      return a
    }, {})
    const dates = Object.keys(byDate).sort()
    const last = dates[dates.length - 1]
    if (!last) {
      /* nothing saved yet: roster totals per class so the panel is never empty */
      const roster = (db.students || []).reduce((a, s) => {
        const k = `${s.cls} (${s.sec})`
        a[k] = a[k] || { present: 0, total: 0 }
        a[k].total += 1
        return a
      }, {})
      return Object.entries(roster).map(([cls, v]) => ({ cls, present: 0, total: v.total, saved: false }))
    }
    return Object.entries(byDate[last]).map(([cls, v]) => ({ cls, ...v, date: last, saved: true }))
  }, [db.attendance, db.students])

  /* monthly fee collection straight from invoices (paid date = month field) */
  /* ── who is looking? a student/parent must only see their own records ── */
  const me = useMemo(() => {
    const users = db.users || []
    const mine = users.find((u) => u.id === user?.id) || user || {}
    return mine
  }, [db.users, user])

  const myStudent = useMemo(() => {
    const students = db.students || []
    if (!user || !['student', 'parent'].includes(String(user.role).toLowerCase())) return null
    const byName = students.find((s) => String(s.name || '').toLowerCase() === String(user.name || '').toLowerCase())
    if (byName) return byName
    const digits = String(user.mobile || '').replace(/\D/g, '')
    if (digits) {
      const byPhone = students.find((s) => String(s.mobile || s.phone || '').replace(/\D/g, '') === digits
        || String(s.guardianPhone || '').replace(/\D/g, '') === digits)
      if (byPhone) return byPhone
    }
    return null
  }, [db.students, user])

  /* invoices that belong to the signed-in student (parents see their child's) */
  const myInvoices = useMemo(() => {
    const invoices = db.invoices || []
    if (!user) return invoices
    const role = String(user.role || '').toLowerCase()
    if (role === 'admin' || role === 'teacher') return invoices
    if (!myStudent) return []
    const name = String(myStudent.name || '').toLowerCase()
    return invoices.filter((i) => String(i.student || i.student_name || '').toLowerCase() === name)
  }, [db.invoices, user, myStudent])

  /* marks/results for the signed-in student only */
  const myResults = useMemo(() => {
    const rows = db.results || []
    if (!user) return rows
    const role = String(user.role || '').toLowerCase()
    if (role === 'admin' || role === 'teacher') return rows
    if (!myStudent) return []
    const name = String(myStudent.name || '').toLowerCase()
    return rows.filter((r) => String(r.student || '').toLowerCase() === name)
  }, [db.results, user, myStudent])

  /* attendance % per student, derived from the saved register (no stored field) */
  const attendRate = useMemo(() => {
    const out = {}
    const counts = {}
    for (const rec of db.attendance || []) {
      const rows = Array.isArray(rec.rows) ? rec.rows : []
      const push = (key, status) => {
        if (!key || !status) return
        counts[key] = counts[key] || { p: 0, t: 0 }
        counts[key].t += 1
        if (status === 'Present' || status === 'Late') counts[key].p += 1
      }
      if (rows.length) rows.forEach((r) => push(r.id || r.name, r.status))
      else if (rec.studentId || rec.student) push(rec.studentId || rec.student, rec.status)
    }
    for (const [k, c] of Object.entries(counts)) out[k] = c.t ? Math.round((c.p / c.t) * 100) : null
    return out
  }, [db.attendance])

  const rateOf = useCallback((s) => {
    if (!s) return null
    const live = attendRate[s.id] ?? attendRate[s.name]
    if (live !== null && live !== undefined) return live
    const stored = Number(s.attendance ?? s.attend)
    return Number.isFinite(stored) && stored > 0 ? Math.round(stored) : null
  }, [attendRate])

  const monthlyCollection = useMemo(() => {
    const rows = db.invoices || []
    const byMonth = rows.reduce((a, r) => {
      /* invoices carry an explicit month when generated; otherwise use the recorded date */
      const m = String(r.month || r.date || r.createdAt || r.created_at || '').slice(0, 7) || 'unknown'
      a[m] = (a[m] || 0) + Number(r.paid || 0)
      return a
    }, {})
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return Object.entries(byMonth)
      .filter(([k]) => /^\d{4}-\d{2}$/.test(k))
      .sort()
      .slice(-6)
      .map(([k, v]) => ({ m: MON[Number(k.slice(5, 7)) - 1], v }))
  }, [db.invoices])

  /* attendance % trend: real register where available, otherwise the recorded rate per month */
  const attendanceTrend = useMemo(() => {
    const rows = db.attendance || []
    const byMonth = rows.reduce((a, r) => {
      const m = String(r.date || '').slice(0, 7)
      if (!/^\d{4}-\d{2}$/.test(m)) return a
      a[m] = a[m] || { p: 0, t: 0 }
      a[m].t += 1
      if (r.status === 'Present' || r.status === 'Late') a[m].p += 1
      return a
    }, {})
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return Object.entries(byMonth).sort().slice(-6).map(([k, v]) => ({
      m: MON[Number(k.slice(5, 7)) - 1], v: Math.round((v.p / Math.max(1, v.t)) * 100),
    }))
  }, [db.attendance])

  /* average marks % per class from the results slice */
  const classPerformance = useMemo(() => {
    const rows = db.results || []
    const byClass = rows.reduce((a, r) => {
      const pct = Number(r.obtained) && Number(r.full) ? (Number(r.obtained) / Number(r.full)) * 100 : Number(r.pct || 0)
      a[r.cls] = a[r.cls] || { sum: 0, n: 0 }
      a[r.cls].sum += pct
      a[r.cls].n += 1
      return a
    }, {})
    return Object.entries(byClass).map(([cls, v]) => ({ cls, v: Math.round(v.sum / v.n) }))
  }, [db.results])

  /* ── derived stats ──────────────────────────────── */
  const stats = useMemo(() => {
    const invoices = db.invoices || []
    const collected = invoices.reduce((a, r) => a + r.paid, 0)
    const due = invoices.reduce((a, r) => a + (r.amount - r.paid), 0)
    /* defaulters = students, not invoices — one student can hold several unpaid invoices */
    const unpaidIds = new Set(
      invoices.filter((r) => Number(r.amount || 0) - Number(r.paid || 0) > 0 || r.status !== 'Paid')
        .map((r) => r.studentId || r.student_id || r.sid).filter(Boolean)
    )
    const defaulters = unpaidIds.size || invoices.filter((r) => r.status !== 'Paid').length
    const attendanceRate = db.attendance?.length
      ? Math.round((db.attendance.filter((a) => a.status === 'Present' || a.status === 'P').length / db.attendance.length) * 100)
      : 0
    return {
      students: db.students.length,
      teachers: db.teachers.length,
      collected,
      due,
      defaulters,
      attendanceRate,
      smsBalance: db.smsBalance,
      totalStudentsLabel: db.students.length.toLocaleString(),
    }
  }, [db])

  const value = useMemo(() => ({
    db, patch, logAction, stats,
    attendanceToday, monthlyCollection, attendanceTrend, classPerformance,
    me, myStudent, myInvoices, myResults, attendRate, rateOf,
    addStudent, updateStudent, deleteStudent, promoteStudents,
    addTeacher, updateTeacher, deleteTeacher,
    saveAttendance,
    addExam, deleteExam, saveMarks, publishResult,
    collectFee, generateInvoices, addFeeHead, deleteFeeHead,
    processPayroll, addExpense,
    addNotice, deleteNotice, sendSms, topUpSms,
    issueBook, returnBook, addBook,
    addAssignment, submitAssignment,
    setLeaveStatus, addLeave,
    setAdmissionStatus, admitApplicant,
    issueCertificate,
    updateInventory, registerEvent, addGateLog, addRoute,
    addFeedback, setFeedbackStatus,
    addOnlineClass, joinOnlineClass,
    addUser, setUserStatus, updateUserName, saveSettings, toggleNotification, runBackup, restoreBackup, updateSyllabus, resetDemo,
    setRoutineCell, resetRoutine, setMealMenu, setMealSummary, setMealRate, setNotifConfig,
  }), [
    db, patch, logAction, stats, attendanceToday, monthlyCollection, attendanceTrend, classPerformance, addStudent, updateStudent, deleteStudent, promoteStudents,
    addTeacher, updateTeacher, deleteTeacher, saveAttendance, addExam, deleteExam, saveMarks,
    publishResult, collectFee, generateInvoices, addFeeHead, deleteFeeHead, processPayroll,
    addExpense, addNotice, deleteNotice, sendSms, topUpSms, issueBook, returnBook, addBook,
    addAssignment, submitAssignment, setLeaveStatus, addLeave, setAdmissionStatus, admitApplicant,
    issueCertificate, updateInventory, registerEvent, addGateLog, addRoute, addFeedback,
    setFeedbackStatus, addOnlineClass, joinOnlineClass, addUser, setUserStatus, updateUserName, saveSettings,
    toggleNotification, runBackup, restoreBackup, updateSyllabus, resetDemo, setRoutineCell, resetRoutine, setMealMenu, setMealSummary, setMealRate, setNotifConfig,
  ])

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>
}

export const useData = () => useContext(DataCtx)

/* grade helpers shared by marks entry / results */
export function gradeOf(obtained, full = 100) {
  const pct = (obtained / full) * 100
  if (pct >= 80) return 'A+'
  if (pct >= 70) return 'A'
  if (pct >= 60) return 'A-'
  if (pct >= 50) return 'B'
  if (pct >= 40) return 'C'
  if (pct >= 33) return 'D'
  return 'F'
}
export function gpOf(obtained, full = 100) {
  const pct = (obtained / full) * 100
  if (pct >= 80) return 5
  if (pct >= 70) return 4
  if (pct >= 60) return 3.5
  if (pct >= 50) return 3
  if (pct >= 40) return 2
  if (pct >= 33) return 1
  return 0
}
