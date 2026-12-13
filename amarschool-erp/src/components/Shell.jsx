import React, { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate, NavLink } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { logPush } from '../lib/firebase'
import {
  enablePush, localNotify, registerServiceWorker, subscribeRealtime,
} from '../lib/push'
import { navFor, roleLabel } from '../nav'
import { Logo } from './icons'
import CommandPalette from './CommandPalette'
import { Avatar, Modal, Toasts } from './ui'
import { useData } from '../context/DataContext'

const I = ({ d, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)
const ICONS = {
  dashboard: 'M3 10.5 12 3l9 7.5V21H3z M9 21v-7h6v7',
  students: 'M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87',
  teacher: 'M3 7h18v13H3z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  classes: 'M4 4h16v16H4z M4 9h16 M9 9v11',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  check: 'M4 12l6 6L20 6',
  doc: 'M6 3h9l4 4v14H6z M14 3v5h5',
  exam: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h4',
  library: 'M4 4h4v16H4z M10 4h4v16h-4z M17 5l3 15-3 .6',
  money: 'M2 7h20v11H2z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  wallet: 'M3 7h16v12H3z M3 7l2-3h12l2 3 M16 12h3',
  bus: 'M3 6h18v10H3z M7 20v-2 M17 20v-2',
  home: 'M3 10.5 12 3l9 7.5V21H3z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2',
  notice: 'M4 4h16v12H8l-4 4z M8 9h8',
  message: 'M21 12a8 8 0 1 1-3.5-6.6L21 4l-1 4.5A8 8 0 0 1 21 12 M3 21l1.5-3',
  report: 'M9 3h6v4H9z M5 7h14v14H5z M9 12h6 M9 16h6',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M22 11h-6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z',
  plus: 'M12 5v14 M5 12h14',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8 M10 21a2 2 0 0 0 4 0',
  send: 'M22 2 11 13 M22 2l-7 20-4-9-9-4z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16 M21 21l-4.3-4.3',
  logout: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4 M10 17l5-5-5-5 M15 12H3',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  chevron: 'M9 6l6 6-6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
}

export default function Shell() {
  const { user, logout, theme, toggleTheme, setPaletteOpen, toast } = useApp()
  const [pushState, setPushState] = useState(() => {
    try { return localStorage.getItem('sspoint_push') || 'off' } catch { return 'off' }
  })
  const [feed, setFeed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sspoint_feed') || '[]') } catch { return [] }
  })
  const [unread, setUnread] = useState(0)
  const [composing, setComposing] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)

  /* realtime: instant notification into bell + browser popup */
  useEffect(() => {
    if (!user) return
    const off = subscribeRealtime((msg) => {
      setFeed((f) => {
        const next = [{ ...msg, receivedAt: Date.now() }, ...f].slice(0, 30)
        try { localStorage.setItem('sspoint_feed', JSON.stringify(next)) } catch { /* quota */ }
        return next
      })
      setUnread((u) => u + 1)
      localNotify(msg.title, msg.body, msg.url)
    })
    return off
  }, [user])

  useEffect(() => {
    registerServiceWorker()
  }, [])

  const togglePush = async () => {
    setPushBusy(true)
    try {
      await enablePush()
      setPushState('on')
      localStorage.setItem('sspoint_push', 'on')
      toast('Instant + background push চালু হয়েছে ✓')
    } catch (e) {
      setPushState('off')
      localStorage.setItem('sspoint_push', 'off')
      toast(String(e.message || e), 'error')
    } finally { setPushBusy(false) }
  }
  const { db } = useData()
  const school = db.settings
  const notices = db.notices
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState({})
  const [showBell, setShowBell] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const sections = navFor(user.role)

  const findTitle = () => {
    for (const s of sections) {
      for (const it of s.items) {
        if (it.path && location.pathname === it.path) return { group: s.caption, label: it.label }
        if (it.children) {
          const c = it.children.find((x) => x.path === location.pathname)
          if (c) return { group: it.label, label: c.label }
        }
      }
    }
    return { group: 'Home', label: 'Dashboard' }
  }
  const crumb = findTitle()

  const role = user.role
  const tabs = [
    { label: 'Home', icon: ICONS.dashboard, path: '/dashboard' },
    { label: role === 'admin' ? 'Students' : 'Routine', icon: role === 'admin' ? ICONS.students : ICONS.calendar, path: role === 'admin' ? '/students' : '/routine' },
    { label: 'Fees', icon: ICONS.money, path: '/fees' },
    { label: 'Notices', icon: ICONS.notice, path: '/notices' },
  ]

  return (
    <div className="shell">
      <div className={`sb-backdrop ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sb-brand">
          <Logo size={38} />
          <div>
            <b>{school.name || 'SSPoint ERP'}</b>
            <span>{school.tagline || 'School & College Management'}</span>
          </div>
        </div>
        <div className="sb-scroll">
          {sections.map((sec) => (
            <div key={sec.caption}>
              <div className="sb-caption">{sec.caption}</div>
              {sec.items.map((it) => {
                const active = location.pathname === it.path || (it.children || []).some((c) => c.path === location.pathname)
                const isOpen = expanded[it.label] ?? active
                if (!it.children) {
                  return (
                    <NavLink
                      key={it.label}
                      to={it.path}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) => `nav-item ${isActive || active ? 'active' : ''}`}
                    >
                      <I d={ICONS[it.icon]} />
                      <span>{it.label}</span>
                    </NavLink>
                  )
                }
                return (
                  <div key={it.label}>
                    <button className={`nav-item ${active ? 'active' : ''}`} onClick={() => setExpanded((e) => ({ ...e, [it.label]: !isOpen }))}>
                      <I d={ICONS[it.icon]} />
                      <span>{it.label}</span>
                      <span className={`chev ${isOpen ? 'open' : ''}`}><I d={ICONS.chevron} size={13} /></span>
                    </button>
                    {isOpen && (
                      <div className="nav-sub">
                        {it.children.map((c) => (
                          <NavLink key={c.path + c.label} to={c.path} onClick={() => setOpen(false)} className={({ isActive }) => (isActive ? 'active' : '')} end>
                            {c.label}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <div className="sb-user">
          <Avatar name={user.name} size={34} />
          <div>
            <b>{user.name}</b>
            <span>{roleLabel[user.role]}</span>
          </div>
          <button onClick={() => { logout(); navigate('/login') }} title="Log out">
            <I d={ICONS.logout} size={16} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="tb-icon-btn mobile-only" onClick={() => setOpen(true)}><I d={ICONS.menu} /></button>
          <div className="crumb">
            <div>{crumb.group}</div>
            <b>{crumb.label}</b>
          </div>
          <div className="tb-right">
            <button
              className="tb-search"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search"
            >
              <I d={ICONS.search} size={15} />
              <span>Search…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="session-tag">Session {school.session}</span>
            <button className="tb-icon-btn" onClick={toggleTheme} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
              <I d={theme === 'light' ? 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' : 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10 M12 1v3 M12 20v3 M4.2 4.2l2.1 2.1 M17.7 17.7l2.1 2.1 M1 12h3 M20 12h3 M4.2 19.8l2.1-2.1 M17.7 6.3l2.1-2.1'} />
            </button>
            <div style={{ position: 'relative' }}>
              <button className="tb-icon-btn" onClick={() => setShowBell((s) => !s)}>
                <I d={ICONS.bell} />
                <i className="tb-dot" />
              </button>
              {showBell && (
                <div className="card bell-panel">
                  <div className="card-h" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: 13.5 }}>Notifications</h3>
                    <span className="hint">{feed.length} live · {notices.length} notices</span>
                  </div>
                  <div style={{ padding: '10px 16px', borderBottom: '1px solid #f1f4f9', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button className="btn sm" onClick={togglePush} disabled={pushBusy}>
                      {pushState === 'on' ? '🔔 Push চালু' : '🔕 Push চালু করুন'}
                    </button>
                    <span className="hint">{pushState === 'on' ? 'background push active' : 'permission needed'}</span>
                  </div>
                  <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {feed.slice(0, 8).map((m) => (
                      <div key={m.id || m.receivedAt} style={{ padding: '10px 16px', borderBottom: '1px solid #f1f4f9' }}
                        onClick={() => { navigate(m.url || '/dashboard'); setShowBell(false) }}>
                        <div style={{ fontSize: 12.8, fontWeight: 600 }}>{m.title}</div>
                        <div className="hint" style={{ marginTop: 3 }}>{m.body}</div>
                      </div>
                    ))}
                    {!feed.length && notices.slice(0, 4).map((n) => (
                      <div key={n.id} style={{ padding: '11px 16px', borderBottom: '1px solid #f1f4f9' }}>
                        <div style={{ fontSize: 12.8, fontWeight: 600 }}>{n.titleBn || n.title}</div>
                        <div className="hint" style={{ marginTop: 3 }}>{n.date} · {n.by}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ padding: 10 }}>
                    <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { setComposing(true); setShowBell(false) }}>
                      <I d={ICONS.send} size={14} /> Push পাঠান
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="tb-user" onClick={() => navigate('/profile')}>
              <Avatar name={user.name} size={30} />
              <div>
                <b>{user.name}</b>
                <span>{user.designation}</span>
              </div>
            </div>
          </div>
        </header>
        <div className="content">
          <Outlet />
        </div>
        <nav className="tabbar">
          {tabs.map((t) => (
            <NavLink key={t.path} to={t.path} className={({ isActive }) => (isActive ? 'active' : '')}>
              <I d={t.icon} size={21} />
              <span>{t.label}</span>
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className={open ? 'active' : ''}>
            <I d={ICONS.menu} size={21} />
            <span>Menu</span>
          </button>
        </nav>
      </div>
      {composing && <PushComposer onClose={() => setComposing(false)} />}
      <Toasts />
      <CommandPalette />
    </div>
  )
}


/* ── Push composer — saves the message to Firestore and shows it in-app ── */
function PushComposer({ onClose }) {
  const { toast } = useApp()
  const [form, setForm] = useState({ title: '', body: '', url: '/dashboard', audience: 'all' })
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (!form.title.trim()) { toast('শিরোনাম দিন', 'error'); return }
    setBusy(true)
    try {
      await logPush({ title: form.title, body: form.body, url: form.url || '/' })
      toast('পাঠানো হয়েছে · নোটিফিকেশন সেভ হয়েছে')
      onClose()
    } catch (e) {
      toast(String(e.message || e), 'error')
    } finally { setBusy(false) }
  }
  return (
    <Modal
      title="ইনস্ট্যান্ট পুশ নোটিফিকেশন"
      onClose={onClose}
      width={520}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={send} disabled={busy}>
            {busy ? 'পাঠানো হচ্ছে…' : 'Send now'}
          </button>
        </>
      }
    >
      <div className="field">
        <label>Title</label>
        <input className="inp" style={{ width: '100%' }} value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="আগামীকাল বিদ্যালয় বন্ধ" />
      </div>
      <div className="field">
        <label>Message</label>
        <textarea className="inp" rows={3} style={{ width: '100%' }} value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="field">
          <label>Open page</label>
          <select className="sel" style={{ width: '100%' }} value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}>
            {['/dashboard', '/notices', '/fees', '/exam/results', '/attendance'].map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Audience</label>
          <select className="sel" style={{ width: '100%' }} value={form.audience}
            onChange={(e) => setForm({ ...form, audience: e.target.value })}>
            {['all', 'guardians', 'teachers', 'students'].map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
      </div>
      <div className="hint">Firestore-এ সেভ হয় → সব ডিভাইসে দেখা যায়।</div>
    </Modal>
  )
}
