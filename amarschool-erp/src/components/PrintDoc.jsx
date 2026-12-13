import React from 'react'
import { Logo } from './icons'

/* ─────────────────────────────────────────────────────────────
   Print document primitives — shared by every print point.
   Only `.pd-*` classes (no inline colors) so the app's night-mode
   inline-color patcher cannot repaint the printed sheet.
   ───────────────────────────────────────────────────────────── */

/* the shared A4 frame: letterhead → title → body → footer */
export function PrintDoc({ db, title, meta, children, footerNote, compact = false }) {
  const s = db?.settings || {}
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  return (
    <div className={`pd-page${compact ? ' compact' : ''}`}>
      <header className="pd-head">
        <Logo size={40} />
        <div className="pd-head-t">
          <b>{s.name || 'School'}</b>
          <span>{s.address || ''}{s.eiin ? ` · EIIN ${s.eiin}` : ''}</span>
        </div>
        <div className="pd-head-r">
          <b>Session {s.session || '—'}</b>
          <span>{today}</span>
        </div>
      </header>
      <div className="pd-title">
        <h1>{title}</h1>
        {meta && <span>{meta}</span>}
      </div>
      <div className="pd-body">{children}</div>
      <footer className="pd-foot">
        <span>{footerNote || 'SSPoint ERP — সিস্টেম-জেনারেটেড ডকুমেন্ট'}</span>
        <span>{today}</span>
      </footer>
    </div>
  )
}

/* data table: head = [..], rows = [[..]] (cells may be string or JSX) */
export function PrintTable({ head, rows, align = [], foot }) {
  return (
    <table className="pd-table">
      <thead>
        <tr>{head.map((h, i) => <th key={i} style={{ textAlign: align[i] || 'left' }}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri}>{r.map((c, ci) => <td key={ci} style={{ textAlign: align[ci] || 'left' }}>{c}</td>)}</tr>
        ))}
      </tbody>
      {foot && (
        <tfoot>
          <tr>{foot.map((c, i) => <td key={i} style={{ textAlign: align[i] || 'left', fontWeight: 700 }}>{c}</td>)}</tr>
        </tfoot>
      )}
    </table>
  )
}

/* label-value pairs — receipts, payslips, profiles */
export function PrintKV({ pairs }) {
  return (
    <table className="pd-kv"><tbody>
      {pairs.map(([k, v], i) => <tr key={i}><th>{k}</th><td>{v}</td></tr>)}
    </tbody></table>
  )
}
