import React, { useState } from 'react'
import { useApp } from '../context/AppContext'

export function Badge({ children, tone = 'gray', dot = true }) {
  return (
    <span className={`badge ${tone}`}>
      {dot && <i className="bd" />}
      {children}
    </span>
  )
}

export function Avatar({ name = '', size = 34, tone }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]).join('').toUpperCase()
  const bg = tone || 'linear-gradient(135deg,#2a5298,#4a86d8)'
  return (
    <div className="avatar" style={{ width: size, height: size, background: bg, fontSize: Math.max(10, size / 2.8) }}>
      {initials}
    </div>
  )
}

export function StatusBadge({ status }) {
  const map = {
    Paid: 'green', Active: 'green', Present: 'green', Approved: 'green', Sent: 'green',
    Delivered: 'green', Passed: 'green',
    Due: 'red', Absent: 'red', Inactive: 'red', Failed: 'red', Rejected: 'red',
    Partial: 'amber', Pending: 'amber', Late: 'amber', 'On Leave': 'amber', 'On Hold': 'amber',
  }
  return <Badge tone={map[status] || 'blue'}>{status === 'Due' ? 'Due / বাকি' : status === 'Paid' ? 'Paid / পরিশোধিত' : status === 'Partial' ? 'Partial / আংশিক' : status}</Badge>
}

export function Card({ title, sub, action, children, noBody, style }) {
  return (
    <section className="card" style={style}>
      {(title || action) && (
        <div className="card-h">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <p>{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {noBody ? children : <div className="card-b">{children}</div>}
    </section>
  )
}

export function PageHead({ title, sub, actions }) {
  return (
    <div className="page-head">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="head-actions">{actions}</div>}
    </div>
  )
}

export function Modal({ title, children, footer, onClose, width }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={width ? { maxWidth: width } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="modal-h">
          <h3>{title}</h3>
          <button className="tb-icon-btn" onClick={onClose} aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  )
}

export function Stat({ label, value, icon, tone = '#eaf1ff', color = '#2a5298', delta, deltaDir = 'up' }) {
  return (
    <div className="stat">
      <div className="si" style={{ background: tone, color }}>{icon}</div>
      <div className="stat-body">
        <small>{label}</small>
        <h3>{value}</h3>
        {delta && (
          <span className={`delta ${deltaDir === 'up' ? 'up' : 'down'}`}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={deltaDir === 'up' ? 'M12 19V5 M6 11l6-6 6 6' : 'M12 5v14 M6 13l6 6 6-6'} />
            </svg>
            {delta}
          </span>
        )}
      </div>
    </div>
  )
}

export function LineChart({ data = [], height = 170, color = '#2a5298', fill = 'rgba(42,82,152,0.14)', suffix = '' }) {
  if (!data.length) return <div className="empty" style={{ padding: 18 }}>কোনো ডেটা নেই</div>
  const w = 520, h = height, pad = 26
  const vals = data.map((d) => Number(d.v) || 0)
  const max = Math.max(...vals, 1) * 1.12
  const min = Math.min(...vals, 0) * 0.85
  const px = (i) => pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1)
  const py = (v) => h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2)
  const pts = data.map((d, i) => `${px(i)},${py(d.v)}`).join(' ')
  const area = `${pad},${h - pad} ${pts} ${w - pad},${h - pad}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} />
          <stop offset="100%" stopColor="rgba(42,82,152,0)" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={pad + g * ((h - pad * 2) / 3)} y2={pad + g * ((h - pad * 2) / 3)} stroke="#eef2f8" strokeWidth="1" />
      ))}
      <polygon points={area} fill="url(#lg)" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <g key={d.m}>
          <circle cx={px(i)} cy={py(d.v)} r="4" fill="#fff" stroke={color} strokeWidth="2.4">
            <title>{`${d.m}: ${d.v}${suffix}`}</title>
          </circle>
          <text x={px(i)} y={h - 5} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize="11" fill="#6b7a94">{d.m}</text>
        </g>
      ))}
    </svg>
  )
}

export function Bars({ data = [], format = (v) => v, colorA = '#3a68b8', colorB = '#1e3c72' }) {
  if (!data.length) return <div className="empty" style={{ padding: 18 }}>কোনো ডেটা নেই</div>
  const max = Math.max(1, ...data.map((d) => Number(d.v) || 0))
  return (
    <div className="bars">
      {data.map((d) => (
        <div className="bar-col" key={d.m}>
          <div className="b" style={{ height: `${(d.v / max) * 100}%`, background: `linear-gradient(180deg, ${colorA}, ${colorB})` }}>
            <span>{format(d.v)}</span>
          </div>
          <div className="lbl">{d.m}</div>
        </div>
      ))}
    </div>
  )
}

export function Donut({ segments, size = 150, centerLabel, centerValue, format = (v) => v }) {
  const total = segments.reduce((a, s) => a + s.v, 0) || 1
  let acc = 0
  const r = 56, c = 2 * Math.PI * r
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="16" />
        {segments.map((s) => {
          const len = (s.v / total) * c
          const el = (
            <circle
              key={s.label} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="16"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc}
              transform="rotate(-90 70 70)" strokeLinecap="butt"
            />
          )
          acc += len
          return el
        })}
        {centerValue && (
          <>
            <text x="70" y="68" textAnchor="middle" fontSize="19" fontWeight="700" fill="currentColor">{centerValue}</text>
            <text x="70" y="85" textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity="0.62">{centerLabel}</text>
          </>
        )}
      </svg>
      <div className="donut-legend">
        {segments.map((s) => (
          <div className="row" key={s.label}>
            <i style={{ width: 9, height: 9, borderRadius: 3, background: s.color, display: 'inline-block' }} />
            <span>{s.label}</span>
            <b>{format(s.v)}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Progress({ value, tone }) {
  return (
    <div className="progress">
      <i style={{ width: `${Math.min(100, value)}%`, background: tone }} />
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="searchbox">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8fa0b8" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" /></svg>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

export function Toasts() {
  const { toasts } = useApp()
  if (!toasts.length) return null
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span style={{ color: t.type === 'error' ? '#ff9d9d' : '#8ff0b0', display: 'grid' }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d={t.type === 'error' ? 'M6 6l12 12M18 6L6 18' : 'M4 12l6 6L20 6'} /></svg>
          </span>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

export function useFilter(rows, keys, q) {
  const [extra, setExtra] = useState(null)
  const term = (q || '').trim().toLowerCase()
  const filtered = term ? rows.filter((r) => keys.some((k) => String(r[k] || '').toLowerCase().includes(term))) : rows
  return { filtered, extra, setExtra }
}
