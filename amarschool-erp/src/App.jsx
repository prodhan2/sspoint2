import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useApp } from './context/AppContext'
import { canAccess, roleLabel } from './nav'
import { useData } from './context/DataContext'
import Shell from './components/Shell'
import Login from './pages/Login'
import PublicForm from './pages/PublicForm'
import Register from './pages/Register'
import PublicExam from './pages/PublicExam'
import OnlineExam from './pages/OnlineExam'
import Dashboard from './pages/Dashboard'
import Students, { AddStudent, Promotion } from './pages/Students'
import Teachers from './pages/Teachers'
import FormBuilder from './pages/FormBuilder'
import Classes, { Subjects } from './pages/Classes'
import Attendance, { AttendanceReport } from './pages/Attendance'
import { Routine, Assignments, Library, IdCards, Syllabus } from './pages/Academic'
import { ExamSchedule, Results, MarksEntry, ResultPublish } from './pages/Exam'
import { FeeCollection, Invoices, MyPayments, Accounts } from './pages/Fees'
import {
  Transport, Hostel, Leaves, Notices, Messages, Payroll, Users, Settings, Reports, Profile,
} from './pages/Operations'
import CalendarPage from './pages/CalendarPage'
import {
  Admissions, Certificates, Scholarships, Inventory, Events, Feedback, OnlineClasses,
  Alumni, AuditLog, Backup, Branches, Gate, Meal, NotificationSettings, Appearance,
} from './pages/Modules'

function Protected({ children }) {
  const { user } = useApp()
  const nav = useNavigate()
  React.useEffect(() => { if (!user) nav("/login", { replace: true }) }, [user, nav])
  if (!user) return null
  return children
}

/* a signed-in user may only open pages their role is granted in the navigation */
function RoleGuard({ path, children }) {
  const { user } = useApp()
  const nav = useNavigate()
  React.useEffect(() => { if (!user) nav("/login", { replace: true }) }, [user, nav])
  if (!user) return null
  if (!canAccess(user.role, path)) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <h3 style={{ marginBottom: 8 }}>প্রবেশাধিকার নেই / Not allowed</h3>
        <p className="hint" style={{ marginBottom: 16 }}>
          {roleLabel[user.role] || user.role} রোলে <b>{path}</b> পেজটি খোলার অনুমতি নেই।
        </p>
        <a className="btn primary" href="/">ড্যাশবোর্ডে ফিরুন</a>
      </div>
    )
  }
  return children
}

/* saved appearance preferences (erp_docs · key=preferences) applied on every boot */
function applyAppearance(prefs) {
  if (!prefs || typeof document === 'undefined') return
  const root = document.documentElement
  if (prefs.accent) {
    root.style.setProperty('--brand-1', prefs.accent)
    root.style.setProperty('--brand-2', prefs.accent)
    root.style.setProperty('--brand-grad', `linear-gradient(135deg, ${prefs.accent} 0%, ${prefs.accent} 100%)`)
  }
  root.setAttribute('data-density', prefs.density === 'Compact' ? 'compact' : 'comfortable')
  root.style.setProperty('--font-base', String(prefs.fontSize || '').startsWith('Large') ? '16px' : '14.5px')
}

/* reads the saved prefs out of the live store so a reload shows the same branding */
function AppearanceSync() {
  const { db } = useData()
  React.useEffect(() => { applyAppearance(db.preferences) }, [JSON.stringify(db.preferences || {})])
  return null
}

