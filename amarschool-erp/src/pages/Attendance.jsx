import React, { useState } from 'react'
import { PageHead, Card, Badge, Avatar, Progress } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { LineChart } from '../components/ui'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export default function Attendance() {
  const { toast } = useApp()
  const { db, saveAttendance, attendanceToday, attendanceTrend } = useData()
  const [clsLabel, setClsLabel] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const clsName = clsLabel.replace(/ \(.*\)$/, '')
  const roster = db.students.filter((s) => s.cls === clsName)
  const saved = db.attendance.filter((a) => a.cls === clsLabel && a.date === date)
  const [rows, setRows] = useState([])

  // pick the first available class-section once the roster hydrates
  React.useEffect(() => {
    if (!clsLabel && db.students[0]) setClsLabel(`${db.students[0].cls} (${db.students[0].sec})`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.students])

  // keep the register in sync with the selected class / date / roster
  React.useEffect(() => {
    const next = roster.map((s) => {
      const hit = saved.find((a) => a.name === s.name)
      return { roll: s.roll, name: s.name, status: hit ? hit.status : 'Present' }
    })
    setRows(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clsLabel, date, roster.length, saved.length])

  const counts = rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {})
  const setAll = (st) => setRows((rs) => rs.map((r) => ({ ...r, status: st })))

  return (
    <>
      <PageHead
        title="উপস্থিতি / Take Attendance"
        sub="ডিজিটাল হাজিরা — সেভ করলে অভিভাবককে অটো এসএমএস যাবে"
        actions={
          <>
            <button className="btn" onClick={() => setAll('Present')}><Icon name="check" size={15} /> Mark All Present</button>
            <button className="btn primary" onClick={() => {
              if (!rows.length) { toast('এই শ্রেণিতে কোনো শিক্ষার্থী নেই', 'error'); return }
              const res = saveAttendance(clsLabel, date, rows)
              toast(`হাজিরা সেভ হয়েছে — ${res.p} present, ${res.ab} absent · অভিভাবকদের SMS পাঠানো হয়েছে`)
            }}>
              <Icon name="save" size={15} /> Save Attendance
            </button>
          </>
        }
      />

      <div className="grid-2" style={{ gridTemplateColumns: '1.7fr 1fr' }}>
        <Card
          title={`${clsLabel} — ${date}`}
          sub={`${rows.length} জন শিক্ষার্থী · ${saved.length ? 'সেভ করা আছে' : 'এখনো সেভ হয়নি'}`}
          noBody
        >
          <div className="card-h" style={{ gap: 10, flexWrap: 'wrap' }}>
            <select className="sel" value={clsLabel} onChange={(e) => setClsLabel(e.target.value)}>
              {[...new Set(db.students.map((s) => `${s.cls} (${s.sec})`))].map((c) => <option key={c}>{c}</option>)}
            </select>
            <input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 7 }}>
              <Badge tone="green">P {counts.Present || 0}</Badge>
              <Badge tone="amber">L {counts.Late || 0}</Badge>
              <Badge tone="red">A {counts.Absent || 0}</Badge>
            </div>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Roll</th><th>Name</th><th style={{ textAlign: 'right' }}>Status</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.name} className="att-row">
                    <td>{String(r.roll).padStart(2, '0')}</td>
                    <td><div className="person"><Avatar name={r.name} size={26} /><b>{r.name}</b></div></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        {['Present', 'Late', 'Absent'].map((st) => (
                          <button
                            key={st}
                            className="btn sm"
                            title={st}
                            style={r.status === st ? {
                              background: st === 'Present' ? '#16a34a' : st === 'Late' ? '#d97706' : '#dc2626',
                              color: '#fff', borderColor: 'transparent',
                            } : undefined}
                            onClick={() => setRows((rs) => rs.map((x, xi) => (xi === i ? { ...x, status: st } : x)))}
                          >
                            {st[0]}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="stack">
          <Card title="আজকের সারসংক্ষেপ" sub="Class-wise attendance">
            <div style={{ display: 'grid', gap: 12 }}>
              {attendanceToday.length === 0 && <div className="empty">হাজিরা সেভ করলে এখানে দেখা যাবে</div>}
              {attendanceToday.map((a) => (
                <div key={a.cls}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.6, marginBottom: 5 }}>
                    <b>{a.cls}</b>
                    <span className="hint">{a.saved ? `${a.present}/${a.total}` : `০/${a.total} — সেভ হয়নি`}</span>
                  </div>
                  <Progress value={a.total ? (a.present / a.total) * 100 : 0} />
                </div>
              ))}
            </div>
          </Card>
          <Card title="মাসিক ট্রেন্ড" sub="Average attendance %">
            {attendanceTrend.length ? (
              <LineChart data={attendanceTrend} height={140} color="#16a34a" fill="rgba(22,163,74,0.14)" />
            ) : (
              <div className="empty">এখনো কোনো হাজিরা রেকর্ড নেই</div>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}

export function AttendanceReport() {
  const { db } = useData()
  const print = usePrint()
  const now = new Date()
  const [month, setMonth] = useState(`${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`)
  const [clsName, setClsName] = useState('')
  React.useEffect(() => {
    if (!clsName && db.classes[0]) setClsName(db.classes[0].name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.classes])
  const rows = db.students.filter((s) => s.cls === clsName)
  /* the register is read from what was actually saved (db.attendance rows), never generated */
  const monthIdx = MONTH_NAMES.indexOf(month.split(' ')[0])
  const yearNum = Number(month.split(' ')[1]) || now.getFullYear()
  const monthDays = monthIdx >= 0 ? new Date(yearNum, monthIdx + 1, 0).getDate() : 31
  const days = Array.from({ length: monthDays }, (_, i) => i + 1)
  const monthOptions = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` })
  const register = (db.attendance || []).filter((r) => {
    const d = new Date(r.date)
    return !Number.isNaN(d.getTime()) && d.getMonth() === monthIdx && d.getFullYear() === yearNum
    && (r.cls === clsName || String(r.cls || '').startsWith(clsName))
  })
  const byDate = new Map(register.map((r) => [String(r.date).slice(0, 10), r]))
  const mark = (studentId, d) => {
    const key = `${yearNum}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const hit = byDate.get(key)
    if (!hit) return '–'
    const st = hit.status ?? hit.rows?.find((x) => x.id === studentId || x.name === studentId)?.status
    if (!st) return '–'
    return st === 'Present' ? 'P' : st === 'Absent' ? 'A' : st === 'Late' ? 'L' : '–'
  }
  const pct = (studentId) => {
    const vals = days.map((d) => mark(studentId, d)).filter((v) => v === 'P' || v === 'A' || v === 'L')
    if (!vals.length) return null
    return Math.round((vals.filter((v) => v === 'P' || v === 'L').length / vals.length) * 100)
  }
  return (
    <>
      <PageHead
        title="উপস্থিতি রিপোর্ট / Attendance Report"
        sub={`মাসিক রেজিস্টার — ${clsName}`}
        actions={
          <>
            <select className="sel" value={clsName} onChange={(e) => setClsName(e.target.value)}>
              {[...new Set(db.students.map((s) => s.cls))].map((c) => <option key={c}>{c}</option>)}
            </select>
            <select className="sel" value={month} onChange={(e) => setMonth(e.target.value)}>
              {monthOptions.map((m) => <option key={m}>{m}</option>)}
            </select>
            <button className="btn" onClick={() => print(<AttendanceRegisterDoc db={db} clsName={clsName} month={month} rows={rows} days={days} mark={mark} pct={pct} />, 'উপস্থিতি রেজিস্টার / Attendance Register')}><Icon name="print" size={15} /> Print</button>
          </>
        }
      />
      <Card noBody>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Roll</th><th>Name</th>
                {days.map((d) => <th key={d} style={{ padding: '8px 5px', textAlign: 'center' }}>{d}</th>)}
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>{String(s.roll).padStart(2, '0')}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{s.name}</td>
                  {days.map((d) => {
                    const v = mark(s.id, d)
                    return (
                      <td key={d} style={{ textAlign: 'center', padding: '9px 5px' }}>
                        <span style={{
                          display: 'inline-grid', placeItems: 'center', width: 20, height: 20, borderRadius: 5,
                          fontSize: 10.5, fontWeight: 700,
                          background: v === 'P' ? '#e8f7ee' : v === 'A' ? '#fdecec' : v === 'L' ? '#fdf3e3' : '#f4f6fa',
                          color: v === 'P' ? 'var(--green)' : v === 'A' ? 'var(--red)' : v === 'L' ? 'var(--amber)' : 'var(--muted)',
                        }}>{v}</span>
                      </td>
                    )
                  })}
                  <td>{(() => { const p = pct(s.id); return p === null ? <span className="hint">—</span> : <Badge tone={p >= 90 ? 'green' : p >= 80 ? 'amber' : 'red'}>{p}%</Badge> })()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '12px 16px', display: 'flex', gap: 16, fontSize: 12 }} className="legend">
          <span><i style={{ background: '#16a34a' }} />P = Present</span>
          <span><i style={{ background: '#d97706' }} />L = Late</span>
          <span><i style={{ background: '#dc2626' }} />A = Absent</span>
          <span><i style={{ background: 'var(--line)' }} />– = Holiday / Future</span>
        </div>
      </Card>
    </>
  )
}

/* ── print document ────────────────────────────────────────── */
function AttendanceRegisterDoc({ db, clsName, month, rows, days, mark, pct }) {
  return (
    <PrintDoc db={db} title="উপস্থিতি রেজিস্টার / Attendance Register" meta={`${clsName} · ${month}`}>
      <PrintTable
        head={['Roll', 'Name', ...days.map(String), '%']}
        align={['left', 'left', ...days.map(() => 'center'), 'center']}
        rows={rows.map((s) => [
          String(s.roll).padStart(2, '0'),
          s.name,
          ...days.map((d) => mark(s.id, d)),
          pct(s.id) === null ? '—' : `${pct(s.id)}%`,
        ])}
      />
      <p className="pd-note pd-mt">P = Present · L = Late · A = Absent · – = Holiday/Future</p>
    </PrintDoc>
  )
}
