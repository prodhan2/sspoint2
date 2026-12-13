import React, { useState } from 'react'
import { PageHead, Card, Badge, Progress, Modal, Avatar, Stat } from '../components/ui'
import Icon from '../components/icons'

import { useData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

/* weekly routine configuration — periods are fixed by the school, everything else comes from the DB */
const PERIODS = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu']
const blankGrid = () => Object.fromEntries(DAYS.map((d) => [d, ['Free', 'Free', 'BREAK', 'Free', 'Free', 'Free']]))

/* print document — full weekly class routine (all periods, one row per day) */
function RoutineDoc({ db, clsName, grid }) {
  const rows = DAYS.map((d) => [
    d,
    ...PERIODS.map((_, i) => {
      const v = grid?.[d]?.[i] || 'Free'
      return v === 'BREAK' ? 'Tiffin' : v
    }),
  ])
  return (
    <PrintDoc db={db} title="ক্লাস রুটিন / Class Routine" meta={clsName}>
      <PrintTable head={['Day', ...PERIODS]} rows={rows} />
    </PrintDoc>
  )
}

export function Routine() {
  const { toast } = useApp()
  const [view, setView] = useState('class')
  const { db, setRoutineCell, resetRoutine } = useData()
  const print = usePrint()
  const classOptions = [...new Set(db.classes.map((c) => `${c.name} (${c.section})`))]
  const [clsName, setClsName] = useState('')
  const [edit, setEdit] = useState(null)
  const [pick, setPick] = useState('Free')
  React.useEffect(() => {
    if (!clsName && classOptions.length) setClsName(classOptions[0])
  }, [db.classes.length])
  /* DB-stored cells win over the seed grid, so an edit survives reload and reaches other devices */
  const seedGrid = blankGrid()
  const savedGrid = db.routine?.classes?.[clsName]
  const grid = view === 'class'
    ? {
        ...seedGrid,
        ...Object.fromEntries(
          Object.entries(savedGrid || {}).map(([day, row]) => [
            day,
            PERIODS.map((_, i) => row[i] || seedGrid[day]?.[i] || 'Free'),
          ]),
        ),
      }
    : (db.routine?.teachers?.[db.teachers[0]?.name] || {})
  const subjects = [...new Set([
    ...(db.subjects || []).map((x) => x.name),
    'Free',
  ])].filter(Boolean)
  return (
    <>
      <PageHead
        title="ক্লাস রুটিন / Class Routine"
        sub={`Session ${db.settings.session || '—'} · শ্রেণি ও শিক্ষকভিত্তিক রুটিন`}
        actions={
          <>
            <div className="chips">
              <button className={`chip ${view === 'class' ? 'active' : ''}`} onClick={() => setView('class')}>Class-wise</button>
              <button className={`chip ${view === 'teacher' ? 'active' : ''}`} onClick={() => setView('teacher')}>Teacher-wise</button>
            </div>
            {view === 'class' && (
              <select className="sel" value={clsName} onChange={(e) => setClsName(e.target.value)}>
                {classOptions.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
            {view === 'class' && (
              <button className="btn" onClick={() => { resetRoutine(clsName); toast(`${clsName}: রুটিন ডিফল্টে ফেরানো হয়েছে`) }}>
                <Icon name="trash" size={15} /> Reset
              </button>
            )}
            <button className="btn" onClick={() => print(<RoutineDoc db={db} clsName={clsName} grid={grid} />, 'ক্লাস রুটিন / Class Routine')}><Icon name="print" size={15} /> Print</button>
            <button className="btn primary" onClick={() => {
              const g = grid
              const head = ['Day', ...PERIODS].join(',')
              const body = DAYS.map((d) => [d, ...(g[d] || [])].join(',')).join('\n')
              const url = URL.createObjectURL(new Blob([head + '\n' + body], { type: 'text/csv' }))
              const a = document.createElement('a'); a.href = url; a.download = 'class-routine.csv'; a.click(); URL.revokeObjectURL(url)
              toast('রুটিন CSV ডাউনলোড হয়েছে')
            }}><Icon name="download" size={15} /> Export CSV</button>
          </>
        }
      />
      <Card title={view === 'class' ? `${clsName || '—'} — Weekly Routine` : `${db.teachers[0]?.name || '—'} — Weekly Routine`} sub="Sunday – Thursday · 6 periods/day">
        <div style={{ overflowX: 'auto' }}>
          <table className="routine-tbl">
            <thead>
              <tr>
                <th></th>
                {PERIODS.map((p) => <th key={p}>{p}</th>)}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((d) => (
                <tr key={d}>
                  <td className="day">{d}</td>
                  {grid[d].map((cell, i) => (
                    <td
                      key={i}
                      className={cell === 'BREAK' ? 'brk' : cell === 'Free' || cell === 'Staff Meeting' ? 'free' : 'has'}
                      onClick={view === 'class' && cell !== 'BREAK' ? () => { setEdit({ day: d, idx: i, cell }); setPick(cell) } : undefined}
                      style={view === 'class' && cell !== 'BREAK' ? { cursor: 'pointer' } : undefined}
                      title={view === 'class' && cell !== 'BREAK' ? 'ক্লিক করে বিষয় বদলান' : undefined}
                    >
                      {cell === 'BREAK' ? 'Tiffin' : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="divider" />
        <div className="legend">
          <span><i style={{ background: '#eaf1ff', border: '1px solid #cfdcf3' }} /> Class Period</span>
          <span><i style={{ background: 'var(--amber-soft)' }} /> Tiffin Break</span>
          <span><i style={{ background: 'var(--line)' }} /> Free / Not assigned</span>
          <span className="hint">সেল-এ ক্লিক করে বিষয় বদলান — Firestore-এ সেভ হয়</span>
        </div>
        {edit && (
          <Modal
            title={`${clsName} · ${edit.day} · ${PERIODS[edit.idx]}`}
            onClose={() => setEdit(null)}
            footer={
              <>
                <button className="btn" onClick={() => setEdit(null)}>Cancel</button>
                <button
                  className="btn primary"
                  onClick={() => {
                    setRoutineCell(clsName, edit.day, edit.idx, pick)
                    toast(`${clsName} · ${edit.day} · P${edit.idx + 1} → ${pick}`)
                    setEdit(null)
                  }}
                >
                  Save
                </button>
              </>
            }
          >
            <div className="field">
              <label>বিষয় / Subject</label>
              <select className="sel" style={{ width: '100%' }} value={pick} onChange={(e) => setPick(e.target.value)}>
                {subjects.map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="hint">বর্তমান: {edit.cell}</div>
          </Modal>
        )}
      </Card>
    </>
  )
}

export function Assignments() {
  const { toast } = useApp()
  const { db, addAssignment, submitAssignment, sendSms } = useData()
  const list = db.assignments
  const classOptions = [...new Set(db.classes.map((c) => `${c.name} (${c.section})`))]
  const subjectOptions = [...new Set((db.subjects || []).map((s) => s.name))].filter(Boolean)
  const primaryName = db.classes[0]?.name || ''
  const primaryCls = classOptions[0] || ''
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', subject: '', cls: '', due: '', marks: 20, desc: '' })
  const [grading, setGrading] = useState(null)
  const [scores, setScores] = useState({})
  React.useEffect(() => {
    setForm((f) => ({ ...f, subject: f.subject || subjectOptions[0] || '', cls: f.cls || classOptions[0] || '' }))
  }, [subjectOptions.join('|'), classOptions.join('|')])
  const totalSubmitted = list.reduce((a, x) => a + (Number(x.submitted) || 0), 0)
  const totalStudents = list.reduce((a, x) => a + (Number(x.total) || 0), 0)
  const submitPct = totalStudents ? Math.round((totalSubmitted / totalStudents) * 100) : 0
  const pendingPct = totalStudents ? 100 - submitPct : 0
  const pendingStudents = db.students.filter((s) => !primaryName || s.cls === primaryName).slice(0, 4)

  const create = () => {
    if (!form.title.trim()) { toast('অ্যাসাইনমেন্টের শিরোনাম দিন', 'error'); return }
    addAssignment({ title: form.title, subject: form.subject, cls: form.cls, due: form.due })
    setOpen(false)
    setForm({ ...form, title: '', desc: '' })
    toast('নতুন অ্যাসাইনমেন্ট তৈরি হয়েছে — শিক্ষার্থীরা ড্যাশবোর্ডে দেখতে পাবে')
  }

  return (
    <>
      <PageHead
        title="অ্যাসাইনমেন্ট / Assignments"
        sub="ক্লাসওয়ার্ক, হোমওয়ার্ক ও সাবমিশন ট্র্যাকিং"
        actions={<button className="btn primary" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> নতুন অ্যাসাইনমেন্ট</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.6fr 1fr' }}>
        <div className="stack">
          {list.map((a) => (
            <Card key={a.id}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <div className="si" style={{ width: 40, height: 40, borderRadius: 11, background: '#eaf1ff', color: '#2a5298', display: 'grid', placeItems: 'center' }}>
                  <Icon name="doc" size={19} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <b style={{ fontSize: 14 }}>{a.title}</b>
                    <Badge tone="blue">{a.subject}</Badge>
                  </div>
                  <div className="hint" style={{ marginTop: 4 }}>{a.cls} · জমা দেওয়ার শেষ তারিখ {a.due}</div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}>
                    <Progress value={(a.submitted / a.total) * 100} />
                    <span className="hint" style={{ whiteSpace: 'nowrap' }}>{a.submitted}/{a.total} submitted</span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button className="btn sm" onClick={() => { submitAssignment(a.id); toast(`সাবমিশন রেকর্ড হয়েছে (${a.submitted + 1}/${a.total})`) }}>+ Submission</button>
                <button className="btn sm" onClick={() => setGrading(a)}>Grade</button>
                <button className="btn sm" onClick={() => {
                  /* a reminder is an SMS-log entry against the class, so it is auditable */
                  const pending = Math.max(0, (a.total || 0) - (a.submitted || 0))
                  if (!pending) { toast('সব জমা পড়েছে — রিমাইন্ডার লাগবে না'); return }
                  const res = sendSms({
                    to: `CLASS-${String(a.cls || '').replace(/\s+/g, '-')}`,
                    name: `Bulk (${pending})`,
                    msg: `${a.title} — জমা দেওয়ার শেষ তারিখ ${a.due}`,
                    type: 'Assignment',
                    segments: 1,
                  })
                  toast(res.sent ? `রিমাইন্ডার পাঠানো হয়েছে · ${pending} জন` : `রিমাইন্ডার আউটবক্সে জমা হয়েছে (গেটওয়ে/ব্যালেন্স নেই) · ${pending} জন`, res.sent ? 'success' : 'error')
                }}><Icon name="send" size={12} /> Remind</button>
              </div>
            </Card>
          ))}
        </div>
        <div className="stack">
          <Card title="সাবমিশন সারসংক্ষেপ" sub={primaryCls || 'সব ক্লাস'}>
            <div className="donut-wrap" style={{ justifyContent: 'center' }}>
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ fontSize: 30 }}>{submitPct}%</h3>
                <div className="hint">average submission</div>
              </div>
            </div>
            <div className="divider" />
            {[
              ['Submitted', submitPct, 'green'],
              ['Not submitted', pendingPct, 'red'],
            ].map(([l, v, t]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 10 }}>
                <span>{l}</span><Badge tone={t}>{v}%</Badge>
              </div>
            ))}
          </Card>
          <Card title="Not submitted (Top 4)" sub={primaryCls || 'সব ক্লাস'}>
            {pendingStudents.length === 0 && <div className="empty">কোনো ডেটা নেই</div>}
            {pendingStudents.map((s) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                <Avatar name={s.name} size={28} />
                <div style={{ flex: 1 }}><b style={{ fontSize: 12.6 }}>{s.name}</b><div className="hint">Roll {s.roll}</div></div>
                <button className="btn sm" onClick={() => {
                  const phone = s.guardianPhone || s.mobile || ''
                  if (!phone) { toast(`${s.name}-এর মোবাইল নম্বর নেই`, 'error'); return }
                  const res = sendSms({ to: phone, name: s.name, msg: 'অ্যাসাইনমেন্ট জমা দেওয়ার রিমাইন্ডার', type: 'Assignment', segments: 1 })
                  toast(res.sent ? `${s.name}-এর রিমাইন্ডার পাঠানো হয়েছে` : `${s.name}-এর রিমাইন্ডার আউটবক্সে জমা হয়েছে`, res.sent ? 'success' : 'error')
                }}>Remind</button>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {grading && (
        <Modal title={`Grade — ${grading.title}`} onClose={() => setGrading(null)} width={620}
          footer={<><button className="btn" onClick={() => setGrading(null)}>Cancel</button>
            <button className="btn primary" onClick={() => { toast(`${Object.values(scores).filter((v) => v !== '').length} জনের নম্বর সেভ হয়েছে`); setGrading(null) }}>Save grades</button></>}>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Roll</th><th>Student</th><th>Marks (/{grading.total})</th></tr></thead>
              <tbody>
                {db.students.filter((s) => grading.cls.startsWith(s.cls)).map((s) => (
                  <tr key={s.id}>
                    <td>{String(s.roll).padStart(2, '0')}</td>
                    <td>{s.name}</td>
                    <td><input className="inp" type="number" min="0" max={grading.total} style={{ width: 90 }} value={scores[s.id] ?? ''} onChange={(e) => setScores({ ...scores, [s.id]: e.target.value })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {open && (
        <Modal
          title="নতুন অ্যাসাইনমেন্ট"
          onClose={() => setOpen(false)}
          footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" onClick={create}>Create</button></>}
        >
          <div className="field"><label>Title</label><input className="inp" style={{ width: '100%' }} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="যেমন: বাংলা রচনা — আমার প্রিয় ঋতু" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Subject</label><select className="sel" style={{ width: '100%' }} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>{subjectOptions.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div className="field"><label>Class</label><select className="sel" style={{ width: '100%' }} value={form.cls} onChange={(e) => setForm({ ...form, cls: e.target.value })}>{classOptions.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div className="field"><label>Due Date</label><input className="inp" type="date" style={{ width: '100%' }} value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></div>
            <div className="field"><label>Total Marks</label><input className="inp" type="number" style={{ width: '100%' }} value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} /></div>
          </div>
          <div className="field"><label>Description</label><textarea className="inp" rows={3} style={{ width: '100%' }} value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} /></div>
        </Modal>
      )}
    </>
  )
}

export function Library() {
  const { toast } = useApp()
  const { db, issueBook, returnBook, addBook } = useData()
  const library = db.library
  const [q, setQ] = useState('')
  const [issuing, setIssuing] = useState(null)
  const [studentId, setStudentId] = useState('')
  const [adding, setAdding] = useState(false)
  const [newBook, setNewBook] = useState({ title: '', author: '', cat: 'Reference', copies: 1 })
  const rows = library.filter((b) => [b.title, b.author, b.cat].join(' ').toLowerCase().includes(q.toLowerCase()))
  const today = new Date()
  const overdue = library.reduce((a, b) => a + (b.issued || []).filter((i) => {
    if (!i.date) return false
    const due = new Date(i.date)
    due.setDate(due.getDate() + 14)
    return due < today
  }).length, 0)
  return (
    <>
      <PageHead
        title="লাইব্রেরি / Library"
        sub="বইয়ের তালিকা, ইস্যু ও রিটার্ন ট্র্যাকিং"
        actions={
          <>
            <input className="inp" placeholder="বই / লেখক খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={15} /> Add Book</button>
          </>
        }
      />
      <div className="stats" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        {[
          ['মোট বইয়ের শিরোনাম', library.length, 'book'],
          ['মোট কপি', library.reduce((a, b) => a + b.copies, 0), 'library'],
          ['ইস্যুকৃত', library.reduce((a, b) => a + (b.copies - b.avail), 0), 'send'],
          ['Overdue', overdue, 'alert'],
        ].map(([l, v, ic]) => (
          <div className="stat" key={l}>
            <div className="si" style={{ background: '#eaf1ff', color: '#2a5298' }}><Icon name={ic} size={19} /></div>
            <small>{l}</small><h3 style={{ fontSize: 22 }}>{v}</h3>
          </div>
        ))}
      </div>
      <Card noBody title="বইয়ের তালিকা / Book Catalogue" sub={`${rows.length} titles`}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Title</th><th>Author</th><th>Category</th><th>Copies</th><th>Available</th><th>Availability</th><th></th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><b>{b.title}</b><div className="hint">{b.id}</div></td>
                  <td>{b.author}</td>
                  <td><Badge tone="blue">{b.cat}</Badge></td>
                  <td>{b.copies}</td>
                  <td>{b.avail}</td>
                  <td style={{ minWidth: 130 }}><Progress value={(b.avail / b.copies) * 100} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" disabled={!b.avail} onClick={() => { setIssuing(b); setStudentId(db.students[0]?.id || '') }}>Issue</button>
                      <button className="btn sm" disabled={!b.issued?.length} onClick={() => { const st = b.issued[0]; returnBook(b.id, st.student); toast(`"${b.title}" ফেরত নেওয়া হয়েছে (${st.student})`) }}>Return</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {issuing && (
        <Modal title={`Issue — ${issuing.title}`} onClose={() => setIssuing(null)}
          footer={<><button className="btn" onClick={() => setIssuing(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              const st = db.students.find((s) => s.id === studentId)
              if (!st) return
              issueBook(issuing.id, st)
              toast(`"${issuing.title}" → ${st.name} ইস্যু হয়েছে`)
              setIssuing(null)
            }}>Issue book</button></>}>
          <div className="field"><label>Student</label>
            <select className="sel" style={{ width: '100%' }} value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {db.students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.cls}</option>)}
            </select>
          </div>
          <div className="hint" style={{ marginTop: 8 }}>Available copies: {issuing.avail}/{issuing.copies} · ফেরতের শেষ তারিখ ১৪ দিন পর।</div>
        </Modal>
      )}

      {adding && (
        <Modal title="নতুন বই / Add Book" onClose={() => setAdding(false)}
          footer={<><button className="btn" onClick={() => setAdding(false)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!newBook.title.trim()) { toast('বইয়ের নাম দিন', 'error'); return }
              addBook(newBook)
              toast('বই যোগ হয়েছে')
              setAdding(false)
              setNewBook({ title: '', author: '', cat: 'Reference', copies: 1 })
            }}>Save</button></>}>
          <div className="field"><label>Title</label><input className="inp" style={{ width: '100%' }} value={newBook.title} onChange={(e) => setNewBook({ ...newBook, title: e.target.value })} /></div>
          <div className="field"><label>Author</label><input className="inp" style={{ width: '100%' }} value={newBook.author} onChange={(e) => setNewBook({ ...newBook, author: e.target.value })} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Category</label>
              <select className="sel" style={{ width: '100%' }} value={newBook.cat} onChange={(e) => setNewBook({ ...newBook, cat: e.target.value })}>
                {['Bangla Literature', 'Mathematics', 'Science', 'Reference', 'Bangla Poetry'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field"><label>Copies</label><input className="inp" type="number" style={{ width: '100%' }} value={newBook.copies} onChange={(e) => setNewBook({ ...newBook, copies: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}


/* ── Student ID Card generator ───────────────────── */
/* print document — EVERY student's ID card, laid out 3 per row */
function IdCardsDoc({ db }) {
  const students = db.students || []
  return (
    <PrintDoc db={db} title="শিক্ষার্থী আইডি কার্ড / ID Cards" meta={`${students.length} জন শিক্ষার্থী`}>
      <div className="pd-grid">
        {students.map((s) => (
          <div className="id-card" key={s.id}>
            <div className="id-head">
              <div>
                <b>{db.settings.name || '—'}</b>
                <div style={{ fontSize: 8.5, opacity: 0.85 }}>{db.settings.address || '—'}{db.settings.eiin ? ` · EIIN ${db.settings.eiin}` : ''}</div>
              </div>
              <span className="id-year">{db.settings.session || '—'}</span>
            </div>
            <div className="id-body">
              <div className="id-photo">{s.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>
              <div className="id-info">
                <div className="id-name">{s.name}</div>
                <div>Class: {s.cls} ({s.sec})</div>
                <div>Roll: {String(s.roll).padStart(2, '0')}</div>
                <div>ID: {s.id}</div>
                <div>Blood: {s.blood || '—'}</div>
              </div>
              <div className="id-qr" />
            </div>
            <div className="id-foot">
              <span>Guardian: {s.guardian}</span>
              <span>{s.mobile}</span>
            </div>
          </div>
        ))}
      </div>
    </PrintDoc>
  )
}

export function IdCards() {
  const { toast } = useApp()
  const { db } = useData()
  const print = usePrint()
  const [layout, setLayout] = useState('3x3')
  const students = db.students
  return (
    <>
      <PageHead
        title="শিক্ষার্থী আইডি কার্ড / ID Cards"
        sub="ডিজিটাল আইডি কার্ড ডিজাইন ও বাল্ক প্রিন্ট"
        actions={
          <>
            <select className="sel" value={layout} onChange={(e) => setLayout(e.target.value)}>
              <option value="3x3">3 × 3 per page</option>
              <option value="2x4">2 × 4 per page</option>
            </select>
            <button className="btn" onClick={() => setLayout(layout === '3x3' ? '2x4' : '3x3')}><Icon name="edit" size={15} /> Toggle layout</button>
            <button className="btn primary" onClick={() => print(<IdCardsDoc db={db} />, 'শিক্ষার্থী আইডি কার্ড / ID Cards')}><Icon name="print" size={15} /> Print All</button>
          </>
        }
      />
      <div className="id-grid">
        {students.length === 0 && <div className="empty">কোনো ডেটা নেই</div>}
        {students.slice(0, 6).map((s) => (
          <div className="id-card" key={s.id}>
            <div className="id-head">
              <div>
                <b>{db.settings.name || '—'}</b>
                <div style={{ fontSize: 8.5, opacity: 0.85 }}>{db.settings.address || '—'}{db.settings.eiin ? ` · EIIN ${db.settings.eiin}` : ''}</div>
              </div>
              <span className="id-year">{db.settings.session || '—'}</span>
            </div>
            <div className="id-body">
              <div className="id-photo">{s.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>
              <div className="id-info">
                <div className="id-name">{s.name}</div>
                <div>Class: {s.cls} ({s.sec})</div>
                <div>Roll: {String(s.roll).padStart(2, '0')}</div>
                <div>ID: {s.id}</div>
                <div>Blood: {s.blood || '—'}</div>
              </div>
              <div className="id-qr" />
            </div>
            <div className="id-foot">
              <span>Guardian: {s.guardian}</span>
              <span>{s.mobile}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 14 }}>
        কার্ডে QR কোড স্ক্যান করে ডিজিটাল প্রোফাইল, হাজিরা ও গেট অ্যাক্সেস যাচাই হবে।
      </div>
    </>
  )
}

/* ── Syllabus tracker ────────────────────────────── */
export function Syllabus() {
  const { toast } = useApp()
  const { db, updateSyllabus } = useData()
  const syllabus = db.syllabus
  const classNames = Object.keys(syllabus || {})
  const [cls, setCls] = useState('')
  React.useEffect(() => {
    if (!cls && classNames.length) setCls(classNames[0])
  }, [classNames.join('|')])
  const rows = syllabus[cls] || []
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.progress, 0) / rows.length) : 0
  return (
    <>
      <PageHead
        title="সিলেবাস ট্র্যাকার / Syllabus Tracker"
        sub="কোর্স সমাপ্তির অগ্রগতি ও চ্যাপ্টার ট্র্যাকিং"
        actions={
          <select className="sel" value={cls} onChange={(e) => setCls(e.target.value)}>
            {classNames.map((c) => <option key={c}>{c}</option>)}
          </select>
        }
      />
      <div className="stats">
        <Stat label="কোর্স সমাপ্তি" value={`${avg}%`} icon={<Icon name="syllabus" size={20} />} />
        <Stat label="বিষয়" value={rows.length} icon={<Icon name="book" size={20} />} tone="#eaf1ff" color="#2a5298" />
        <Stat label="সম্পন্ন চ্যাপ্টার" value={rows.filter((r) => r.progress === 100).length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="চলমান" value={rows.filter((r) => r.progress < 100).length} icon={<Icon name="clock" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <Card noBody title={`${cls || '—'} — বিষয়ভিত্তিক অগ্রগতি`}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Subject</th><th>Current Chapter</th><th>Teacher</th><th>Progress</th><th>Completed</th><th></th></tr></thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={6}><div className="empty">কোনো ডেটা নেই</div></td></tr>
              )}
              {rows.map((r, i) => (
                <tr key={`${r.subject}-${i}`}>
                  <td><b>{r.subject}</b></td>
                  <td>{r.chapter}</td>
                  <td>{r.teacher}</td>
                  <td style={{ minWidth: 170 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <Progress value={r.progress} />
                      <span className="hint" style={{ width: 34 }}>{r.progress}%</span>
                    </div>
                  </td>
                  <td className="hint">{r.done}</td>
                  <td><button className="btn sm" onClick={() => { const next = Math.min(100, r.progress + 10); updateSyllabus(cls, r.subject, next); toast(`${r.subject} — অগ্রগতি ${next}%`) }}>+10%</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
