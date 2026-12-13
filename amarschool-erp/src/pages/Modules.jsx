import React, { useState, useEffect } from 'react'
import { PageHead, Card, Badge, Stat, Avatar, Progress, Modal, SearchBox, StatusBadge } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { syncNow } from '../lib/sync'
import { getForms } from '../lib/firebase'
import { reviewColumns, headLabel, labelOf } from '../lib/forms'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

const money = (n) => '৳' + Number(n).toLocaleString('en-US')

/* printed admission merit list — ranked by admission-test score */
function AdmissionMeritDoc({ db, rows }) {
  const ranked = [...rows]
    .map((r) => ({ ...r, score: Number(String(r.test).split('/')[0]) || 0 }))
    .sort((a, b) => b.score - a.score)
  return (
    <PrintDoc db={db} title="ভর্তি মেধা তালিকা / Admission Merit List" meta={`${ranked.length} জন আবেদনকারী`}>
      <PrintTable
        align={['left', 'left', 'left', 'left', 'right', 'left']}
        head={['মেধাস্থান / Rank', 'আবেদন নম্বর', 'নাম / Name', 'শ্রেণি / Class', 'টেস্ট নম্বর', 'অবস্থা / Status']}
        rows={ranked.map((r, i) => [i + 1, r.id, r.name, r.cls || '—', r.test || '—', r.status || '—'])}
      />
      <div className="pd-sign"><span>ভর্তি কমিটি</span><span>প্রধান শিক্ষক</span></div>
    </PrintDoc>
  )
}