export default function App() {
  /* the theme lives on <html data-theme>; it must follow AppContext, not a stale attribute */
  const { theme, user } = useApp()

  React.useEffect(() => {
    const t = theme || 'light'
    document.documentElement.setAttribute('data-theme', t)
    // the pre-paint splash class from boot.js must follow the theme or it keeps the page dark in light mode
    document.documentElement.classList.toggle('dk', t === 'dark')
  }, [theme])

  // round 20 · night-mode safety net: any page that still paints a hardcoded light surface
  // (inline style, svg stroke/fill, chart axis) is recolored to the dark palette on the fly.
  React.useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const parse = (v) => {
      const t = String(v).trim().toLowerCase()
      let m = t.match(/#([0-9a-f]{6})\b/)
      if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)]
      m = t.match(/#([0-9a-f]{3})\b/)
      if (m) return m[1].split('').map((c) => parseInt(c + c, 16))
      m = t.match(/rgba?\((\d+)\D+(\d+)\D+(\d+)/)
      if (m) return [+m[1], +m[2], +m[3]]
      return null
    }
    const pick = (rgb, isBorder) => {
      const [r, g, b] = rgb
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      if (lum < 0.84) return null
      if (isBorder) return '#24334f'
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max - min < 14) return '#16223a' /* neutral white / grey */
      if (g > r && g > b) return '#13301f' /* green tint */
      if (r > g && r > b) return '#3a1a1f' /* red tint */
      if (r > b && g > b) return '#37280f' /* amber tint */
      return '#16294a' /* blue tint */
    }
    const conv = (val, isBorder) => String(val).replace(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g, (tok) => {
      const rgb = parse(tok)
      if (!rgb) return tok
      return pick(rgb, isBorder) || tok
    })
    const PROPS = ['background', 'backgroundColor', 'border', 'borderTop', 'borderBottom', 'borderLeft', 'borderRight',
      'borderColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor', 'boxShadow', 'outline']
    const patch = () => {
      if (document.documentElement.getAttribute('data-theme') !== 'dark') return
      document.querySelectorAll('[style]').forEach((el) => {
        const st = el.style
        PROPS.forEach((prop) => {
          const v = st.getPropertyValue(prop)
          if (!v || !/#|rgb/i.test(v)) return
          const isBorder = prop.toLowerCase().indexOf('border') === 0
          const nv = conv(v, isBorder)
          if (nv !== v) {
            if (!el.__dkOrig) el.__dkOrig = {}
            if (!(prop in el.__dkOrig)) el.__dkOrig[prop] = v
            st.setProperty(prop, nv, st.getPropertyPriority(prop))
          }
        })
      })
      document.querySelectorAll('svg line, svg path, svg circle, svg rect').forEach((n) => {
        const s2 = n.getAttribute('stroke')
        const f2 = n.getAttribute('fill')
        if (s2) { const nv = conv(s2, true); if (nv !== s2) n.setAttribute('stroke', nv) }
        if (f2) { const nv = conv(f2, true); if (nv !== f2) n.setAttribute('fill', nv) }
      })
    }
    const restore = () => {
      document.querySelectorAll('[style]').forEach((el) => {
        const o = el.__dkOrig
        if (!o) return
        Object.keys(o).forEach((prop) => el.style.setProperty(prop, o[prop]))
        delete el.__dkOrig
      })
    }
    if (theme !== 'dark') { restore(); return undefined }
    patch()
    const mo = new MutationObserver(() => patch())
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-theme'] })
    return () => { mo.disconnect(); restore() }
  }, [theme])

  return (
    <>
    <AppearanceSync />
    <Routes>
      {/* public — any admin-built form by its unique id (online admission, registration …) */}
      <Route path="/f/:formId" element={<PublicForm />} />
      {/* public — legacy admission link kept alive, resolves to the admission form */}
      <Route path="/admissions/new" element={<PublicForm kind="admission" />} />
      {/* public — admin-built online MCQ exam by its unique id (/x/<id>) */}
      <Route path="/x/:examId" element={<PublicExam />} />
      {/* public — student/teacher self-registration hub (pending admin approval) */}
      <Route path="/register" element={<Register />} />
      {!user ? (
        <>
          {/* signed out: straight to the sign-in form — no public landing page */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </>
      ) : (
        <Route element={<Shell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<RoleGuard path="/dashboard"><Dashboard /></RoleGuard>} />
        <Route path="calendar" element={<RoleGuard path="/calendar"><CalendarPage /></RoleGuard>} />

        {/* Admission & students */}
        <Route path="admissions" element={<RoleGuard path="/admissions"><Admissions /></RoleGuard>} />
        <Route path="students" element={<RoleGuard path="/students"><Students /></RoleGuard>} />
        <Route path="students/new" element={<RoleGuard path="/students/new"><AddStudent /></RoleGuard>} />
        <Route path="students/promotion" element={<RoleGuard path="/students/promotion"><Promotion /></RoleGuard>} />
        <Route path="certificates" element={<RoleGuard path="/certificates"><Certificates /></RoleGuard>} />
        <Route path="scholarships" element={<RoleGuard path="/scholarships"><Scholarships /></RoleGuard>} />
        <Route path="teachers" element={<RoleGuard path="/teachers"><Teachers /></RoleGuard>} />

        {/* Academic */}
        <Route path="classes" element={<RoleGuard path="/classes"><Classes /></RoleGuard>} />
        <Route path="classes/subjects" element={<RoleGuard path="/classes/subjects"><Subjects /></RoleGuard>} />
        <Route path="syllabus" element={<RoleGuard path="/syllabus"><Syllabus /></RoleGuard>} />
        <Route path="attendance" element={<RoleGuard path="/attendance"><Attendance /></RoleGuard>} />
        <Route path="attendance/report" element={<RoleGuard path="/attendance/report"><AttendanceReport /></RoleGuard>} />
        <Route path="routine" element={<RoleGuard path="/routine"><Routine /></RoleGuard>} />
        <Route path="assignments" element={<RoleGuard path="/assignments"><Assignments /></RoleGuard>} />
        <Route path="exam" element={<RoleGuard path="/exam"><ExamSchedule /></RoleGuard>} />
        <Route path="exam/results" element={<RoleGuard path="/exam/results"><Results /></RoleGuard>} />
        <Route path="exam/marks" element={<RoleGuard path="/exam/marks"><MarksEntry /></RoleGuard>} />
        <Route path="exam/publish" element={<RoleGuard path="/exam/publish"><ResultPublish /></RoleGuard>} />
        <Route path="online-exam" element={<RoleGuard path="/online-exam"><OnlineExam /></RoleGuard>} />
        <Route path="online-classes" element={<RoleGuard path="/online-classes"><OnlineClasses /></RoleGuard>} />
        <Route path="library" element={<RoleGuard path="/library"><Library /></RoleGuard>} />
        <Route path="id-cards" element={<RoleGuard path="/id-cards"><IdCards /></RoleGuard>} />

        {/* Finance */}
        <Route path="fees" element={<RoleGuard path="/fees"><FeeCollection /></RoleGuard>} />
        <Route path="fees/invoices" element={<RoleGuard path="/fees/invoices"><Invoices /></RoleGuard>} />
        <Route path="my-payments" element={<RoleGuard path="/my-payments"><MyPayments /></RoleGuard>} />
        <Route path="accounts" element={<RoleGuard path="/accounts"><Accounts /></RoleGuard>} />
        <Route path="accounts/payroll" element={<RoleGuard path="/accounts/payroll"><Payroll /></RoleGuard>} />

        {/* Operations */}
        <Route path="transport" element={<RoleGuard path="/transport"><Transport /></RoleGuard>} />
        <Route path="hostel" element={<RoleGuard path="/hostel"><Hostel /></RoleGuard>} />
        <Route path="meal" element={<RoleGuard path="/meal"><Meal /></RoleGuard>} />
        <Route path="gate" element={<RoleGuard path="/gate"><Gate /></RoleGuard>} />
        <Route path="inventory" element={<RoleGuard path="/inventory"><Inventory /></RoleGuard>} />
        <Route path="leaves" element={<RoleGuard path="/leaves"><Leaves /></RoleGuard>} />
        <Route path="events" element={<RoleGuard path="/events"><Events /></RoleGuard>} />
        <Route path="notices" element={<RoleGuard path="/notices"><Notices /></RoleGuard>} />
        <Route path="messages" element={<RoleGuard path="/messages"><Messages /></RoleGuard>} />
        <Route path="feedback" element={<RoleGuard path="/feedback"><Feedback /></RoleGuard>} />
        <Route path="reports" element={<RoleGuard path="/reports"><Reports /></RoleGuard>} />

        {/* Administration */}
        <Route path="users" element={<RoleGuard path="/users"><Users /></RoleGuard>} />
        <Route path="registration-form" element={<Navigate to="/forms" replace />} />
        <Route path="forms" element={<RoleGuard path="/forms"><FormBuilder /></RoleGuard>} />
        <Route path="alumni" element={<RoleGuard path="/alumni"><Alumni /></RoleGuard>} />
        <Route path="branches" element={<RoleGuard path="/branches"><Branches /></RoleGuard>} />
        <Route path="audit" element={<RoleGuard path="/audit"><AuditLog /></RoleGuard>} />
        <Route path="backup" element={<RoleGuard path="/backup"><Backup /></RoleGuard>} />
        <Route path="notification-settings" element={<RoleGuard path="/notification-settings"><NotificationSettings /></RoleGuard>} />
        <Route path="appearance" element={<RoleGuard path="/appearance"><Appearance /></RoleGuard>} />
        <Route path="settings" element={<RoleGuard path="/settings"><Settings /></RoleGuard>} />
        <Route path="profile" element={<RoleGuard path="/profile"><Profile /></RoleGuard>} />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
      )}
    </Routes>
    </>
  )
}
