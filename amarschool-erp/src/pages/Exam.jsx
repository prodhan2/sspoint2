import React, { useEffect, useState } from 'react'
import { PageHead, Card, Badge, Avatar, Progress, Modal } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData, gradeOf, gpOf } from '../context/DataContext'

export function ExamSchedule() {
  const { toast } = useApp()
  const { db, addExam, deleteExam, patch, sendSms } = useData()
  const rows = db.exams
  const [form, setForm] = useState(null)
  const save = () => {
    if (!form.subject?.trim()) { toast('বিষয় লিখুন', 'error'); return }
    addExam({ day: new Date(form.date).toLocaleDateString('en-GB', { weekday: 'long' }), ...form })
    toast('পরীক্ষা শিডিউলে যোগ হয়েছে')
    setForm(null)
  }
  return (
    <>
      <PageHead
        title="পরীক্ষার সময়সূচি / Exam Schedule"
        sub={`Session ${db.settings.session || '—'} · পরীক্ষার সময়সূচি`}
        actions={
          <>
            <button className="btn" onClick={() => window.print()}><Icon name="print" size={15} /> Print Routine</button>
            <button className="btn primary" onClick={() => setForm({ date: '', subject: '', cls: db.classes[0]?.name || '', time: '', venue: '' })}><Icon name="plus" size={15} /> Create Exam</button>
          </>
        }
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.6fr 1fr' }}>
        <Card title="পরীক্ষার রুটিন" sub={`${rows.length} টি পরীক্ষা`} noBody>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Day</th><th>Subject</th><th>Class</th><th>Time</th><th>Venue</th><th></th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.date}</b></td><td>{r.day}</td><td>{r.subject}</td><td>{r.cls}</td><td>{r.time}</td>
                    <td><Badge tone="blue">{r.venue}</Badge></td>
                    <td><button className="btn sm ghost-danger" onClick={() => { deleteExam(r.id); toast('পরীক্ষা মুছে ফেলা হয়েছে', 'error') }}><Icon name="trash" size={12} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="stack">
          <Card title="পরীক্ষা সেটআপ" sub="Marks distribution">
            <dl className="kv">
              <dt>Exam Type</dt><dd>{db.settings.examType || '—'}</dd>
              <dt>Session</dt><dd>{db.settings.session || '—'}</dd>
              <dt>Written</dt><dd>{db.settings.writtenMarks != null ? `${db.settings.writtenMarks} marks` : '—'}</dd>
              <dt>Objective / MCQ</dt><dd>{db.settings.objectiveMarks != null ? `${db.settings.objectiveMarks} marks` : '—'}</dd>
              <dt>Pass Marks</dt><dd>{db.settings.passMarks != null ? `${db.settings.passMarks}%` : '—'}</dd>
              <dt>Result Date</dt><dd>{db.settings.resultDate || '—'}</dd>
            </dl>
            <div className="divider" />
            <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => {
              sendSms({ to: 'ALL-GUARDIANS', name: 'Exam Routine', msg: 'পরীক্ষার রুটিন প্রকাশিত হয়েছে। ওয়েবসাইট ও নোটিশ বোর্ড দেখুন।', type: 'Routine', segments: 1 })
              toast(`সকল অভিভাবককে রুটিন SMS পাঠানো হয়েছে (${db.students.length} জন) · ব্যালেন্স ৳${db.smsBalance.toFixed(2)}`)
            }}>
              <Icon name="message" size={15} /> রুটিন SMS পাঠান
            </button>
          </Card>
          <Card title="Marks Entry Progress">
            {db.subjects.length === 0 && <div className="hint">বিষয় যোগ করা হয়নি</div>}
            {db.subjects.map((subj) => {
              const entered = db.results.filter((r) => r.subject === subj.name).length
              const total = db.students.length
              const pct = total ? Math.round((entered / total) * 100) : 0
              return (
                <div key={subj.id || subj.name} style={{ marginBottom: 11 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.6, marginBottom: 4 }}>
                    <b>{subj.name}</b><span className="hint">{entered}/{total} · {pct}%</span>
                  </div>
                  <Progress value={pct} />
                </div>
              )
            })}
          </Card>
        </div>
      </div>
      {form && (
        <Modal title="নতুন পরীক্ষা / Create Exam" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Add to schedule</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Date</label><input className="inp" type="date" style={{ width: '100%' }} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div className="field"><label>Subject</label><input className="inp" style={{ width: '100%' }} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Physics" /></div>
            <div className="field"><label>Class</label><input className="inp" style={{ width: '100%' }} value={form.cls} onChange={(e) => setForm({ ...form, cls: e.target.value })} /></div>
            <div className="field"><label>Time</label><input className="inp" style={{ width: '100%' }} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Venue</label><input className="inp" style={{ width: '100%' }} value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Results() {
  const { toast } = useApp()
  const { db, myResults, myStudent, user } = { ...useData(), user: undefined }
  const { user: authUser } = useApp()
  const school = db.settings
  const examName = school.examName || (school.session ? `Session ${school.session}` : '—')
  const students = db.students
  /* a student/guardian may only pick themselves; staff can pick anyone */
  const scoped = ['student', 'parent'].includes(String(authUser?.role || '').toLowerCase())
  const pickable = scoped && myStudent ? [myStudent] : students
  const [student, setStudent] = useState((scoped && myStudent ? myStudent.name : db.students[0]?.name) || '')
  /* results are keyed by student name, so the marks shown always follow the selection */
  const rowsFor = (name) => (scoped ? (myResults.length ? myResults : db.results.filter((r) => r.student === name)) : db.results.filter((r) => !r.student || r.student === name || name === '' ? true : r.student === name))
  const examResults = { rows: rowsFor(student), student, exam: examName }
  const cls = myStudent?.cls || students.find((s) => s.name === student)?.cls || db.classes[0]?.name || ''
  const studentRec = students.find((s) => s.name === student)
  const total = examResults.rows.reduce((a, r) => a + r.obtained, 0)
  const full = examResults.rows.reduce((a, r) => a + (r.full || 100), 0)
  const gpa = examResults.rows.length
    ? (examResults.rows.reduce((a, r) => a + r.gp, 0) / examResults.rows.length).toFixed(2)
    : '—'
  const overallGrade = examResults.rows.length ? gradeOf(total / examResults.rows.length, 100) : '—'

  return (
    <>
      <PageHead
        title="ফলাফল ও মার্কশিট / Result & Marksheet"
        sub={`${examName} · ${cls || '—'}`}
        actions={
          <>
            <select className="sel" value={student} onChange={(e) => setStudent(e.target.value)}>
              {pickable.filter((s) => s.cls === cls || scoped).map((s) => <option key={s.id}>{s.name}</option>)}
            </select>
            <button className="btn" onClick={() => {
              if (!examResults.rows.length) { toast('এই শিক্ষার্থীর কোনো ফলাফল নেই', 'error'); return }
              window.print()
              toast('প্রিন্ট ডায়ালগ খুলেছে — PDF হিসেবেও সেভ করা যাবে')
            }}><Icon name="print" size={15} /> Print Marksheet</button>
            <button className="btn primary" onClick={() => {
              const rows = db.results || []
              if (!rows.length) { toast('কোনো ফলাফল নেই', 'error'); return }
              const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, "'") + '"'
              const csv = [
                'student,class,subject,obtained,full,gp',
                ...rows.map((r) => [cell(r.student), cell(r.cls), cell(r.subject), r.obtained, r.full || 100, r.gp].join(',')),
              ].join('\n')
              const a = document.createElement('a')
              a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
              a.download = 'tabulation-' + new Date().toISOString().slice(0, 10) + '.csv'
              a.click()
              URL.revokeObjectURL(a.href)
              toast(`ট্যাবুলেশন শিট ডাউনলোড হয়েছে · ${rows.length} সারি`)
            }}><Icon name="table" size={15} /> Tabulation Sheet</button>
          </>
        }
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <Card noBody>
          <div style={{ padding: '20px 22px', background: 'linear-gradient(135deg,#1e3c72,#2a5298)', color: '#fff', borderRadius: '14px 14px 0 0', display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: '#bdd0ee' }}>Academic Transcript</div>
              <h3 style={{ fontSize: 19, marginTop: 4 }}>{school.name}</h3>
              <div style={{ fontSize: 12, color: '#c9d8f0', marginTop: 3 }}>EIIN {school.eiin} · {school.address}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#bdd0ee' }}>EXAM</div>
              <b style={{ fontSize: 13.5 }}>{examName}</b>
              <div style={{ fontSize: 11.5, marginTop: 4, color: '#c9d8f0' }}>Session {school.session}</div>
            </div>
          </div>
          <div style={{ padding: 18 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
              <Avatar name={student} size={48} />
              <div>
                <h4 style={{ fontSize: 16 }}>{student}</h4>
                <div className="hint">{studentRec?.id || '—'} · {studentRec?.cls || cls || '—'} ({studentRec?.sec || '—'}) · Roll {studentRec?.roll != null ? String(studentRec.roll).padStart(2, '0') : '—'} · Section {studentRec?.sec || '—'}</div>
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                <Badge tone="green">GPA {gpa}</Badge>
                <Badge tone="blue">Grade {overallGrade}</Badge>
              </div>
            </div>
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Subject</th><th>Full Marks</th><th>Obtained</th><th>Grade</th><th>Grade Point</th><th>Remarks</th></tr></thead>
                <tbody>
                  {examResults.rows.map((r, i) => (
                    <tr key={`${r.id || r.subject}-${i}`}>
                      <td><b>{r.subject}</b></td>
                      <td>{r.full}</td>
                      <td><b>{r.obtained}</b></td>
                      <td><Badge tone={r.grade === 'A+' ? 'green' : 'blue'}>{r.grade}</Badge></td>
                      <td>{r.gp.toFixed(2)}</td>
                      <td className="hint">{r.obtained >= 80 ? 'Excellent' : r.obtained >= 70 ? 'Good' : 'Needs improvement'}</td>
                    </tr>
                  ))}
                  <tr>
                    <td><b>Total</b></td><td><b>{full}</b></td><td><b>{total}</b></td>
                    <td><Badge tone="green">{overallGrade}</Badge></td><td><b>{gpa}</b></td><td className="hint">{full ? `${((total / full) * 100).toFixed(1)}%` : '—'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ display: 'flex', gap: 26, marginTop: 30, fontSize: 12, color: '#6b7a94' }}>
              <div style={{ borderTop: '1px solid #c3d0e5', paddingTop: 6, width: 150, textAlign: 'center' }}>Class Teacher</div>
              <div style={{ borderTop: '1px solid #c3d0e5', paddingTop: 6, width: 150, textAlign: 'center' }}>Guardian</div>
              <div style={{ borderTop: '1px solid #c3d0e5', paddingTop: 6, width: 150, textAlign: 'center' }}>Principal</div>
            </div>
          </div>
        </Card>

        <div className="stack">
          <Card title="মেধাক্রম / Merit Position" sub={`${cls || '—'} — ${examName}`}>
            {(() => {
              const classRows = db.results.filter((r) => r.cls === cls).sort((a, b) => b.total - a.total)
              const rank = classRows.findIndex((r) => r.student === student) + 1
              const topper = (r) => ({ 1: 'st', 2: 'nd', 3: 'rd' }[r] || 'th')
              return (
                <>
                  <div style={{ textAlign: 'center', padding: '8px 0 14px' }}>
                    <div style={{ fontSize: 40, fontWeight: 800, color: '#2a5298' }}>{rank || '—'}<span style={{ fontSize: 18, color: '#6b7a94' }}>{rank ? topper(rank) : ''}</span></div>
                    <div className="hint">out of {classRows.length} students · total {total}/{full}</div>
                  </div>
                  <div className="divider" />
                  {classRows.slice(0, 5).map((r, i) => (
                    <div key={`${r.id || r.student}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 0', borderBottom: '1px solid #f4f7fb', ...(r.student === student ? { background: '#f2f7ff', borderRadius: 8, paddingLeft: 6 } : {}) }}>
                      <span className="badge blue" style={{ width: 22, height: 22, padding: 0, justifyContent: 'center' }}>{i + 1}</span>
                      <b style={{ fontSize: 12.7, flex: 1 }}>{r.student}</b>
                      <span className="hint">{r.gpa.toFixed(2)} GPA · {r.total}</span>
                    </div>
                  ))}
                </>
              )
            })()}
          </Card>
          <Card title="Grade Distribution" sub={`${cls || '—'}`}>
            {(() => {
              const cr = db.results.filter((r) => r.cls === cls)
              const subjectCount = new Set(cr.map((r) => r.subject)).size || 1
              const counts = {}
              cr.forEach((r) => { const g = gradeOf((Number(r.total) || 0) / subjectCount); counts[g] = (counts[g] || 0) + 1 })
              return Object.entries(counts).sort().reverse().map(([g, n]) => [g, n, g === 'A+' ? 'green' : g === 'A' ? 'blue' : 'amber'])
            })().map(([g, n, t]) => (
              <div key={g} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Badge tone={t}>{g}</Badge>
                <div style={{ flex: 1 }}><Progress value={(n / Math.max(1, db.results.filter((r) => r.cls === cls).length)) * 100} /></div>
                <span className="hint">{n}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  )
}

const toasted = (toast) => toast('Marksheet PDF তৈরি হচ্ছে…')

export function MarksEntry() {
  const { toast } = useApp()
  const { db, saveMarks } = useData()
  const [subject, setSubject] = useState(db.subjects[0]?.name || '')
  const [clsName, setClsName] = useState(db.classes[0]?.name || '')
  const [marks, setMarks] = useState({})
  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const writtenMax = db.settings.writtenMarks != null ? db.settings.writtenMarks : 80
  const objectiveMax = db.settings.objectiveMarks != null ? db.settings.objectiveMarks : 20
  useEffect(() => {
    if (!subject && db.subjects[0]) setSubject(db.subjects[0].name)
    if (!clsName && db.classes[0]) setClsName(db.classes[0].name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.subjects, db.classes])
  const rows = db.students.filter((s) => s.cls === clsName)
  const grade = (m) => (m === '' || m === undefined ? '—' : gradeOf(Number(m), 100))
  const filled = Object.values(marks).filter((v) => v !== '').length
  const doSave = () => {
    const entries = rows.map((s) => ({
      id: s.id,
      name: subject,
      obtained: Number(marks[s.id + 'w'] || 0) + Number(marks[s.id + 'm'] || 0),
      full: 100,
    })).filter((e) => e.obtained > 0)
    if (!entries.length) { toast('কোনো নম্বর দেওয়া হয়নি', 'error'); return }
    saveMarks(entries, subject)
    toast(`${entries.length} জনের ${subject} নম্বর সেভ হয়েছে — Result পেজে দেখা যাবে`)
  }

  return (
    <>
      <PageHead
        title="মার্কস এন্ট্রি / Marks Entry"
        sub={`${subject || '—'} · ${clsName || '—'} · ${examName} · Full Marks ${writtenMax + objectiveMax}`}
        actions={
          <>
            <select className="sel" value={clsName} onChange={(e) => { setClsName(e.target.value); setMarks({}) }}>
              {[...new Set(db.students.map((s) => s.cls))].map((c) => <option key={c}>{c}</option>)}
            </select>
            <select className="sel" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {db.subjects.map((s) => <option key={s.id}>{s.name}</option>)}
            </select>
            <button className="btn primary" onClick={doSave}><Icon name="save" size={15} /> Save Marks</button>
          </>
        }
      />
      <Card noBody>
        <div className="card-h">
          <div style={{ display: 'flex', gap: 8 }}>
            <Badge tone="blue">Total students: {rows.length}</Badge>
            <Badge tone="green">Entered: {filled}</Badge>
          </div>
          <span className="hint">Tab চেপে পরের ঘরে যান · 0–100</span>
        </div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Roll</th><th>Name</th><th>Written ({writtenMax})</th><th>MCQ ({objectiveMax})</th><th>Total</th><th>Grade</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>{String(s.roll).padStart(2, '0')}</td>
                  <td>{s.name}</td>
                  <td><input className="inp" type="number" min="0" max="80" style={{ width: 90 }} value={marks[s.id + 'w'] ?? ''} onChange={(e) => setMarks({ ...marks, [s.id + 'w']: e.target.value })} /></td>
                  <td><input className="inp" type="number" min="0" max="20" style={{ width: 90 }} value={marks[s.id + 'm'] ?? ''} onChange={(e) => setMarks({ ...marks, [s.id + 'm']: e.target.value })} /></td>
                  <td><b>{Number(marks[s.id + 'w'] || 0) + Number(marks[s.id + 'm'] || 0) || '—'}</b></td>
                  <td><Badge tone={grade(Number(marks[s.id + 'w'] || 0) + Number(marks[s.id + 'm'] || 0)) === 'F' ? 'red' : 'green'}>{grade(Number(marks[s.id + 'w'] || 0) + Number(marks[s.id + 'm'] || 0))}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}


export function ResultPublish() {
  const { toast } = useApp()
  const { db, publishResult, myStudent } = useData()
  const published = db.resultPublished
  const [step, setStep] = useState(1)
  const passCount = db.results.filter((r) => r.obtained >= 33).length
  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const classNames = [...new Set(db.results.map((r) => r.cls).filter(Boolean))]
  const clsLabel = classNames.join(', ') || db.classes[0]?.name || '—'
  const highest = db.results.length ? Math.max(...db.results.map((r) => Number(r.obtained) || 0)) : '—'
  const previewName = myStudent?.name || db.students[0]?.name || '—'
  const previewRow = db.results.find((r) => r.student === previewName)
  const previewGpa = previewRow?.gpa != null ? Number(previewRow.gpa).toFixed(2) : '—'
  const previewRank = previewRow?.rank != null ? previewRow.rank : '—'
  return (
    <>
      <PageHead
        title="ফলাফল প্রকাশ / Publish Result"
        sub="মার্কস যাচাই, গ্রেড ক্যালকুলেশন ও অভিভাবককে নোটিফিকেশন"
        actions={<button className="btn" onClick={() => window.print()}><Icon name="print" size={15} /> Print Tabulation</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.2fr 1fr' }}>
        <Card title="প্রকাশের ধাপ" sub={examName}>
          {[
            ['১. মার্কস এন্ট্রি যাচাই', 'সব বিষয়ের নম্বর এন্ট্রি হয়েছে কিনা', db.results.length > 0],
            ['২. গ্রেড ক্যালকুলেশন', '৪র্থ বিষয়সহ GPA ও মেধাক্রম গণনা', db.results.length > 0 && db.results.every((r) => r.grade)],
            ['৩. অনুমোদন', 'একাডেমিক কমিটি ও প্রিন্সিপাল অনুমোদন', published],
            ['৪. প্রকাশ ও নোটিফিকেশন', 'ড্যাশবোর্ড + অভিভাবক SMS', published],
          ].map(([t, d, done], i) => (
            <div key={t} style={{ display: 'flex', gap: 12, padding: '11px 0', borderBottom: '1px solid #f3f6fa' }}>
              <span style={{
                width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: '0 0 24px',
                background: done ? '#e8f7ee' : '#f1f4f9', color: done ? '#15803d' : '#8b99b1', fontSize: 11, fontWeight: 800,
              }}>{done ? <Icon name="check" size={13} /> : i + 1}</span>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 12.9 }}>{t}</b>
                <div className="hint">{d}</div>
              </div>
              {done ? <Badge tone="green">Done</Badge> : <Badge tone="gray">Waiting</Badge>}
            </div>
          ))}
          <button
            className="btn primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 16 }}
            disabled={published}
            onClick={() => { const n = publishResult(); setStep(4); toast(`ফলাফল প্রকাশিত হয়েছে · ${n} জন অভিভাবককে SMS পাঠানো হয়েছে`) }}
          >
            <Icon name="send" size={15} /> {published ? 'প্রকাশিত হয়েছে' : 'Publish Result & Notify Guardians'}
          </button>
        </Card>
        <div className="stack">
          <Card title="প্রাক-প্রকাশ সারসংক্ষেপ" sub={clsLabel}>
            <dl className="kv">
              <dt>Subjects graded</dt><dd>{db.results.length}</dd>
              <dt>Passed subjects</dt><dd>{passCount}</dd>
              <dt>Failed</dt><dd>{db.results.length - passCount}</dd>
              <dt>Pass Rate</dt><dd><Badge tone="green">{Math.round((passCount / Math.max(1, db.results.length)) * 100)}%</Badge></dd>
              <dt>Highest</dt><dd>{highest} marks</dd>
              <dt>Published</dt><dd><Badge tone={published ? 'green' : 'amber'}>{published ? 'Yes' : 'No'}</Badge></dd>
            </dl>
          </Card>
          <Card title="নোটিফিকেশন প্রিভিউ" sub="অভিভাবক SMS">
            <div style={{ background: '#f7f9fd', borderRadius: 10, padding: 12, fontSize: 12.4, lineHeight: 1.8, color: '#3b4a66' }}>
              প্রিয় অভিভাবক, আপনার সন্তান <b>{previewName}</b>-এর {examName} পরীক্ষার ফলাফল প্রকাশিত হয়েছে।
              GPA: <b>{previewGpa}</b>, মেধাক্রম: <b>{previewRank}</b>। বিস্তারিত দেখতে অ্যাপে লগইন করুন। — {db.settings.name || '—'}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