/* ── Online Admissions ───────────────────────────── */
export function Admissions() {
  const { toast } = useApp()
  const { db, patch, setAdmissionStatus, admitApplicant, stats } = useData()
  const print = usePrint()
  const rows = db.admissions
  const students = db.students
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const [admForm, setAdmForm] = useState(null)
  /* যেকোনো ফিল্ড শূন্য ছাড়া বাকি সব অতিরিক্ত তথ্য Review মডালে দেখা যাবে */
  const KNOWN = ['id', 'name', 'cls', 'guardian', 'mobile', 'docs', 'test', 'status', 'date', 'source', 'prevSchool', 'blood', '__k', '__id']

  useEffect(() => {
    let live = true
    getForms().then((list) => { if (live) setAdmForm(list.find((f) => f.kind === 'admission') || null) })
    return () => { live = false }
  }, [])

  const origin = globalThis.window?.location?.origin || 'https://sspoint1.web.app'
  /* the admission form's own unique id — /f/<id>, with the legacy link as a fallback */
  const formLink = admForm ? `${origin}/f/${admForm.id}` : `${origin}/admissions/new`
  /* reviewer table columns — admin-chosen, else the default nine; Application & Status always shown */
  const cols = reviewColumns(admForm)
  const cell = (a, k) => {
    if (k === 'id') return <b>{a.id}</b>
    if (k === 'name') return <div className="person"><Avatar name={a.name} size={28} /><b>{a.name}</b></div>
    if (k === 'docs') return <Badge tone={a.docs === 'Complete' ? 'green' : 'amber'}>{a.docs}</Badge>
    if (k === 'status') return <StatusBadge status={a.status} />
    if (k === 'date') return <span className="hint">{a.date}</span>
    return (a[k] == null || a[k] === '') ? '—' : String(a[k])
  }
  /* the Review modal's fields — admin-chosen; empty ⇒ the built-in summary + "অতিরিক্ত তথ্য" */
  const rvFields = admForm && (admForm.reviewFields || []).length ? admForm.reviewFields : null
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(formLink) } catch { /* clipboard blocked */ }
    toast(`আবেদন ফরম লিংক কপি হয়েছে — ${formLink}`)
  }
  const createApplication = () => {
    if (!form.name.trim() || !form.mobile.trim()) { toast('নাম ও মোবাইল নম্বর দিন', 'error'); return }
    const id = 'APP-' + (2700 + rows.length + 1)
    patch('admissions', (r) => [{ id, date: new Date().toISOString().slice(0, 10), docs: 'Incomplete', test: '—', status: 'Pending', ...form }, ...r])
    toast(`আবেদন ${id} — ${form.name} সংরক্ষিত হয়েছে`)
    setForm(null)
  }
  const meritList = () => {
    const rank = [...rows].map((r) => ({ ...r, score: Number(String(r.test).split('/')[0]) || 0 }))
      .sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }))
    patch('admissions', () => rank)
    toast(`Merit list তৈরি হয়েছে — ${rank.filter((r) => r.score >= 70).length} জন মেধাতালিকায়`)
  }
  const view = rows.filter((r) => [r.name, r.id, r.guardian, r.mobile].join(' ').toLowerCase().includes(q.toLowerCase()))
  const setStatus = (id, status) => {
    setAdmissionStatus(id, status)
    toast(`আবেদন ${id} → ${status}`)
    setSel(null)
  }
  const admit = (app) => {
    const student = admitApplicant(app)
    toast(`${app.name} ভর্তি হয়েছে — ${student.id} · Student List-এ যোগ হয়েছে`)
    setSel(null)
  }
  return (
    <>
      <PageHead
        title="অনলাইন ভর্তি আবেদন / Online Admissions"
        sub={`Session ${db.settings.session || '—'} · ${rows.filter((r) => r.status === 'Pending').length} টি আবেদন অপেক্ষমাণ`}
        actions={
          <>
            <button className="btn" onClick={copyLink}><Icon name="id" size={15} /> Public Form Link</button>
            <button className="btn" onClick={() => setForm({ name: '', cls: db.classes[0]?.name || '', guardian: '', mobile: '' })}><Icon name="plus" size={15} /> নতুন আবেদন</button>
            <button className="btn" onClick={() => print(<AdmissionMeritDoc db={db} rows={rows} />, 'Admission Merit List')}><Icon name="print" size={15} /> Merit List PDF</button>
            <button className="btn primary" onClick={meritList}><Icon name="table" size={15} /> Generate Merit List</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="মোট আবেদন" value={rows.length} icon={<Icon name="admission" size={20} />} />
        <Stat label="নির্বাচিত" value={rows.filter((r) => r.status === 'Selected').length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="অপেক্ষমাণ" value={rows.filter((r) => r.status === 'Pending').length} icon={<Icon name="clock" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="মোট শিক্ষার্থী" value={stats.students} icon={<Icon name="users" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <Card noBody title="আবেদনের তালিকা" action={<SearchBox value={q} onChange={setQ} placeholder="নাম / আইডি / অভিভাবক…" />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr>{cols.map((k) => <th key={k}>{headLabel(admForm, k)}</th>)}<th></th></tr></thead>
            <tbody>
              {view.map((a) => (
                <tr key={a.id}>
                  {cols.map((k) => <td key={k}>{cell(a, k)}</td>)}
                  <td><button className="btn sm" onClick={() => setSel(a)}>Review</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {sel && (
        <Modal title={`আবেদন ${sel.id} — ${sel.name}`} onClose={() => setSel(null)}
          footer={
            <>
              <button className="btn ghost-danger" onClick={() => setStatus(sel.id, 'Rejected')}>Reject</button>
              <button className="btn" onClick={() => setStatus(sel.id, 'Waiting')}>Waiting List</button>
              <button className="btn primary" onClick={() => admit(sel)}>Select & Admit</button>
            </>
          }>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }}>
            <Avatar name={sel.name} size={52} />
            <div>
              <h3 style={{ fontSize: 16 }}>{sel.name}</h3>
              <div className="hint">Applied for {sel.cls} · Application {sel.date}</div>
            </div>
          </div>
          {rvFields ? (
            <dl className="kv">
              {rvFields.map((k) => (
                <React.Fragment key={k}>
                  <dt>{headLabel(admForm, k)}</dt>
                  <dd>
                    {k === 'docs' ? <Badge tone={sel.docs === 'Complete' ? 'green' : 'amber'}>{sel.docs}</Badge>
                      : (k === 'status' ? <StatusBadge status={sel.status} />
                        : ((sel[k] == null || sel[k] === '') ? '—' : String(sel[k])))}
                  </dd>
                </React.Fragment>
              ))}
            </dl>
          ) : (
            <>
              <dl className="kv">
                <dt>Guardian</dt><dd>{sel.guardian}</dd>
                <dt>Mobile</dt><dd>{sel.mobile}</dd>
                <dt>Documents</dt><dd><Badge tone={sel.docs === 'Complete' ? 'green' : 'amber'}>{sel.docs}</Badge></dd>
                <dt>Admission Test</dt><dd>{sel.test}</dd>
                <dt>Previous School</dt><dd>{sel.prevSchool || '—'}</dd>
                <dt>Blood Group</dt><dd>{sel.blood || '—'}</dd>
              </dl>
              {(() => {
                const extra = Object.entries(sel).filter(([k, v]) =>
                  !KNOWN.includes(k) && v != null && v !== '' && typeof v !== 'object')
                if (!extra.length) return null
                return (
                  <>
                    <div className="divider" />
                    <h4 style={{ fontSize: 13, marginBottom: 8 }}>অতিরিক্ত তথ্য / Additional info</h4>
                    <dl className="kv">
                      {extra.map(([k, v]) => (
                        <React.Fragment key={k}><dt>{labelOf(admForm, k)}</dt><dd>{String(v)}</dd></React.Fragment>
                      ))}
                    </dl>
                  </>
                )
              })()}
            </>
          )}
          <div className="divider" />
          <h4 style={{ fontSize: 13, marginBottom: 8 }}>Documents</h4>
          {['Birth Certificate', 'Previous Marksheet', 'Guardian NID', 'Photo'].map((d, i) => (
            <div key={d} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid #f3f6fa', fontSize: 12.7 }}>
              <span>{d}</span>
              {i < (sel.docs === 'Complete' ? 4 : 2)
                ? <Badge tone="green">Verified</Badge>
                : <button className="btn sm" onClick={() => toast('আপলোড লিংক SMS করা হয়েছে')}>Request</button>}
            </div>
          ))}
        </Modal>
      )}

      {form && (
        <Modal title="নতুন ভর্তি আবেদন" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={createApplication}>Save</button></>}>
          <div className="field"><label>আবেদনকারীর নাম</label>
            <input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>আবেদনকৃত শ্রেণি</label>
              <select className="sel" style={{ width: '100%' }} value={form.cls} onChange={(e) => setForm({ ...form, cls: e.target.value })}>
                {[...new Set(db.classes.map((c) => c.name))].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field"><label>অভিভাবক</label>
              <input className="inp" style={{ width: '100%' }} value={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.value })} />
            </div>
            <div className="field"><label>মোবাইল</label>
              <input className="inp" style={{ width: '100%' }} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="01711-000000" />
            </div>
            <div className="field"><label>ডকুমেন্ট</label>
              <select className="sel" style={{ width: '100%' }} value={form.docs || 'Incomplete'} onChange={(e) => setForm({ ...form, docs: e.target.value })}>
                {['Incomplete', 'Complete'].map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}

    </>
  )
}

/* ── Certificates ────────────────────────────────── */
function CertificateDoc({ db, name }) {
  const st = db.students.find((x) => x.name === name)
  return (
    <PrintDoc db={db} title="সার্টিফিকেট / Certificate" meta={name}>
      <div style={{ textAlign: 'center', letterSpacing: 2, fontWeight: 700 }}>TESTIMONIAL</div>
      <p className="pd-mt" style={{ lineHeight: 1.9 }}>
        This is to certify that <b>{name}</b>, son/daughter of {st?.guardian || '—'}, was a regular student of this
        institution in {st ? `${st.cls} (Section ${st.sec})` : '—'} during the session {db.settings?.session || new Date().getFullYear()}. To the best of my knowledge he bears a
        good moral character and did not take part in any activity subversive of discipline.
      </p>
      <div className="pd-sign">
        <span>{'Date: ' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
        <span>Principal</span>
      </div>
    </PrintDoc>
  )
}

export function Certificates() {
  const { toast } = useApp()
  const { db, issueCertificate } = useData()
  const print = usePrint()
  const rows = db.certificates
  const students = db.students
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ type: 'Testimonial', student: students[0]?.name || '', note: '' })
  const [previewName, setPreviewName] = useState(students[0]?.name || '')
  React.useEffect(() => {
    if (!students.length) return
    setForm((f) => (f.student ? f : { ...f, student: students[0].name }))
    setPreviewName((n) => n || students[0].name)
  }, [students.length])
  const issue = () => {
    const st = db.students.find((s) => s.name === form.student)
    issueCertificate({ type: form.type, student: form.student, cls: st ? `${st.cls} (${st.sec})` : '—' })
    setPreviewName(form.student)
    setOpen(false)
    toast(`${form.type} ইস্যু হয়েছে — ${form.student}`)
  }
  return (
    <>
      <PageHead
        title="সার্টিফিকেট / Certificates"
        sub="টেস্টিমোনিয়াল, TC, চরিত্র ও উপস্থিতি সনদ"
        actions={<button className="btn primary" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> ইস্যু করুন</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <Card noBody title="ইস্যুকৃত সার্টিফিকেট">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>ID</th><th>Type</th><th>Student</th><th>Class</th><th>Date</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td><td><Badge tone="blue">{c.type}</Badge></td><td><b>{c.student}</b></td>
                    <td>{c.cls}</td><td className="hint">{c.date}</td>
                    <td><Badge tone={c.status === 'Issued' ? 'green' : c.status === 'Pending' ? 'amber' : 'gray'}>{c.status}</Badge></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn sm" onClick={() => { setPreviewName(c.student); toast(`${c.student}-এর সার্টিফিকেট প্রিভিউ`) }}>Preview</button>
                        <button className="btn sm" onClick={() => print(<CertificateDoc db={db} name={c.student} />, 'সার্টিফিকেট / Certificate')}>Print</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="সার্টিফিকেট প্রিভিউ" sub="Testimonial template">
          <div style={{ border: '2px solid #1e3c72', borderRadius: 12, padding: 20, background: '#fbfcfe' }}>
            <div style={{ textAlign: 'center', borderBottom: '2px solid #f5b301', paddingBottom: 10, marginBottom: 14 }}>
              <b style={{ fontSize: 13.5, color: '#1e3c72' }}>{String(db.settings?.name || '').toUpperCase()}</b>
              <div className="hint" style={{ fontSize: 10.5 }}>{db.settings?.address || ''} · EIIN {db.settings?.eiin || '—'}</div>
            </div>
            <div style={{ textAlign: 'center', letterSpacing: 2, fontSize: 12, fontWeight: 700, color: '#b45309', marginBottom: 12 }}>TESTIMONIAL</div>
            <p style={{ fontSize: 12, lineHeight: 1.9, color: '#3b4a66', margin: 0 }}>
              This is to certify that <b>{previewName}</b>, son/daughter of {db.students.find((x) => x.name === previewName)?.guardian || '—'}, was a regular student of this
              institution in {(() => { const st = db.students.find((x) => x.name === previewName); return st ? `${st.cls} (Section ${st.sec})` : '—' })()} during the session {db.settings?.session || new Date().getFullYear()}. To the best of my knowledge he bears a
              good moral character and did not take part in any activity subversive of discipline.
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26, fontSize: 10.5, color: '#6b7a94' }}>
              <span>Date: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span><span style={{ borderTop: '1px solid #9bb0cf', paddingTop: 3 }}>Principal</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button className="btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => {
              if (!previewName) { toast('আগে একজন শিক্ষার্থী নির্বাচন করুন', 'error'); return }
              const type = form.type || 'Testimonial'
              issueCertificate({ type, student: previewName, cls: (() => { const st = db.students.find((x) => x.name === previewName); return st ? `${st.cls} (${st.sec})` : '—' })(), status: 'Draft' })
              toast(`ড্রাফট ডাটাবেজে সেভ হয়েছে — ${previewName}`)
            }}><Icon name="save" size={14} /> Save Draft</button>
            <button className="btn primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => print(<CertificateDoc db={db} name={previewName} />, 'সার্টিফিকেট / Certificate')}><Icon name="print" size={14} /> Print</button>
          </div>
        </Card>
      </div>

      {open && (
        <Modal title="নতুন সার্টিফিকেট" onClose={() => setOpen(false)}
          footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" onClick={issue}>Issue</button></>}>
          <div className="field"><label>Certificate Type</label>
            <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {['Testimonial', 'Transfer Certificate', 'Character Certificate', 'Attendance Certificate'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field"><label>Student</label>
            <select className="sel" style={{ width: '100%' }} value={form.student} onChange={(e) => setForm({ ...form, student: e.target.value })}>
              {students.map((s) => <option key={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="field"><label>Remarks (optional)</label><textarea className="inp" rows={3} style={{ width: '100%' }} /></div>
        </Modal>
      )}
    </>
  )
}

/* ── Scholarships ────────────────────────────────── */
export function Scholarships() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const scholarships = db.scholarships
  const [form, setForm] = useState(null)
  const total = scholarships.filter((s) => s.status === 'Active').reduce((a, s) => a + s.amount, 0)
  const save = () => {
    const st = db.students.find((s) => s.id === form.studentId)
    if (!st) { toast('শিক্ষার্থী নির্বাচন করুন', 'error'); return }
    patch('scholarships', (rows) => [{
      id: 'SCH-' + (rows.length + 1), name: st.name, cls: `${st.cls} (${st.sec})`,
      type: form.type, percent: Number(form.percent), amount: Number(form.amount), source: form.source, status: 'Active',
    }, ...rows])
    setForm(null)
    toast(`${st.name}-কে বৃত্তি দেওয়া হয়েছে`)
  }
  return (
    <>
      <PageHead
        title="বৃত্তি ও ফি ছাড় / Scholarships & Waiver"
        sub="মেধা বৃত্তি, আর্থিক সহায়তা ও ভাইবোন ডিসকাউন্ট"
        actions={<button className="btn primary" onClick={() => setForm({ studentId: db.students[0]?.id, type: 'Merit Scholarship', percent: 50, amount: 1250, source: 'Institute Fund' })}><Icon name="plus" size={15} /> বৃত্তি বরাদ্দ</button>}
      />
      <div className="stats">
        <Stat label="সক্রিয় বৃত্তি" value={scholarships.filter((s) => s.status === 'Active').length} icon={<Icon name="scholarship" size={20} />} />
        <Stat label="মাসিক ছাড়" value={money(total)} icon={<Icon name="money" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="উপকারভোগী" value={scholarships.length} icon={<Icon name="students" size={20} />} tone="#eaf1ff" color="#2a5298" />
        <Stat label="বার্ষিক বাজেট" value={money(total * 12)} icon={<Icon name="wallet" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <Card noBody title="বৃত্তির তালিকা">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Student</th><th>Class</th><th>Type</th><th>Waiver</th><th>Monthly</th><th>Source</th><th>Status</th></tr></thead>
            <tbody>
              {scholarships.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><div className="person"><Avatar name={s.name} size={28} /><b>{s.name}</b></div></td>
                  <td>{s.cls}</td>
                  <td><Badge tone="blue">{s.type}</Badge></td>
                  <td><b>{s.percent}%</b></td>
                  <td>{money(s.amount)}</td>
                  <td className="hint">{s.source}</td>
                  <td><Badge tone={s.status === 'Active' ? 'green' : 'gray'}>{s.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title="বৃত্তি বরাদ্দ / Assign Scholarship" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Assign</button></>}>
          <div className="field"><label>Student</label>
            <select className="sel" style={{ width: '100%' }} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {db.students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.cls}</option>)}
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Type</label>
              <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['Merit Scholarship', 'Financial Aid', 'Board Stipend', 'Sibling Discount'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Waiver %</label><input className="inp" type="number" style={{ width: '100%' }} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value, amount: Math.round(2500 * Number(e.target.value) / 100) })} /></div>
            <div className="field"><label>Monthly amount</label><input className="inp" type="number" style={{ width: '100%' }} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="field"><label>Source</label>
              <select className="sel" style={{ width: '100%' }} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {['Institute Fund', 'Govt. of Bangladesh', 'Alumni Fund'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Inventory ───────────────────────────────────── */
export function Inventory() {
  const { toast } = useApp()
  const { db, patch, updateInventory } = useData()
  const inventory = db.inventory
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const rows = inventory.filter((i) => [i.item, i.cat].join(' ').toLowerCase().includes(q.toLowerCase()))
  const totalValue = inventory.reduce((a, i) => a + i.value, 0)
  return (
    <>
      <PageHead
        title="সম্পদ ও ইনভেন্টরি / Inventory & Assets"
        sub="আসবাব, ল্যাব যন্ত্রপাতি, কম্পিউটার ও ক্রীড়া সামগ্রী"
        actions={
          <>
            <button className="btn" onClick={() => {
              const csv = 'ID,Item,Category,Qty,Good,Repair,Damaged,Value\n' + inventory.map((i) => [i.id, `"${i.item}"`, i.cat, i.qty, i.good, i.repair, i.damaged, i.value].join(',')).join('\n')
              const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
              const a = document.createElement('a'); a.href = url; a.download = 'inventory.csv'; a.click(); URL.revokeObjectURL(url)
              toast('Inventory report ডাউনলোড হয়েছে')
            }}><Icon name="download" size={15} /> Export</button>
            <button className="btn primary" onClick={() => setForm({ item: '', cat: 'Furniture', qty: 10, good: 10, repair: 0, damaged: 0, value: 10000 })}><Icon name="plus" size={15} /> আইটেম যোগ</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="মোট আইটেম" value={inventory.reduce((a, i) => a + i.qty, 0)} icon={<Icon name="inventory" size={20} />} />
        <Stat label="ভালো অবস্থায়" value={inventory.reduce((a, i) => a + i.good, 0)} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="মেরামত দরকার" value={inventory.reduce((a, i) => a + i.repair, 0)} icon={<Icon name="edit" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="মোট মূল্য" value={money(totalValue)} icon={<Icon name="wallet" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <Card noBody title="স্টক তালিকা" action={<SearchBox value={q} onChange={setQ} placeholder="আইটেম / ক্যাটাগরি…" />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Item</th><th>Category</th><th>Qty</th><th>Good</th><th>Repair</th><th>Damaged</th><th>Condition</th><th>Value</th><th></th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td>{i.id}</td><td><b>{i.item}</b></td><td><Badge tone="blue">{i.cat}</Badge></td>
                  <td>{i.qty}</td><td>{i.good}</td><td>{i.repair}</td><td>{i.damaged}</td>
                  <td style={{ minWidth: 120 }}><Progress value={(i.good / i.qty) * 100} /></td>
                  <td>{money(i.value)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" onClick={() => { updateInventory(i.id, { good: Math.min(i.qty, i.good + 1) }); toast(`${i.item} — good +1`) }}>+1</button>
                      <button className="btn sm" onClick={() => { updateInventory(i.id, { repair: i.repair + 1 }); toast(`${i.item} — মেরামতে পাঠানো হয়েছে`) }}>Repair</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title="নতুন আইটেম / Add Item" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.item.trim()) { toast('আইটেমের নাম দিন', 'error'); return }
              patch('inventory', (rows) => [{ id: 'INV-N' + (rows.length + 1), ...form }, ...rows])
              toast('নতুন আইটেম যোগ হয়েছে')
              setForm(null)
            }}>Save</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Item name</label><input className="inp" style={{ width: '100%' }} value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} /></div>
            <div className="field"><label>Category</label>
              <select className="sel" style={{ width: '100%' }} value={form.cat} onChange={(e) => setForm({ ...form, cat: e.target.value })}>
                {['Furniture', 'Laboratory', 'ICT Lab', 'Sports', 'Stationery'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Quantity</label><input className="inp" type="number" style={{ width: '100%' }} value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value), good: Number(e.target.value) })} /></div>
            <div className="field"><label>Value (৳)</label><input className="inp" type="number" style={{ width: '100%' }} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Events ──────────────────────────────────────── */
export function Events() {
  const { toast } = useApp()
  const { db, patch, registerEvent } = useData()
  const events = db.events
  const [form, setForm] = useState(null)
  return (
    <>
      <PageHead
        title="ইভেন্ট ও ক্যালেন্ডার / Events"
        sub="ক্রীড়া, সাংস্কৃতিক, একাডেমিক ও ছুটির তালিকা"
        actions={<button className="btn primary" onClick={() => setForm({ title: '', en: '', start: '', end: '', venue: '', type: 'Academic', seats: 500, reg: 0 })}><Icon name="plus" size={15} /> নতুন ইভেন্ট</button>}
      />
      <div className="grid-3">
        {events.map((e) => (
          <Card key={e.id} title={e.title} sub={e.en}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <Badge tone={e.type === 'Holiday' ? 'red' : e.type === 'Sports' ? 'green' : e.type === 'Academic' ? 'blue' : 'amber'}>{e.type}</Badge>
              <Badge tone="gray">{e.venue}</Badge>
            </div>
            <dl className="kv" style={{ gridTemplateColumns: '78px 1fr', fontSize: 12.4 }}>
              <dt>Start</dt><dd>{e.start}</dd>
              <dt>End</dt><dd>{e.end}</dd>
              {e.seats > 0 && <><dt>Seats</dt><dd>{e.reg}/{e.seats} registered</dd></>}
            </dl>
            {e.seats > 0 && <div style={{ marginTop: 10 }}><Progress value={(e.reg / e.seats) * 100} /></div>}
            <div style={{ display: 'flex', gap: 7, marginTop: 13 }}>
              <button className="btn sm" onClick={() => { registerEvent(e.id); toast(`${e.en} — রেজিস্ট্রেশন হয়েছে (${e.reg + 1}/${e.seats})`) }}>Register +1</button>
              <button className="btn sm" onClick={() => toast(`${e.en} — ${e.reg} জনকে SMS রিমাইন্ডার পাঠানো হয়েছে`)}><Icon name="send" size={12} /></button>
            </div>
          </Card>
        ))}
      </div>

      {form && (
        <Modal title="নতুন ইভেন্ট / New Event" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.en.trim() && !form.title.trim()) { toast('ইভেন্টের নাম দিন', 'error'); return }
              patch('events', (rows) => [{ id: 'EV-' + (10 + rows.length), title: form.title || form.en, ...form }, ...rows])
              toast('ইভেন্ট তৈরি হয়েছে'); setForm(null)
            }}>Create</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>শিরোনাম (বাংলা)</label><input className="inp" style={{ width: '100%' }} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div className="field"><label>Title (English)</label><input className="inp" style={{ width: '100%' }} value={form.en} onChange={(e) => setForm({ ...form, en: e.target.value })} /></div>
            <div className="field"><label>Start</label><input className="inp" type="date" style={{ width: '100%' }} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></div>
            <div className="field"><label>End</label><input className="inp" type="date" style={{ width: '100%' }} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></div>
            <div className="field"><label>Venue</label><input className="inp" style={{ width: '100%' }} value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></div>
            <div className="field"><label>Seats</label><input className="inp" type="number" style={{ width: '100%' }} value={form.seats} onChange={(e) => setForm({ ...form, seats: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Feedback ────────────────────────────────────── */
export function Feedback() {
  const { toast } = useApp()
  const { db, addFeedback, setFeedbackStatus } = useData()
  const rows = db.feedback
  const [text, setText] = useState('')
  const [rating, setRating] = useState(5)
  const avg = (rows.reduce((a, r) => a + r.rating, 0) / Math.max(1, rows.length)).toFixed(2)
  const submit = () => {
    if (!text.trim()) { toast('মতামত লিখুন', 'error'); return }
    addFeedback({ from: 'You', role: 'Guardian', cls: db.classes[0] ? `${db.classes[0].name} (${db.classes[0].section})` : '—', rating, text })
    setText('')
    toast('ধন্যবাদ! আপনার মতামত জমা হয়েছে')
  }
  return (
    <>
      <PageHead title="মতামত ও রিভিউ / Feedback" sub="অভিভাবক, শিক্ষার্থী ও শিক্ষকদের মতামত" />
      <div className="stats">
        <Stat label="গড় রেটিং" value={avg} icon={<Icon name="star" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="মোট রিভিউ" value={rows.length} icon={<Icon name="feedback" size={20} />} />
        <Stat label="প্রকাশিত" value={rows.filter((r) => r.status === 'Published').length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="অপেক্ষমাণ" value={rows.filter((r) => r.status === 'Pending').length} icon={<Icon name="clock" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <div className="grid-2" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
        <div className="stack">
          {rows.map((f) => (
            <Card key={f.id}>
              <div style={{ display: 'flex', gap: 11 }}>
                <Avatar name={f.from} size={34} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div><b style={{ fontSize: 13 }}>{f.from}</b> <span className="hint">· {f.role}{f.cls !== '—' ? ` · ${f.cls}` : ''}</span></div>
                    <div style={{ display: 'flex', gap: 2 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Icon key={n} name="star" size={12} style={{ color: n <= f.rating ? '#f5b301' : '#dbe3ee' }} />
                      ))}
                    </div>
                  </div>
                  <p style={{ margin: '7px 0 0', fontSize: 12.9, color: '#4a5872', lineHeight: 1.7 }}>{f.text}</p>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
                    <span className="hint">{f.date}</span>
                    <Badge tone={f.status === 'Published' ? 'green' : 'amber'}>{f.status}</Badge>
                    {f.status === 'Pending' && <button className="btn sm" onClick={() => { setFeedbackStatus(f.id, 'Published'); toast('রিভিউ প্রকাশিত হয়েছে') }}>Publish</button>}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
        <Card title="আপনার মতামত দিন" sub="Your feedback helps us improve">
          <div className="field"><label>Rating</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setRating(n)} className="btn sm" style={{ background: n <= rating ? '#fdf3e3' : '#fff', borderColor: n <= rating ? '#f5b301' : '#e5eaf2' }}>
                  <Icon name="star" size={14} style={{ color: n <= rating ? '#f5b301' : '#c3cfe3' }} />
                </button>
              ))}
            </div>
          </div>
          <div className="field"><label>মতামত</label>
            <textarea className="inp" rows={4} style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} placeholder="বিদ্যালয় সম্পর্কে আপনার অভিজ্ঞতা লিখুন…" />
          </div>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={submit}><Icon name="send" size={15} /> জমা দিন</button>
          <div className="divider" />
          <div className="hint">মতামত যাচাইয়ের পর নোটিশ বোর্ডে প্রকাশ করা হয়।</div>
        </Card>
      </div>
    </>
  )
}


/* online-class actions — clipboard, recording and CSV export really happen */
function copyClassLink(c, toast) {
  const link = c.link || ''
  if (!link) { toast('এই ক্লাসের লিংক সেট করা নেই', 'error'); return }
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(link).then(() => toast('লিংক কপি হয়েছে')).catch(() => toast('লিংক: ' + link))
  } else { toast('লিংক: ' + link) }
}

function openRecording(c, toast) {
  if (!c.recording) { toast('এই ক্লাসের রেকর্ডিং সংরক্ষিত নেই', 'error'); return }
  window.open(c.recording, '_blank', 'noopener')
}

function downloadClassCsv(c, toast) {
  const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, "'") + '"'
  const csv = ['id,title,teacher,joined,capacity',
    [cell(c.id), cell(c.title), cell(c.teacher), c.joined, c.capacity].join(',')].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'online-' + c.id + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
  toast('উপস্থিতি রিপোর্ট CSV ডাউনলোড হয়েছে')
}

/* ── Online Classes ──────────────────────────────── */
export function OnlineClasses() {
  const { toast } = useApp()
  const { db, joinOnlineClass, addOnlineClass } = useData()
  const onlineClasses = db.onlineClasses
  const [form, setForm] = useState(null)
  const live = onlineClasses.find((c) => c.status === 'Live')
  return (
    <>
      <PageHead
        title="অনলাইন ক্লাস / Online Classes"
        sub="লাইভ ক্লাস, রেকর্ডিং ও ক্লাস লিংক"
        actions={<button className="btn primary" onClick={() => setForm({ title: '', subject: db.subjects[0]?.name || '', cls: db.classes[0] ? `${db.classes[0].name} (${db.classes[0].section})` : '', teacher: db.teachers[0]?.name || '', time: '', mins: 45, capacity: 40 })}><Icon name="plus" size={15} /> Schedule Class</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
        <div className="stack">
          {onlineClasses.map((c) => (
            <Card key={c.id}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: c.status === 'Live' ? '#fdecec' : '#eaf1ff', color: c.status === 'Live' ? '#b91c1c' : '#2a5298', display: 'grid', placeItems: 'center', flex: '0 0 44px' }}>
                  <Icon name="video" size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <b style={{ fontSize: 13.6 }}>{c.title}</b>
                  <div className="hint">{c.cls} · {c.teacher} · {c.time} · {c.mins} min</div>
                </div>
                <Badge tone={c.status === 'Live' ? 'red' : c.status === 'Upcoming' ? 'amber' : 'gray'}>{c.status === 'Live' ? 'LIVE' : c.status}</Badge>
              </div>
              {c.status !== 'Upcoming' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
                  <Progress value={(c.joined / c.capacity) * 100} />
                  <span className="hint" style={{ whiteSpace: 'nowrap' }}>{c.joined}/{c.capacity} joined</span>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
                {c.status === 'Live' && <button className="btn sm primary" onClick={() => { joinOnlineClass(c.id); toast('লাইভ ক্লাসে যোগ দেওয়া হয়েছে') }}>Join Now</button>}
                {c.status === 'Upcoming' && (
                  <button className="btn sm" onClick={copyClassLink.bind(null, c, toast)}>Copy Link</button>
                )}
                {c.status === 'Completed' && (
                  <button className="btn sm" onClick={() => openRecording(c, toast)}>Watch Recording</button>
                )}
                <button className="btn sm" onClick={() => downloadClassCsv(c, toast)}>Attendance</button>
              </div>
            </Card>
          ))}
        </div>
        <div className="stack">
          <Card title="লাইভ ক্লাস যোগদান" sub={live?.cls || (db.classes[0] ? `${db.classes[0].name} (${db.classes[0].section})` : '—')}>
            <div style={{ textAlign: 'center', padding: 10 }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fdecec', color: '#b91c1c', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
                <Icon name="video" size={28} />
              </div>
              <h4 style={{ fontSize: 15 }}>{live ? live.title : 'কোনো লাইভ ক্লাস নেই'}</h4>
              <p className="hint" style={{ marginTop: 5 }}>{live ? `${live.teacher} · ${live.joined}/${live.capacity} joined` : 'পরবর্তী ক্লাসের জন্য অপেক্ষা করুন'}</p>
              <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} disabled={!live} onClick={() => { joinOnlineClass(live.id); toast('ক্লাসে যোগ দেওয়া হয়েছে') }}>Join Class</button>
            </div>
          </Card>
          <Card title="প্ল্যাটফর্ম সেটিংস" sub="Meeting provider">
            {['Google Meet', 'Zoom', 'Jitsi (self-hosted)'].map((p, i) => (
              <label className="check" key={p} style={{ display: 'flex', marginBottom: 9, justifyContent: 'space-between' }}>
                <span>{p}</span><input type="radio" name="meet" defaultChecked={i === 0} />
              </label>
            ))}
            <div className="divider" />
            <label className="check"><input type="checkbox" defaultChecked /> Auto-record all classes</label>
          </Card>
        </div>
      </div>

      {form && (
        <Modal title="Schedule Online Class" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.title.trim()) { toast('ক্লাসের শিরোনাম দিন', 'error'); return }
              addOnlineClass(form); toast('ক্লাস শিডিউল হয়েছে'); setForm(null)
            }}>Schedule</button></>}>
          <div className="field"><label>Title</label><input className="inp" style={{ width: '100%' }} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Physics — Chapter 5 (Live)" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Subject</label>
              <select className="sel" style={{ width: '100%' }} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                {db.subjects.map((x) => <option key={x.id}>{x.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Teacher</label>
              <select className="sel" style={{ width: '100%' }} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })}>
                {db.teachers.map((t) => <option key={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Date & time</label><input className="inp" style={{ width: '100%' }} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
            <div className="field"><label>Duration (min)</label><input className="inp" type="number" style={{ width: '100%' }} value={form.mins} onChange={(e) => setForm({ ...form, mins: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Alumni ──────────────────────────────────────── */
export function Alumni() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const alumni = db.alumni
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null)
  const rows = alumni.filter((a) => [a.name, a.batch, a.now, a.city].join(' ').toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead
        title="প্রাক্তন শিক্ষার্থী / Alumni"
        sub="প্রাক্তনদের ডেটাবেস, ব্যাচ ও পেশাগত তথ্য"
        actions={<button className="btn primary" onClick={() => setForm({ name: '', batch: '', cls: 'Science', now: '', city: '', contact: '' })}><Icon name="plus" size={15} /> Add Alumni</button>}
      />
      <div className="stats">
        <Stat label="মোট অ্যালামনাই" value={alumni.length} icon={<Icon name="alumni" size={20} />} />
        <Stat label="যোগাযোগসহ" value={alumni.filter((a) => a.contact).length} icon={<Icon name="users" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="সর্বশেষ ব্যাচ" value={String(alumni.reduce((m, a) => Math.max(m, Number(a.batch) || 0), 0) || '—')} icon={<Icon name="calendar" size={20} />} tone="#eaf1ff" color="#2a5298" />
        <Stat label="অ্যালামনাই ফান্ড" value={db.settings.alumniFund ? money(db.settings.alumniFund) : '—'} icon={<Icon name="wallet" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <Card noBody title="নিবন্ধিত অ্যালামনাই" action={<SearchBox value={q} onChange={setQ} placeholder="নাম / ব্যাচ / পেশা…" />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Name</th><th>Batch</th><th>Group</th><th>Currently</th><th>City</th><th>Contact</th><th></th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td><div className="person"><Avatar name={a.name} size={30} /><b>{a.name}</b></div></td>
                  <td><Badge tone="blue">{a.batch}</Badge></td>
                  <td>{a.cls}</td><td>{a.now}</td><td>{a.city}</td>
                  <td className="hint">{a.contact}</td>
                  <td><button className="btn sm" onClick={() => toast(`${a.name} — বিস্তারিত প্রোফাইল`)}>Profile</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title="Add Alumni" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.name.trim()) { toast('নাম দিন', 'error'); return }
              patch('alumni', (rows) => [{ id: 'AL-' + (600 + rows.length), ...form }, ...rows])
              toast('অ্যালামনাই যোগ হয়েছে'); setForm(null)
            }}>Save</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Batch</label><input className="inp" style={{ width: '100%' }} value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} /></div>
            <div className="field"><label>Group</label>
              <select className="sel" style={{ width: '100%' }} value={form.cls} onChange={(e) => setForm({ ...form, cls: e.target.value })}>
                {['Science', 'Business Studies', 'Humanities'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>City</label><input className="inp" style={{ width: '100%' }} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Currently</label><input className="inp" style={{ width: '100%' }} value={form.now} onChange={(e) => setForm({ ...form, now: e.target.value })} placeholder="BSc in CSE, RU" /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Contact</label><input className="inp" style={{ width: '100%' }} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Audit Log ───────────────────────────────────── */
export function AuditLog() {
  const { toast } = useApp()
  const { db } = useData()
  const [q, setQ] = useState('')
  const rows = db.audit.filter((l) => [l.user, l.action, l.detail].join(' ').toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <PageHead
        title="অডিট লগ / Audit Trail"
        sub="সিস্টেমের প্রতিটি গুরুত্বপূর্ণ কার্যক্রমের রেকর্ড"
        actions={<button className="btn" onClick={() => {
          const csv = 'ID,Time,User,Action,Detail,IP,Level\n' + rows.map((l) => [l.id, l.time, l.user, l.action, `"${l.detail}"`, l.ip, l.level].join(',')).join('\n')
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
          const a = document.createElement('a'); a.href = url; a.download = 'audit-log.csv'; a.click(); URL.revokeObjectURL(url)
          toast('Audit log এক্সপোর্ট হয়েছে')
        }}><Icon name="download" size={15} /> Export Log</button>}
      />
      <Card noBody title="সাম্প্রতিক কার্যক্রম" sub={`${rows.length} entries · live`} action={<SearchBox value={q} onChange={setQ} placeholder="ইউজার / অ্যাকশন…" />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Time</th><th>User</th><th>Action</th><th>Detail</th><th>IP</th><th>Level</th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.id}</td><td className="hint" style={{ whiteSpace: 'nowrap' }}>{l.time}</td>
                  <td>{l.user}</td>
                  <td><b>{l.action}</b></td>
                  <td className="hint wrap">{l.detail}</td>
                  <td>{l.ip}</td>
                  <td><Badge tone={l.level === 'Warning' ? 'amber' : l.level === 'Success' ? 'green' : 'blue'}>{l.level}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

/* ── Backup ──────────────────────────────────────── */
export function Backup() {
  const { toast } = useApp()
  const { db, runBackup, restoreBackup } = useData()
  const history = db.backups
  const dbSize = (JSON.stringify(db).length / 1024 / 1024).toFixed(2) + ' MB'
  const lastBackup = history[0]?.date || '—'
  return (
    <>
      <PageHead
        title="ডেটা ব্যাকআপ / Backup & Restore"
        sub="স্বয়ংক্রিয় ব্যাকআপ, ম্যানুয়াল স্ন্যাপশট ও রিস্টোর"
        actions={<button className="btn primary" onClick={async () => {
          toast('Postgres থেকে স্ন্যাপশট নেওয়া হচ্ছে…')
          try { const r = await runBackup(); toast(`ব্যাকআপ সম্পন্ন · ${r.size} MB`) }
          catch (e) { toast('ব্যাকআপ ব্যর্থ: ' + String(e.message || e), 'error') }
        }}><Icon name="backup" size={15} /> Backup Now</button>}
      />
      <div className="grid-3" style={{ marginBottom: 16 }}>
        <Stat label="শেষ ব্যাকআপ" value={history[0]?.date || '—'} icon={<Icon name="clock" size={20} />} />
        <Stat label="সাইজ" value={dbSize} icon={<Icon name="inventory" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="ফ্রিকোয়েন্সি" value={db.settings.backupFrequency || '—'} icon={<Icon name="calendar" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <div className="grid-2">
        <Card noBody title="ব্যাকআপ হিস্টরি">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Size</th><th>Type</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.date}>
                    <td>{h.date}</td><td>{h.size}</td><td><Badge tone="blue">{h.type}</Badge></td>
                    <td><Badge tone="green">{h.status}</Badge></td>
                    <td><button className="btn sm" onClick={async () => { await restoreBackup(h); toast(`${h.date} · Postgres থেকে রি-সিঙ্ক হয়েছে`) }}>Re-sync</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="স্টোরেজ ও সেটিংস" sub="Firebase · Firestore">
          <dl className="kv">
            <dt>Provider</dt><dd>{db.settings.backupProvider || '—'}</dd>
            <dt>Retention</dt><dd>{db.settings.backupRetention || '—'}</dd>
            <dt>Encryption</dt><dd>{db.settings.backupEncryption || '—'}</dd>
            <dt>Last verify</dt><dd>{lastBackup} · OK</dd>
          </dl>
          <div className="divider" />
          <label className="check" style={{ marginBottom: 8 }}><input type="checkbox" defaultChecked /> Automatic nightly backup</label>
          <label className="check" style={{ marginBottom: 8 }}><input type="checkbox" defaultChecked /> Keep 30 days history</label>
          <label className="check"><input type="checkbox" /> Include uploaded documents</label>
        </Card>
      </div>
    </>
  )
}

/* ── Branches ────────────────────────────────────── */
export function Branches() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const campuses = db.branches
  const [form, setForm] = useState(null)
  return (
    <>
      <PageHead
        title="শাখা / Branches & Campuses"
        sub="মাল্টি-ক্যাম্পাস ম্যানেজমেন্ট"
        actions={<button className="btn primary" onClick={() => setForm({ name: '', place: '', principal: '', students: 0, staff: 0, status: 'Setup' })}><Icon name="plus" size={15} /> নতুন শাখা</button>}
      />
      <div className="grid-3">
        {campuses.map((c) => (
          <Card key={c.id} title={c.name} sub={c.place}>
            <dl className="kv" style={{ gridTemplateColumns: '82px 1fr', fontSize: 12.5 }}>
              <dt>Branch ID</dt><dd>{c.id}</dd>
              <dt>Principal</dt><dd>{c.principal}</dd>
              <dt>Students</dt><dd>{c.students}</dd>
              <dt>Staff</dt><dd>{c.staff}</dd>
              <dt>Status</dt><dd><Badge tone={c.status === 'Active' ? 'green' : 'amber'}>{c.status}</Badge></dd>
            </dl>
            <button className="btn sm" style={{ marginTop: 13 }} onClick={() => toast(`${c.name}-এ সুইচ করা হয়েছে (${c.students} জন শিক্ষার্থী)`)}>Switch View</button>
          </Card>
        ))}
      </div>

      {form && (
        <Modal title="নতুন শাখা / New Branch" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.name.trim()) { toast('শাখার নাম দিন', 'error'); return }
              patch('branches', (rows) => [{ id: 'BR-0' + (rows.length + 1), ...form }, ...rows])
              toast('শাখা যোগ হয়েছে'); setForm(null)
            }}>Create</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Branch name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Place</label><input className="inp" style={{ width: '100%' }} value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></div>
            <div className="field"><label>Principal</label><input className="inp" style={{ width: '100%' }} value={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.value })} /></div>
            <div className="field"><label>Students</label><input className="inp" type="number" style={{ width: '100%' }} value={form.students} onChange={(e) => setForm({ ...form, students: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Gate & Visitor ──────────────────────────────── */
export function Gate() {
  const { toast } = useApp()
  const { db, addGateLog } = useData()
  const gateLogs = db.gate
  const [form, setForm] = useState(null)
  return (
    <>
      <PageHead
        title="গেট ও ভিজিটর / Gate & Visitor Log"
        sub="ID কার্ড স্ক্যান, অভিভাবক OTP ও ভিজিটর পাস"
        actions={<button className="btn primary" onClick={() => setForm({ name: '', role: 'Guardian', type: 'In', method: 'Visitor Pass', device: 'Gate-1' })}><Icon name="plus" size={15} /> Add Entry</button>}
      />
      <div className="stats">
        <Stat label="আজ প্রবেশ" value={gateLogs.filter((g) => g.type === 'In').length} icon={<Icon name="gate" size={20} />} />
        <Stat label="আজ বহির্গমন" value={gateLogs.filter((g) => g.type === 'Out').length} icon={<Icon name="logout" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="ভিজিটর" value={gateLogs.filter((g) => g.role === 'Guardian').length} icon={<Icon name="id" size={20} />} tone="#eaf1ff" color="#2a5298" />
        <Stat label="ডিভাইস" value={[...new Set(gateLogs.map((g) => g.device).filter(Boolean))].length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
      </div>
      <Card noBody title="সাম্প্রতিক গেট লগ">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Type</th><th>Time</th><th>Method</th><th>Device</th></tr></thead>
            <tbody>
              {gateLogs.map((g) => (
                <tr key={g.id}>
                  <td>{g.id}</td>
                  <td><div className="person"><Avatar name={g.name} size={26} /><b>{g.name}</b></div></td>
                  <td><Badge tone="blue">{g.role}</Badge></td>
                  <td><Badge tone={g.type === 'In' ? 'green' : 'amber'}>{g.type}</Badge></td>
                  <td>{g.time}</td><td>{g.method}</td><td className="hint">{g.device}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title="গেট এন্ট্রি / New Gate Log" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.name.trim()) { toast('নাম দিন', 'error'); return }
              addGateLog({ method: 'Visitor Pass', device: 'Gate-1', ...form }); toast('গেট লগ যোগ হয়েছে'); setForm(null)
            }}>Save</button></>}>
          <div className="field"><label>Name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Role</label>
              <select className="sel" style={{ width: '100%' }} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {['Student', 'Teacher', 'Guardian', 'Visitor', 'Staff'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Type</label>
              <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['In', 'Out'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Method</label>
              <select className="sel" style={{ width: '100%' }} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                {['ID Card', 'Visitor Pass', 'Guardian OTP'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Device</label>
              <select className="sel" style={{ width: '100%' }} value={form.device} onChange={(e) => setForm({ ...form, device: e.target.value })}>
                {['Gate-1', 'Gate-2'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Meal / Canteen ──────────────────────────────── */
export function Meal() {
  const { toast } = useApp()
  const { db, setMealMenu, setMealSummary, setMealRate } = useData()
  const [form, setForm] = useState(null)
  const [rateForm, setRateForm] = useState(null)
  const [served, setServed] = useState(null)
  const rawMeal = Array.isArray(db.meals) ? db.meals[0] : db.meals
  /* everything below is whatever is stored in the database (erp_docs · key=meals) */
  const mealPlan = {
    rate: rawMeal?.rate ?? 0,
    menu: Array.isArray(rawMeal?.menu) ? rawMeal.menu : [],
    summary: Array.isArray(rawMeal?.summary) ? rawMeal.summary : [],
  }
  const weekStart = new Date()
  weekStart.setDate(weekStart.getDate() - weekStart.getDay())
  const weekLabel = weekStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const maxServed = Math.max(1, ...mealPlan.summary.map((s) => Number(s.served) || 0))
  return (
    <>
      <PageHead
        title="খাবার ও ক্যান্টিন / Meal & Canteen"
        sub={`প্রতি বেলা ${money(mealPlan.rate)} · সাপ্তাহিক মেনু`}
        actions={
          <>
            <button className="btn" onClick={() => setRateForm({ rate: mealPlan.rate })}><Icon name="money" size={15} /> রেট</button>
            <button className="btn primary" onClick={() => setForm({ day: 'Sun', item: '' })}><Icon name="plus" size={15} /> মেনু আপডেট</button>
          </>
        }
      />
      <div className="grid-2">
        <Card noBody title="সাপ্তাহিক মেনু" sub={`Week of ${weekLabel}`}>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Day</th><th>Menu</th></tr></thead>
              <tbody>
                {mealPlan.menu.length === 0 && <tr><td colSpan={2} className="hint">মেনু এখনো সেট করা হয়নি — “মেনু আপডেট” চাপুন</td></tr>}
                {mealPlan.menu.map((m) => (
                  <tr key={m.day}><td><b>{m.day}</b></td><td>{m.item}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="এই সপ্তাহের হিসাব" sub="Served meals & cost">
          {mealPlan.summary.length === 0 && <div className="hint">এখনো কোনো হিসাব নেই</div>}
          {mealPlan.summary.map((s) => (
            <div key={s.day} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 5, alignItems: 'center', gap: 8 }}>
                <b>{s.day}</b>
                <span className="hint" style={{ flex: 1 }}>{s.served} meals · {money(s.cost)}</span>
                <button className="btn sm" onClick={() => setServed({ day: s.day, served: s.served })}>Update</button>
              </div>
              <Progress value={(Number(s.served) || 0) / maxServed * 100} />
            </div>
          ))}
          <div className="divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
            <b>সাপ্তাহিক মোট</b><b style={{ color: '#2a5298' }}>{money(mealPlan.summary.reduce((a, s) => a + (s.cost || 0), 0))}</b>
          </div>
        </Card>
      </div>

      {form && (
        <Modal title="মেনু আপডেট" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.item.trim()) { toast('মেনু লিখুন', 'error'); return }
              setMealMenu(form.day, form.item)
              toast(`${form.day}-এর মেনু আপডেট হয়েছে`); setForm(null)
            }}>Save</button></>}>
          <div className="field"><label>Day</label>
            <select className="sel" style={{ width: '100%' }} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="field"><label>Menu</label><input className="inp" style={{ width: '100%' }} value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} placeholder="Rice, Chicken, Salad" /></div>
        </Modal>
      )}

      {rateForm && (
        <Modal title="প্রতি বেলা রেট" onClose={() => setRateForm(null)}
          footer={<><button className="btn" onClick={() => setRateForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => { setMealRate(rateForm.rate); toast(`রেট ${money(rateForm.rate)} সেভ হয়েছে`); setRateForm(null) }}>Save</button></>}>
          <div className="field"><label>Meal rate (৳)</label>
            <input className="inp" type="number" style={{ width: '100%' }} value={rateForm.rate} onChange={(e) => setRateForm({ ...rateForm, rate: Number(e.target.value) })} />
          </div>
          <div className="hint">রেট বদলালে সাপ্তাহিক খরচ নতুন করে হিসাব হবে।</div>
        </Modal>
      )}

      {served && (
        <Modal title={`${served.day} — বিতরণকৃত মিল`} onClose={() => setServed(null)}
          footer={<><button className="btn" onClick={() => setServed(null)}>Cancel</button>
            <button className="btn primary" onClick={() => { setMealSummary(served.day, Number(served.served) || 0); toast(`${served.day}: ${served.served} meals সেভ হয়েছে`); setServed(null) }}>Save</button></>}>
          <div className="field"><label>Meals served</label>
            <input className="inp" type="number" style={{ width: '100%' }} value={served.served} onChange={(e) => setServed({ ...served, served: e.target.value })} />
          </div>
        </Modal>
      )}
    </>
  )
}

/* ── Notification prefs ──────────────────────────── */
export function NotificationSettings() {
  const { toast } = useApp()
  const { db, toggleNotification, setNotifConfig } = useData()
  const cfg = (Array.isArray(db.notifConfig) ? db.notifConfig[0] : db.notifConfig) || {}
  const notificationPrefs = Array.isArray(db.notifications) ? db.notifications : []
  const on = Object.fromEntries(notificationPrefs.filter(Boolean).map((p) => [p.key, p.enabled]))
  return (
    <>
      <PageHead
        title="নোটিফিকেশন সেটিংস / Notification Preferences"
        sub="কোন ইভেন্টে SMS ও ইন-অ্যাপ নোটিফিকেশন পাবেন"
        actions={<button className="btn primary" onClick={async () => {
          try { await syncNow(); toast('নোটিফিকেশন সেটিংস ডেটাবেজে সেভ হয়েছে') }
          catch (e) { toast('সেভ ব্যর্থ: ' + String(e.message || e), 'error') }
        }}><Icon name="save" size={15} /> Save</button>}
      />
      <div className="grid-2">
        <Card title="SMS / ইন-অ্যাপ অ্যালার্ট">
          {notificationPrefs.map((p) => (
            <div key={p.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, padding: '11px 0', borderBottom: '1px solid #f3f6fa' }}>
              <div>
                <b style={{ fontSize: 13 }}>{p.label}</b>
                <div className="hint">{p.desc}</div>
              </div>
              <button
                onClick={() => toggleNotification(p.key)}
                aria-label={p.label}
                style={{
                  width: 42, height: 23, borderRadius: 999, border: 0, cursor: 'pointer', position: 'relative',
                  background: on[p.key] ? '#2a5298' : '#dbe3ee', transition: '0.18s', flex: '0 0 42px',
                }}
              >
                <span style={{ position: 'absolute', top: 3, left: on[p.key] ? 22 : 3, width: 17, height: 17, borderRadius: '50%', background: '#fff', transition: '0.18s' }} />
              </button>
            </div>
          ))}
        </Card>
        <Card title="চ্যানেল ও সময়" sub="Quiet hours">
          <div className="field"><label>Preferred channel</label>
            <select className="sel" style={{ width: '100%' }} value={cfg.channel || 'SMS + In-app'}
              onChange={(e) => setNotifConfig({ channel: e.target.value })}>
              <option>SMS + In-app</option><option>SMS only</option><option>In-app only</option>
            </select>
          </div>
          <div className="field"><label>Quiet hours (no SMS)</label>
            <div style={{ display: 'flex', gap: 9 }}>
              <input className="inp" type="time" style={{ flex: 1 }} value={cfg.quietFrom || '22:00'} onChange={(e) => setNotifConfig({ quietFrom: e.target.value })} />
              <input className="inp" type="time" style={{ flex: 1 }} value={cfg.quietTo || '07:00'} onChange={(e) => setNotifConfig({ quietTo: e.target.value })} />
            </div>
          </div>
          <div className="field"><label>Language</label>
            <select className="sel" style={{ width: '100%' }} value={cfg.language || 'বাংলা (Bangla)'}
              onChange={(e) => setNotifConfig({ language: e.target.value })}>
              <option>বাংলা (Bangla)</option><option>English</option><option>Both (bilingual)</option>
            </select>
          </div>
          <div className="hint">Quiet hours-এ জরুরি অ্যালার্ট ছাড়া কোনো SMS যাবে না। প্রতিটি পরিবর্তন সাথে সাথে সেভ হয়।</div>
        </Card>
      </div>
    </>
  )
}

/* ── Appearance ──────────────────────────────────── */
export function Appearance() {
  const { theme, setTheme, toast } = useApp()
  const { db, patch } = useData()
  const prefs = db.preferences || {}
  const accent = prefs.accent || '#1e3c72'
  const density = prefs.density || 'Comfortable'
  const fontSize = prefs.fontSize || 'Default (14.5px)'

  /* apply + persist in one go so the choice survives reload and other devices */
  const applyPref = (changes) => {
    patch('preferences', (p) => ({ ...(p || {}), ...changes }))
    if (changes.accent) document.documentElement.style.setProperty('--brand', changes.accent)
    if (changes.density) document.documentElement.setAttribute('data-density', changes.density === 'Compact' ? 'compact' : 'comfortable')
    if (changes.fontSize) document.documentElement.style.setProperty('--font-base', changes.fontSize.startsWith('Large') ? '16px' : '14.5px')
    toast('পছন্দ ডাটাবেজে সেভ হয়েছে')
  }
  const applyAccent = (c) => applyPref({ accent: c })
  const applyDensity = (v) => applyPref({ density: v })
  const applyFont = (v) => applyPref({ fontSize: v })
  return (
    <>
      <PageHead title="অ্যাপিয়ারেন্স / Appearance" sub="থিম, ঘনত্ব ও ব্র্যান্ড কালার" />
      <div className="grid-2">
        <Card title="থিম" sub="Light / Dark / System">
          <div className="grid-3" style={{ gap: 12 }}>
            {[['light', 'Light', '#ffffff', '#1a2340'], ['dark', 'Dark', '#121c31', '#e5ecf7']].map(([k, label, bg, fg]) => (
              <button key={k} onClick={() => setTheme(k)}
                style={{ border: `2px solid ${theme === k ? '#2a5298' : '#e5eaf2'}`, borderRadius: 12, padding: 10, background: '#fff', cursor: 'pointer' }}>
                <div style={{ height: 62, borderRadius: 8, background: bg, border: '1px solid #e5eaf2', display: 'grid', placeItems: 'center', color: fg, fontSize: 11.5, fontWeight: 700 }}>{label}</div>
                <div style={{ fontSize: 12, fontWeight: 600, marginTop: 8 }}>{label} theme</div>
              </button>
            ))}
            <button onClick={() => setTheme('light')} style={{ border: '2px solid #e5eaf2', borderRadius: 12, padding: 10, background: '#fff', cursor: 'pointer' }}>
              <div style={{ height: 62, borderRadius: 8, background: 'linear-gradient(135deg,#fff 50%,#121c31 50%)', border: '1px solid #e5eaf2' }} />
              <div style={{ fontSize: 12, fontWeight: 600, marginTop: 8 }}>System</div>
            </button>
          </div>
          <div className="divider" />
          <div className="hint">ডার্ক মোড পুরো অ্যাপে প্রযোজ্য হবে, পছন্দ ব্রাউজারে সেভ থাকবে।</div>
        </Card>
        <Card title="ব্র্যান্ড ও ঘনত্ব" sub="Institute branding (ডাটাবেজে সেভ হয়)">
          <div className="field"><label>Accent color</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {['#1e3c72', '#0f766e', '#7c2d12', '#4c1d95', '#166534'].map((c) => (
                <button key={c} title={c} onClick={() => { setTheme(theme); applyAccent(c) }}
                  style={{ width: 30, height: 30, borderRadius: 8, background: c, cursor: 'pointer', border: accent === c ? '2px solid #f5b301' : '2px solid transparent' }} />
              ))}
            </div>
          </div>
          <div className="field"><label>Table density</label>
            <select className="sel" style={{ width: '100%' }} value={density} onChange={(e) => applyDensity(e.target.value)}>
              <option>Comfortable</option><option>Compact</option>
            </select>
          </div>
          <div className="field"><label>Font size</label>
            <select className="sel" style={{ width: '100%' }} value={fontSize} onChange={(e) => applyFont(e.target.value)}>
              <option>Default (14.5px)</option><option>Large (16px)</option>
            </select>
          </div>
          <div className="hint">এই পছন্দগুলো ব্রাউজারে ও ডাটাবেজে (erp_docs · key=prefs) সংরক্ষিত থাকে।</div>
        </Card>
      </div>
    </>
  )
}

/* ── Roles matrix (used inside Users page too) ──── */
export function RolesMatrix() {
  const { db } = useData()
  const levelColor = (v) => (v === 'CRUD' ? 'green' : v === 'CRU' ? 'blue' : v === 'CR' ? 'amber' : v === 'R' ? 'gray' : 'red')
  const rawMatrix = db.rolesMatrix || { roles: [], modules: [], access: {} }
  /* the doc may carry an explicit access map or only roles/modules — derive a safe default */
  const LEVELS = { Admin: 'CRUD', Teacher: 'CRU', Student: 'R', Guardian: 'R' }
  const rolesMatrix = {
    roles: rawMatrix.roles || [],
    modules: rawMatrix.modules || [],
    access: rawMatrix.access || Object.fromEntries((rawMatrix.modules || []).map((m) => [
      m,
      (rawMatrix.roles || []).map((r) => (String(m).toLowerCase().includes('dashboard') ? 'R' : (LEVELS[r] || 'R'))),
    ])),
  }
  return (
    <Card title="রোল পারমিশন ম্যাট্রিক্স" sub="R = Read · C = Create · U = Update · D = Delete" noBody>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr><th>Module</th>{rolesMatrix.roles.map((r) => <th key={r}>{r}</th>)}</tr>
          </thead>
          <tbody>
            {rolesMatrix.modules.map((m) => (
              <tr key={m}>
                <td><b>{m}</b></td>
                {(rolesMatrix.access[m] || []).map((v, i) => (
                  <td key={i}>{v === '-' ? <span style={{ color: '#c3cfe3' }}>—</span> : <Badge tone={levelColor(v)} dot={false}>{v}</Badge>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
