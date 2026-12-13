import React, { useMemo, useState } from 'react'
import { PageHead, Card, Badge, StatusBadge, Avatar, SearchBox, Modal, Progress } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable, PrintKV } from '../components/PrintDoc'

export default function Students() {
  const { toast } = useApp()
  const { db, addStudent, updateStudent, deleteStudent, patch, rateOf } = useData()
  const print = usePrint()
  const rows = db.students
  const [q, setQ] = useState('')
  const [cls, setCls] = useState('All')
  const [fee, setFee] = useState('All')
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const [confirmDel, setConfirmDel] = useState(null)
  const [page, setPage] = useState(1)
  const perPage = 10

  const filtered = useMemo(() => rows.filter((s) => {
    const okQ = [s.name, s.id, s.guardian, s.mobile].join(' ').toLowerCase().includes(q.toLowerCase())
    const okC = cls === 'All' || s.cls === cls
    const okF = fee === 'All' || s.fee === fee
    return okQ && okC && okF
  }), [rows, q, cls, fee])

  const pages = Math.max(1, Math.ceil(filtered.length / perPage))
  const view = filtered.slice((page - 1) * perPage, page * perPage)
  const clsOptions = ['All', ...new Set(rows.map((r) => r.cls))]

  const exportCsv = () => {
    const head = 'ID,Name,Class,Section,Roll,Guardian,Mobile,Fee,Attendance\n'
    const body = filtered.map((s) => [s.id, s.name, s.cls, s.sec, s.roll, s.guardian, s.mobile, s.fee, rateOf(s) ?? ''].join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'students.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast(`students.csv ডাউনলোড হয়েছে (${filtered.length} rows)`)
  }

  const saveEdit = () => {
    updateStudent(editing.id, {
      name: editing.name, cls: editing.cls, sec: editing.sec, roll: editing.roll,
      guardian: editing.guardian, mobile: editing.mobile, fee: editing.fee, status: editing.status, attend: editing.attend,
    })
    setEditing(null)
    setSelected(null)
    toast('শিক্ষার্থীর তথ্য আপডেট হয়েছে')
  }

  const remove = () => {
    deleteStudent(confirmDel.id)
    toast(`${confirmDel.name} মুছে ফেলা হয়েছে`, 'error')
    setConfirmDel(null)
    setSelected(null)
  }

  return (
    <>
      <PageHead
        title="শিক্ষার্থী তালিকা / Student List"
        sub={`মোট ${rows.length} জন শিক্ষার্থী · Session ${db.settings.session}`}
        actions={
          <>
            <button className="btn" onClick={exportCsv}><Icon name="download" size={15} /> Export CSV</button>
            <button className="btn" onClick={() => print(<StudentListDoc db={db} rows={filtered} rateOf={rateOf} />, 'শিক্ষার্থী তালিকা / Student List')}><Icon name="print" size={15} /> Print</button>
            <button className="btn primary" onClick={() => (window.location.hash = '#/students/new')}><Icon name="plus" size={15} /> নতুন শিক্ষার্থী</button>
          </>
        }
      />

      <Card noBody>
        <div className="card-h" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
            <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="নাম / আইডি / অভিভাবক…" />
            <select className="sel" value={cls} onChange={(e) => { setCls(e.target.value); setPage(1) }}>
              {clsOptions.map((c) => <option key={c}>{c === 'All' ? 'সব শ্রেণি / All Classes' : c}</option>)}
            </select>
            <select className="sel" value={fee} onChange={(e) => { setFee(e.target.value); setPage(1) }}>
              {['All', 'Paid', 'Partial', 'Due'].map((f) => <option key={f}>{f === 'All' ? 'সব ফি স্ট্যাটাস' : f}</option>)}
            </select>
          </div>
          <span className="hint">{filtered.length} results</span>
        </div>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr><th>Student</th><th>Class</th><th>Roll</th><th>Gender</th><th>Guardian</th><th>Mobile</th><th>Attendance</th><th>Fee</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {view.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="person">
                      <Avatar name={s.name} size={30} />
                      <div><b>{s.name}</b><span>{s.id}</span></div>
                    </div>
                  </td>
                  <td>{s.cls} ({s.sec})</td>
                  <td>{String(s.roll).padStart(2, '0')}</td>
                  <td className="hide-sm">{s.gender}</td>
                  <td>{s.guardian}</td>
                  <td>{s.mobile}</td>
                  <td style={{ minWidth: 120 }}>
                    {(() => {
                      const rate = rateOf(s)
                      if (rate === null) return <span className="hint">—</span>
                      return (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%' }}>
                          <span style={{ flex: 1, minWidth: 40 }}><Progress value={rate} /></span>
                          <span className="hint" style={{ flex: '0 0 auto' }}>{rate}%</span>
                        </div>
                      )
                    })()}
                  </td>
                  <td><StatusBadge status={s.fee} /></td>
                  <td><Badge tone={s.status === 'Active' ? 'green' : 'red'}>{s.status}</Badge></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" onClick={() => setSelected(s)} title="View"><Icon name="eye" size={13} /></button>
                      <button className="btn sm" onClick={() => setEditing({ ...s })} title="Edit"><Icon name="edit" size={13} /></button>
                      <button className="btn sm ghost-danger" onClick={() => setConfirmDel(s)} title="Delete"><Icon name="trash" size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!view.length && <tr><td colSpan={10} className="empty">কোনো শিক্ষার্থী পাওয়া যায়নি / No student found</td></tr>}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderTop: '1px solid var(--line)' }}>
          <span className="hint">Page {page} of {pages} · {filtered.length} records</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <button className="btn sm" disabled={page === pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </Card>

      {selected && (
        <Modal
          title={selected.name}
          onClose={() => setSelected(null)}
          footer={
            <>
              <button className="btn ghost-danger" onClick={() => setConfirmDel(selected)}><Icon name="trash" size={14} /> Delete</button>
              <button className="btn" onClick={() => setEditing({ ...selected })}><Icon name="edit" size={14} /> Edit</button>
              <button className="btn primary" onClick={() => print(<StudentProfileDoc db={db} selected={selected} rateOf={rateOf} />, `${selected.name} — প্রোফাইল`)}><Icon name="download" size={14} /> Profile PDF</button>
            </>
          }
        >
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 18 }}>
            <Avatar name={selected.name} size={58} />
            <div>
              <h3 style={{ fontSize: 17 }}>{selected.name}</h3>
              <div className="hint">{selected.id} · {selected.cls} ({selected.sec}) · Roll {selected.roll}</div>
              <div style={{ marginTop: 6, display: 'flex', gap: 6 }}><StatusBadge status={selected.fee} /><Badge tone="blue">{selected.status}</Badge></div>
            </div>
          </div>
          <dl className="kv">
            <dt>Gender</dt><dd>{selected.gender}</dd>
            <dt>Guardian</dt><dd>{selected.guardian}</dd>
            <dt>Guardian Mobile</dt><dd>{selected.mobile}</dd>
            <dt>Attendance</dt><dd>{rateOf(selected) === null ? 'রেজিস্টার নেই' : `${rateOf(selected)}%`}</dd>
            <dt>Class Teacher</dt><dd>{db.classes.find((c) => c.name === selected.cls)?.teacher || '—'}</dd>
            <dt>Transport</dt><dd>{selected.transport || '—'}</dd>
            <dt>Hostel</dt><dd>{selected.hostel || 'Not enrolled'}</dd>
            <dt>Blood Group</dt><dd>{selected.blood || '—'}</dd>
          </dl>
          <div className="divider" />
          <h4 style={{ fontSize: 13, marginBottom: 10 }}>Fee History (live)</h4>
          <table className="tbl">
            <thead><tr><th>Invoice</th><th>Head</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {db.invoices.filter((i) => i.student === selected.name).slice(0, 4).map((i) => (
                <tr key={i.id}><td>{i.id}</td><td>{i.head}</td><td>৳{i.amount.toLocaleString()}</td><td><StatusBadge status={i.status} /></td></tr>
              ))}
              {!db.invoices.some((i) => i.student === selected.name) && <tr><td colSpan={4} className="empty" style={{ padding: 16 }}>No invoice yet</td></tr>}
            </tbody>
          </table>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit — ${editing.name}`} onClose={() => setEditing(null)}
          footer={<><button className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn primary" onClick={saveEdit}>Save changes</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Name</label><input className="inp" style={{ width: '100%' }} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div className="field"><label>Class</label>
              <select className="sel" style={{ width: '100%' }} value={editing.cls} onChange={(e) => setEditing({ ...editing, cls: e.target.value })}>
                {db.classes.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Section</label>
              <select className="sel" style={{ width: '100%' }} value={editing.sec} onChange={(e) => setEditing({ ...editing, sec: e.target.value })}>
                {['A', 'B', 'C'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field"><label>Roll</label><input className="inp" type="number" style={{ width: '100%' }} value={editing.roll} onChange={(e) => setEditing({ ...editing, roll: e.target.value })} /></div>
            <div className="field"><label>Guardian</label><input className="inp" style={{ width: '100%' }} value={editing.guardian} onChange={(e) => setEditing({ ...editing, guardian: e.target.value })} /></div>
            <div className="field"><label>Mobile</label><input className="inp" style={{ width: '100%' }} value={editing.mobile} onChange={(e) => setEditing({ ...editing, mobile: e.target.value })} /></div>
            <div className="field"><label>Fee status</label>
              <select className="sel" style={{ width: '100%' }} value={editing.fee} onChange={(e) => setEditing({ ...editing, fee: e.target.value })}>
                {['Paid', 'Partial', 'Due'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="field"><label>Status</label>
              <select className="sel" style={{ width: '100%' }} value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                {['Active', 'Inactive'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}

      {confirmDel && (
        <Modal title="Delete student?" onClose={() => setConfirmDel(null)}
          footer={<><button className="btn" onClick={() => setConfirmDel(null)}>Cancel</button><button className="btn ghost-danger" onClick={remove}>Yes, delete</button></>}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.8 }}>
            <b>{confirmDel.name}</b> ({confirmDel.id}) মুছে ফেলা হবে। এটি অডিট লগে রেকর্ড থাকবে।
          </p>
        </Modal>
      )}
    </>
  )
}

export function AddStudent() {
  const { toast } = useApp()
  const { db, addStudent, stats } = useData()
  const [form, setForm] = useState({
    name: '', nameBn: '', cls: db.classes[0]?.name || '', sec: 'A', roll: '', dob: '', gender: 'Male',
    guardian: '', mobile: '', address: '', fee: 'Due', transport: 'No', hostel: 'No',
  })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = () => {
    if (!form.name.trim() || !form.guardian.trim()) { toast('নাম ও অভিভাবকের নাম দিন', 'error'); return }
    const s = addStudent({ ...form, transport: form.transport === 'No' ? '' : form.transport, hostel: form.hostel === 'No' ? '' : form.hostel })
    toast(`${s.name} ভর্তি হয়েছে — ${s.id}`)
    setForm({ ...form, name: '', nameBn: '', guardian: '', mobile: '', roll: '', address: '' })
  }
  return (
    <>
      <PageHead title="নতুন ভর্তি / New Admission" sub={`Admission form · Session ${db.settings.session} · মোট ${stats.students} জন শিক্ষার্থী`} />
      <div className="grid-2" style={{ marginBottom: 16 }}>
        <Card title="শিক্ষার্থীর তথ্য / Student Information">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="field"><label>Name (English)</label><input className="inp" value={form.name} onChange={set('name')} placeholder="Full name" /></div>
            <div className="field"><label>নাম (বাংলা)</label><input className="inp" value={form.nameBn} onChange={set('nameBn')} placeholder="বাংলায় নাম" /></div>
            <div className="field"><label>Class</label>
              <select className="sel" style={{ width: '100%' }} value={form.cls} onChange={set('cls')}>
                {db.classes.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Section</label>
              <select className="sel" style={{ width: '100%' }} value={form.sec} onChange={set('sec')}>{['A', 'B', 'C'].map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div className="field"><label>Roll</label><input className="inp" type="number" value={form.roll} onChange={set('roll')} placeholder="auto" /></div>
            <div className="field"><label>Date of Birth</label><input className="inp" type="date" value={form.dob} onChange={set('dob')} /></div>
            <div className="field"><label>Gender</label>
              <select className="sel" style={{ width: '100%' }} value={form.gender} onChange={set('gender')}>{['Male', 'Female', 'Other'].map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div className="field"><label>Guardian Name</label><input className="inp" value={form.guardian} onChange={set('guardian')} /></div>
            <div className="field"><label>Guardian Mobile</label><input className="inp" value={form.mobile} onChange={set('mobile')} placeholder="01711-000000" /></div>
            <div className="field"><label>Fee Status</label>
              <select className="sel" style={{ width: '100%' }} value={form.fee} onChange={set('fee')}>{['Paid', 'Partial', 'Due'].map((s) => <option key={s}>{s}</option>)}</select>
            </div>
          </div>
          <div className="field" style={{ marginTop: 4 }}><label>Address</label><textarea className="inp" rows={2} value={form.address} onChange={set('address')} style={{ width: '100%', resize: 'vertical' }} /></div>
        </Card>
        <div className="stack">
          <Card title="অতিরিক্ত সেবা">
            <div className="field"><label>Transport</label>
              <select className="sel" style={{ width: '100%' }} value={form.transport} onChange={set('transport')}>
                {['No', ...db.transport.map((r) => r.route || r.name)].filter(Boolean).map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="field"><label>Hostel</label>
              <select className="sel" style={{ width: '100%' }} value={form.hostel} onChange={set('hostel')}>
                {['No', ...db.hostel.map((h) => h.block || h.name)].filter(Boolean).map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="hint">সেভ করলে শিক্ষার্থী সাথে সাথে Student List, Attendance, Fees ও Dashboard-এ যোগ হবে।</div>
          </Card>
          <Card title="ফি স্ট্রাকচার (live)">
            <table className="tbl">
              <tbody>
                {db.feeHeads.map((f) => (
                  <tr key={f.id}><td>{f.name}</td><td style={{ textAlign: 'right' }}><b>৳{f.amount.toLocaleString()}</b></td></tr>
                ))}
              </tbody>
            </table>
            <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} onClick={submit}>
              <Icon name="save" size={15} /> Save & Admit
            </button>
          </Card>
        </div>
      </div>
    </>
  )
}

export function Promotion() {
  const { toast } = useApp()
  const { db, promoteStudents, issueCertificate } = useData()
  const [from, setFrom] = useState(() => db.classes[0]?.name || '')
  const [to, setTo] = useState(() => db.classes[1]?.name || db.classes[0]?.name || '')
  const [preview, setPreview] = useState(null)
  /* keep the selectors pointing at real classes once Firestore hydrates */
  React.useEffect(() => {
    if (!from && db.classes[0]) setFrom(db.classes[0].name)
    if (!to && db.classes[1]) setTo(db.classes[1].name)
  }, [db.classes])
  const eligible = db.students.filter((s) => s.cls === from && s.status === 'Active').length
  return (
    <>
      <PageHead title="প্রমোশন ও ট্রান্সফার / Promotion & Transfer" sub={`Session ${db.settings.session} → ${Number(db.settings.session) + 1}`} />
      <div className="grid-2">
        <Card title="Class Promotion" sub="Select source and target class">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 12, alignItems: 'end' }}>
            <div className="field"><label>From Class</label>
              <select className="sel" style={{ width: '100%' }} value={from} onChange={(e) => { setFrom(e.target.value); setPreview(null) }}>
                {db.classes.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div style={{ paddingBottom: 10 }}><Icon name="chevron" size={18} /></div>
            <div className="field"><label>To Class</label>
              <select className="sel" style={{ width: '100%' }} value={to} onChange={(e) => setTo(e.target.value)}>
                {db.classes.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div style={{ fontSize: 12.7, color: 'var(--muted)', marginBottom: 12 }}>
            <b>{eligible}</b> জন active শিক্ষার্থী {from} → {to} প্রমোট হবে।
          </div>
          <div style={{ display: 'flex', gap: 9 }}>
            <button className="btn" onClick={() => setPreview(db.students.filter((s) => s.cls === from && s.status === 'Active'))}>Preview list</button>
            <button className="btn primary" disabled={!eligible || from === to} onClick={() => {
              const n = promoteStudents(from, to)
              toast(`${n} জন শিক্ষার্থী ${to}-এ প্রমোট হয়েছে`)
              setPreview(null)
            }}>Run Promotion</button>
          </div>
          {preview && (
            <div style={{ marginTop: 14, maxHeight: 220, overflowY: 'auto' }}>
              <table className="tbl">
                <thead><tr><th>Name</th><th>Roll</th><th>Fee</th></tr></thead>
                <tbody>{preview.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.roll}</td><td><StatusBadge status={s.fee} /></td></tr>)}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Transfer Certificate" sub="TC জেনারেট করুন">
          <div className="field"><label>Student</label>
            <select className="sel" style={{ width: '100%' }} id="tc-student">
              {db.students.slice(0, 12).map((s) => <option key={s.id}>{s.name} — {s.cls}</option>)}
            </select>
          </div>
          <div className="field"><label>Reason</label>
            <select className="sel" style={{ width: '100%' }} id="tc-reason"><option>Guardian relocated</option><option>Higher study</option><option>Financial</option><option>Other</option></select>
          </div>
          <div className="field"><label>Effective Date</label><input className="inp" type="date" style={{ width: '100%' }} id="tc-date" defaultValue={new Date().toISOString().slice(0, 10)} /></div>
          <button className="btn" onClick={() => {
            const selEl = document.getElementById('tc-student')
            const name = (selEl?.value || '').split(' — ')[0]
            const st = db.students.find((x) => x.name === name)
            if (!st) { toast('শিক্ষার্থী নির্বাচন করুন', 'error'); return }
            const reason = document.getElementById('tc-reason')?.value || 'Guardian relocated'
            issueCertificate({ type: 'Transfer Certificate', student: st.name, cls: `${st.cls} (${st.sec})`, status: 'Draft', note: reason })
            toast(`TC ড্রাফট ডাটাবেজে সেভ হয়েছে — ${st.name}`)
          }}>Generate TC Draft</button>
        </Card>
      </div>
    </>
  )
}

/* ── print documents ───────────────────────────────────────── */
function StudentListDoc({ db, rows, rateOf }) {
  return (
    <PrintDoc db={db} title="শিক্ষার্থী তালিকা / Student List" meta={`${rows.length} জন শিক্ষার্থী`}>
      <PrintTable
        head={['Roll', 'Name', 'Class', 'Section', 'Guardian', 'Mobile', 'Fee', 'Attendance']}
        rows={rows.map((s) => [
          String(s.roll).padStart(2, '0'),
          s.name,
          s.cls,
          s.sec,
          s.guardian,
          s.mobile,
          s.fee,
          rateOf(s) === null ? '—' : `${rateOf(s)}%`,
        ])}
      />
    </PrintDoc>
  )
}

function StudentProfileDoc({ db, selected, rateOf }) {
  const rate = rateOf(selected)
  return (
    <PrintDoc db={db} title={`${selected.name} — প্রোফাইল`}>
      <PrintKV pairs={[
        ['ID', selected.id],
        ['Class', `${selected.cls} (${selected.sec})`],
        ['Roll', selected.roll],
        ['Gender', selected.gender],
        ['Guardian', selected.guardian],
        ['Guardian Mobile', selected.mobile],
        ['Attendance', rate === null ? 'রেজিস্টার নেই' : `${rate}%`],
        ['Class Teacher', db.classes.find((c) => c.name === selected.cls)?.teacher || '—'],
        ['Transport', selected.transport || '—'],
        ['Hostel', selected.hostel || '—'],
        ['Blood Group', selected.blood || '—'],
      ]} />
      <div className="pd-mt-lg">
        <h4 className="pd-block">Fee History</h4>
        <PrintTable
          head={['Invoice', 'Head', 'Amount', 'Status']}
          align={['left', 'left', 'right', 'left']}
          rows={db.invoices.filter((i) => i.student === selected.name).map((i) => [
            i.id,
            i.head,
            `৳${i.amount.toLocaleString()}`,
            i.status,
          ])}
        />
      </div>
    </PrintDoc>
  )
}
