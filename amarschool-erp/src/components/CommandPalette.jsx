import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { flatNav } from '../nav'
import Icon from '../components/icons'
import { useData } from '../context/DataContext'

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, user, theme, toggleTheme } = useApp()
  const [q, setQ] = React.useState('')
  const [idx, setIdx] = React.useState(0)
  const nav = useNavigate()
  const { db } = useData()
  const inputRef = React.useRef(null)

  React.useEffect(() => {
    if (paletteOpen) {
      setQ('')
      setIdx(0)
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [paletteOpen])

  if (!paletteOpen || !user) return null

  const term = q.trim().toLowerCase()
  const pages = flatNav(user.role)
    .filter((p) => !term || (p.label + ' ' + p.group).toLowerCase().includes(term))
    .slice(0, 6)
  const studentHits = term
    ? db.students.filter((s) => (s.name + ' ' + s.id).toLowerCase().includes(term)).slice(0, 4)
    : []
  const noticeHits = term
    ? db.notices.filter((n) => String(n.title || n.titleBn || '').toLowerCase().includes(term)).slice(0, 2)
    : []

  const items = [
    ...pages.map((p) => ({ kind: 'Page', label: p.label, sub: p.group, icon: 'chevron', run: () => nav(p.path) })),
    ...studentHits.map((s) => ({ kind: 'Student', label: s.name, sub: `${s.cls} (${s.sec}) · ${s.id}`, icon: 'students', run: () => nav('/students') })),
    ...noticeHits.map((n) => ({ kind: 'Notice', label: n.titleBn, sub: `${n.date} · ${n.by}`, icon: 'notice', run: () => nav('/notices') })),
    { kind: 'Action', label: theme === 'light' ? 'Dark mode চালু করুন' : 'Light mode চালু করুন', sub: 'Appearance', icon: 'palette', run: toggleTheme },
  ]

  const go = (it) => { it.run(); setPaletteOpen(false) }

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => (i + 1) % items.length) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => (i - 1 + items.length) % items.length) }
    if (e.key === 'Enter' && items[idx]) go(items[idx])
  }

  return (
    <div className="modal-backdrop" onClick={() => setPaletteOpen(false)} style={{ alignItems: 'flex-start', paddingTop: '10vh' }}>
      <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '13px 16px', borderBottom: '1px solid var(--line)' }}>
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0) }}
            onKeyDown={onKey}
            placeholder="পেজ, শিক্ষার্থী বা নোটিশ খুঁজুন…"
            style={{ border: 0, outline: 0, background: 'transparent', fontSize: 14.5, width: '100%', color: 'var(--text)', fontFamily: 'inherit' }}
          />
          <span className="badge gray" style={{ fontSize: 10.5 }}>ESC</span>
        </div>
        <div style={{ maxHeight: 380, overflowY: 'auto', padding: 6 }}>
          {items.length === 0 && <div className="empty">কিছু পাওয়া যায়নি</div>}
          {items.map((it, i) => (
            <button
              key={it.kind + it.label + i}
              onMouseEnter={() => setIdx(i)}
              onClick={() => go(it)}
              style={{
                display: 'flex', alignItems: 'center', gap: 11, width: '100%', textAlign: 'left',
                border: 0, borderRadius: 10, padding: '10px 12px', cursor: 'pointer',
                background: i === idx ? 'var(--blue-soft)' : 'transparent', color: 'var(--text)',
              }}
            >
              <span style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', flex: '0 0 28px' }}>
                <Icon name={it.icon} size={14} />
              </span>
              <span style={{ flex: 1 }}>
                <b style={{ fontSize: 13, display: 'block' }}>{it.label}</b>
                <span className="hint">{it.sub}</span>
              </span>
              <span className="badge gray" style={{ fontSize: 10 }}>{it.kind}</span>
            </button>
          ))}
        </div>
        <div className="modal-f" style={{ justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)' }}>
          <span>↑ ↓ navigate · Enter open</span>
          <span>Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  )
}
