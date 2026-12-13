import React, { useState } from 'react'
import { PageHead, Card, Badge, Progress, Modal } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'

export default function Classes() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const classes = db.classes
  const school = db.settings
  const maxStudents = Math.max(1, ...classes.map((c) => Number(c.students) || 0))
  const [form, setForm] = useState(null)
  const save = () => {
    if (!form.name?.trim()) { toast('শ্রেণির নাম দিন', 'error'); return }
    if (form.id) patch('classes', (rows) => rows.map((c) => (c.id === form.id ? form : c)))
    else patch('classes', (rows) => [...rows, { id: Date.now(), section: 'A', students: 0, room: '—', teacher: '—', ...form }])
    toast('শ্রেণি সেভ হয়েছে')
    setForm(null)
  }
  return (
    <>
      <PageHead
        title="শ্রেণি ও শাখা / Classes & Sections"
        sub={`${classes.length} টি শ্রেণি · ${classes.reduce((a, c) => a + c.students, 0)} জন শিক্ষার্থী · Session ${school.session}`}
        actions={<button className="btn primary" onClick={() => setForm({ name: '', section: 'A', students: 0, room: '', teacher: '' })}><Icon name="plus" size={15} /> নতুন শ্রেণি</button>}
      />
      <div className="grid-3">
        {classes.map((c) => (
          <Card key={c.id} title={`${c.name} · Section ${c.section}`} sub={`Room ${c.room} · Class Teacher: ${c.teacher}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.8, marginBottom: 6 }}>
              <span className="hint">Capacity usage</span>
              <b>{c.students}/{Number(c.capacity) || maxStudents}</b>
            </div>
            <Progress value={((Number(c.students) || 0) / (Number(c.capacity) || maxStudents)) * 100} />
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <Badge tone="blue">{c.students} students</Badge>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <button className="btn sm" onClick={() => toast(`${c.name}: ${db.students.filter((s) => s.cls === c.name).length} জন শিক্ষার্থী`)}>Students</button>
              <button className="btn sm" onClick={() => setForm({ ...c })}><Icon name="edit" size={12} /> Edit</button>
              <button className="btn sm ghost-danger" onClick={() => { patch('classes', (rows) => rows.filter((x) => x.id !== c.id)); toast(`${c.name} মুছে ফেলা হয়েছে`, 'error') }}><Icon name="trash" size={12} /></button>
            </div>
          </Card>
        ))}
      </div>

      {form && (
        <Modal title={form.id ? 'Edit Class' : 'নতুন শ্রেণি'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Class name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Class 12" /></div>
            <div className="field"><label>Section</label><select className="sel" style={{ width: '100%' }} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>{['A', 'B', 'C'].map((x) => <option key={x}>{x}</option>)}</select></div>
            <div className="field"><label>Room</label><input className="inp" style={{ width: '100%' }} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></div>
            <div className="field"><label>Class Teacher</label><input className="inp" style={{ width: '100%' }} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} /></div>
            <div className="field"><label>Students</label><input className="inp" type="number" style={{ width: '100%' }} value={form.students} onChange={(e) => setForm({ ...form, students: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Subjects() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const rows = db.subjects
  const teachers = db.teachers
  const [form, setForm] = useState(null)
  const save = () => {
    if (!form.name?.trim()) { toast('বিষয়ের নাম দিন', 'error'); return }
    if (form.id) patch('subjects', (r) => r.map((x) => (x.id === form.id ? form : x)))
    else patch('subjects', (r) => [...r, { id: 'SBJ-' + Date.now(), code: form.code || '—', ...form }])
    toast('বিষয় সেভ হয়েছে')
    setForm(null)
  }
  return (
    <>
      <PageHead
        title="Subject Setup / বিষয় সেটআপ"
        sub="NCTB curriculum অনুযায়ী বিষয় ও পূর্ণ নম্বর নির্ধারণ"
        actions={<button className="btn primary" onClick={() => setForm({ name: '', code: '', type: 'Compulsory', full: 100, teacher: '' })}><Icon name="plus" size={15} /> নতুন বিষয়</button>}
      />
      <Card noBody>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Subject</th><th>Code</th><th>Type</th><th>Full Marks</th><th>Assigned Teacher</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.name}</b></td>
                  <td>{r.code}</td>
                  <td><Badge tone={r.type.startsWith('Group') ? 'amber' : 'blue'}>{r.type}</Badge></td>
                  <td>{r.full}</td>
                  <td>{r.teacher || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" onClick={() => setForm({ ...r })}><Icon name="edit" size={13} /></button>
                      <button className="btn sm ghost-danger" onClick={() => { patch('subjects', (x) => x.filter((y) => y.id !== r.id)); toast('বিষয় মুছে ফেলা হয়েছে', 'error') }}><Icon name="trash" size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div style={{ marginTop: 16 }}>
        <Card title="শিক্ষক ম্যাপিং" sub="Class / Subject / Teacher">
          <div className="grid-3" style={{ gap: 12 }}>
            {teachers.slice(0, 6).map((t) => (
              <div key={t.id} style={{ border: '1px solid #e5eaf2', borderRadius: 11, padding: 12 }}>
                <b style={{ fontSize: 13 }}>{t.name}</b>
                <div className="hint" style={{ marginTop: 2 }}>{t.subject} · {t.cls}</div>
                <button className="btn sm" style={{ marginTop: 9 }} onClick={() => toast(`${t.name}: ${t.subject} · ${t.cls}`)}>View mapping</button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {form && (
        <Modal title={form.id ? 'Edit Subject' : 'নতুন বিষয়'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Subject name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Code</label><input className="inp" style={{ width: '100%' }} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="field"><label>Type</label>
              <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['Compulsory', 'Group (Science)', 'Group (Business)', 'Group (Humanities)', 'Optional'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Full marks</label><input className="inp" type="number" style={{ width: '100%' }} value={form.full} onChange={(e) => setForm({ ...form, full: Number(e.target.value) })} /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Assigned teacher</label>
              <select className="sel" style={{ width: '100%' }} value={form.teacher || ''} onChange={(e) => setForm({ ...form, teacher: e.target.value })}>
                <option value="">—</option>
                {teachers.map((t) => <option key={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
