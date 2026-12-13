import React, { useState } from 'react'
import { PageHead, Card, Badge, Avatar, SearchBox, Modal } from '../components/ui'
import Icon from '../components/icons'
import { useData } from '../context/DataContext'
import { useApp } from '../context/AppContext'

const money = (n) => '৳' + n.toLocaleString()

export default function Teachers() {
  const { toast } = useApp()
  const { db, addTeacher, updateTeacher, deleteTeacher } = useData()
  const teachers = db.teachers
  const classes = db.classes
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [form, setForm] = useState(null)
  const [del, setDel] = useState(null)
  const rows = teachers.filter((t) => [t.name, t.subject, t.id].join(' ').toLowerCase().includes(q.toLowerCase()))
  const save = () => {
    if (!form.name?.trim()) { toast('নাম দিন', 'error'); return }
    if (form.id || teachers.some((t) => t.id === form.id)) updateTeacher(form.id, form)
    else addTeacher(form)
    toast('শিক্ষকের তথ্য সেভ হয়েছে')
    setForm(null)
  }

  return (
    <>
      <PageHead
        title="শিক্ষক ও কর্মচারী / Teachers & Staff"
        sub={`মোট ${teachers.length} জন শিক্ষক ও কর্মচারী`}
        actions={
          <>
            <button className="btn" onClick={() => toast('Payroll sheet ডাউনলোড হচ্ছে…')}><Icon name="download" size={15} /> Payroll</button>
            <button className="btn primary" onClick={() => setForm({ name: '', subject: '', cls: '', mobile: '', salary: '' })}><Icon name="plus" size={15} /> নতুন শিক্ষক</button>
          </>
        }
      />

      <div className="stats" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        {[
          ['মোট শিক্ষক', teachers.length, 'teacher'],
          ['চলমান ক্লাস', classes.length, 'classes'],
          ['এই মাসের বেতন', money(teachers.reduce((a, t) => a + t.salary, 0)), 'wallet'],
          ['ছুটিতে', teachers.filter((t) => t.status !== 'Active').length, 'clock'],
        ].map(([l, v, ic]) => (
          <div className="stat" key={l}>
            <div className="si" style={{ background: '#eaf1ff', color: '#2a5298' }}><Icon name={ic} size={20} /></div>
            <small>{l}</small><h3 style={{ fontSize: 21 }}>{v}</h3>
          </div>
        ))}
      </div>

      <Card noBody>
        <div className="card-h">
          <SearchBox value={q} onChange={setQ} placeholder="নাম / বিষয় / আইডি…" />
          <button className="btn sm"><Icon name="filter" size={13} /> Filter</button>
        </div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Teacher</th><th>Subject</th><th>Classes</th><th>Mobile</th><th>Joined</th><th>Salary</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td><div className="person"><Avatar name={t.name} size={32} /><div><b>{t.name}</b><span>{t.id}</span></div></div></td>
                  <td><Badge tone="blue">{t.subject}</Badge></td>
                  <td>{t.cls}</td>
                  <td>{t.mobile}</td>
                  <td>{t.join}</td>
                  <td><b>{money(t.salary)}</b></td>
                  <td><Badge tone={t.status === 'Active' ? 'green' : 'amber'}>{t.status}</Badge></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" onClick={() => setSel(t)}>Routine</button>
                      <button className="btn sm" onClick={() => setForm({ ...t })}><Icon name="edit" size={12} /></button>
                      <button className="btn sm ghost-danger" onClick={() => setDel(t)}><Icon name="trash" size={12} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title={form.id ? `Edit — ${form.name}` : 'নতুন শিক্ষক / New Teacher'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Name</label><input className="inp" style={{ width: '100%' }} value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Subject</label><input className="inp" style={{ width: '100%' }} value={form.subject || ''} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
            <div className="field"><label>Classes</label><input className="inp" style={{ width: '100%' }} value={form.cls || ''} onChange={(e) => setForm({ ...form, cls: e.target.value })} placeholder="Class 9, 10" /></div>
            <div className="field"><label>Mobile</label><input className="inp" style={{ width: '100%' }} value={form.mobile || ''} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
            <div className="field"><label>Monthly Salary</label><input className="inp" type="number" style={{ width: '100%' }} value={form.salary || 0} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
            <div className="field"><label>Status</label>
              <select className="sel" style={{ width: '100%' }} value={form.status || 'Active'} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {['Active', 'On Leave', 'Inactive'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}

      {del && (
        <Modal title="Remove teacher?" onClose={() => setDel(null)}
          footer={<><button className="btn" onClick={() => setDel(null)}>Cancel</button><button className="btn ghost-danger" onClick={() => { deleteTeacher(del.id); toast(`${del.name} সরানো হয়েছে`, 'error'); setDel(null) }}>Delete</button></>}>
          <p style={{ margin: 0 }}><b>{del.name}</b> ({del.id}) কে তালিকা থেকে সরানো হবে।</p>
        </Modal>
      )}

      {sel && (() => {
        /* the routine comes from the database (erp_docs · key=routine), never from a static grid */
        const periods = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu']
        const savedCls = db.routine?.classes?.[sel.cls] || {}
        const savedT = db.routine?.teachers?.[sel.name] || {}
        const cellOf = (d, i) => {
          const t = savedT[d]?.[i]
          if (t) return t
          const c = savedCls[d]?.[i]
          return c || 'Free'
        }
        return (
        <Modal title={`Class Routine — ${sel.name}`} onClose={() => setSel(null)} width={720} footer={<button className="btn primary" onClick={() => setSel(null)}>Done</button>}>
          <table className="routine-tbl">
            <thead>
              <tr><th></th>{periods.map((p) => <th key={p}>{p}</th>)}</tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d}>
                  <td className="day">{d}</td>
                  {periods.map((p, pi) => {
                    const cell = cellOf(d, pi)
                    return (
                      <td key={pi} className={cell === 'BREAK' ? 'brk' : cell === 'Free' ? 'free' : 'has'}>
                        {cell === 'BREAK' ? 'Tiffin' : cell}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint" style={{ marginTop: 12 }}>
            {sel.name} — {sel.subject} · {sel.cls}
            {!Object.keys(savedT).length && !Object.keys(savedCls).length ? ' · রুটিন এখনো সেট হয়নি (Class Routine পেজ থেকে যোগ করুন)' : ''}
          </p>
        </Modal>
        )
      })()}
    </>
  )
}
