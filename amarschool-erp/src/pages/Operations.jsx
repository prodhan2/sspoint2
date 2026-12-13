import React, { useState, useEffect, useCallback } from 'react'
import { PageHead, Card, Badge, Stat, Avatar, Progress, Modal, SearchBox } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { listDirectory, saveDirectoryEntry, deleteDirectoryEntry } from '../lib/firebase'
import { roleLabel } from '../nav'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable, PrintKV } from '../components/PrintDoc'

const money = (n) => '৳' + Number(n).toLocaleString('en-US')

export function Transport() {
  const [routeView, setRouteView] = useState(null)
  const { toast } = useApp()
  const { db, addRoute } = useData()
  const transportRoutes = db.transport
  const [form, setForm] = useState(null)
  return (
    <>
      <PageHead
        title="পরিবহন / Transport"
        sub="বাস রুট, ড্রাইভার ও শিক্ষার্থী বরাদ্দ"
        actions={<button className="btn primary" onClick={() => setForm({ route: '', bus: '', driver: '', capacity: '' })}><Icon name="plus" size={15} /> নতুন রুট</button>}
      />
      <div className="stats">
        <Stat label="মোট রুট" value={transportRoutes.length} icon={<Icon name="bus" size={20} />} />
        <Stat label="মোট শিক্ষার্থী" value={transportRoutes.reduce((a, r) => a + r.students, 0)} icon={<Icon name="students" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="বাস" value={[...new Set(transportRoutes.map((r) => r.bus).filter(Boolean))].length} icon={<Icon name="bus" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="মাসিক আয়" value={db.settings.transportIncome != null ? money(db.settings.transportIncome) : '—'} icon={<Icon name="money" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <div className="grid-3">
        {transportRoutes.map((r) => (
          <Card key={r.id} title={r.id} sub={r.bus}>
            <div style={{ fontSize: 13.4, fontWeight: 600, marginBottom: 10, lineHeight: 1.5 }}>{r.route}</div>
            <dl className="kv" style={{ gridTemplateColumns: '90px 1fr', fontSize: 12.5 }}>
              <dt>Driver</dt><dd>{r.driver}</dd>
              <dt>Capacity</dt><dd>{r.students}/{r.capacity}</dd>
            </dl>
            <div style={{ margin: '12px 0 6px' }}><Progress value={(r.students / r.capacity) * 100} /></div>
            <button className="btn sm" onClick={() => setRouteView(r)}>View Students</button>
          </Card>
        ))}
      </div>

      {routeView && (
        <Modal title={`রুট ${routeView.id} · ${routeView.route}`} onClose={() => setRouteView(null)}
          width={640} footer={<button className="btn primary" onClick={() => setRouteView(null)}>Done</button>}>
          {(() => {
            const riders = (db.students || []).filter((st) => st.route === routeView.id || st.transport === routeView.id
              || String(st.route || '').includes(routeView.route || '~~~'))
            if (!riders.length) {
              return <p className="hint" style={{ margin: 0 }}>
                কোনো শিক্ষার্থী এই রুটে বরাদ্দ নেই। Student প্রোফাইলে Transport রুট সেট করলে এখানে দেখাবে।
              </p>
            }
            return (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Roll</th><th>Name</th><th>Class</th><th>Guardian phone</th></tr></thead>
                  <tbody>
                    {riders.map((st) => (
                      <tr key={st.id}>
                        <td>{String(st.roll).padStart(2, '0')}</td><td><b>{st.name}</b></td>
                        <td>{st.cls} ({st.sec})</td><td>{st.guardianPhone || st.mobile || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })()}
        </Modal>
      )}

      {form && (
        <Modal title="নতুন রুট / Add Route" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.route.trim()) { toast('রুটের নাম দিন', 'error'); return }
              addRoute(form); toast('রুট যোগ হয়েছে'); setForm(null)
            }}>Save</button></>}>
          <div className="field"><label>Route</label><input className="inp" style={{ width: '100%' }} value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })} placeholder="Boalia → Campus" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Bus</label><input className="inp" style={{ width: '100%' }} value={form.bus} onChange={(e) => setForm({ ...form, bus: e.target.value })} /></div>
            <div className="field"><label>Driver</label><input className="inp" style={{ width: '100%' }} value={form.driver} onChange={(e) => setForm({ ...form, driver: e.target.value })} /></div>
            <div className="field"><label>Capacity</label><input className="inp" type="number" style={{ width: '100%' }} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Hostel() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const hostel = db.hostel
  const [blockView, setBlockView] = useState(null)
  return (
    <>
      <PageHead
        title="হোস্টেল / Hostel Management"
        sub="ব্লক, রুম ও ওয়ার্ডেন তথ্য"
        actions={<button className="btn primary" onClick={() => { patch('hostel', (rows) => rows.map((x, i) => (i === 0 ? { ...x, occupied: Math.min(x.rooms, x.occupied + 1) } : x))); toast('রুম বরাদ্দ হয়েছে') }}><Icon name="plus" size={15} /> রুম বরাদ্দ</button>}
      />
      <div className="stats">
        <Stat label="মোট ব্লক" value={hostel.length} icon={<Icon name="home" size={20} />} />
        <Stat label="মোট রুম" value={hostel.reduce((a, h) => a + h.rooms, 0)} icon={<Icon name="classes" size={20} />} tone="#eaf1ff" color="#2a5298" />
        <Stat label="Occupied" value={hostel.reduce((a, h) => a + h.occupied, 0)} icon={<Icon name="students" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="মাসিক ফি" value={db.settings.hostelFee != null ? money(db.settings.hostelFee) : '—'} icon={<Icon name="money" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <Card noBody title="ব্লক ওয়ারিজ" sub="Occupancy per block">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Block</th><th>Warden</th><th>Rooms</th><th>Occupied</th><th>Vacant</th><th>Occupancy</th><th></th></tr></thead>
            <tbody>
              {hostel.map((h) => (
                <tr key={h.id}>
                  <td><b>{h.block}</b></td><td>{h.warden}</td><td>{h.rooms}</td><td>{h.occupied}</td><td>{h.rooms - h.occupied}</td>
                  <td style={{ minWidth: 130 }}><Progress value={(h.occupied / h.rooms) * 100} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn sm" onClick={() => setBlockView(h)}>Details</button>
                      <button className="btn sm" onClick={() => { patch('hostel', (rows) => rows.map((x) => (x.id === h.id ? { ...x, occupied: Math.min(x.rooms, x.occupied + 1) } : x))); toast(`${h.block}: ১টি রুম বরাদ্দ হয়েছে`) }}>+ Allot</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {blockView && (
        <Modal title={`${blockView.block} · রুম তালিকা`} onClose={() => setBlockView(null)} width={640}
          footer={<button className="btn primary" onClick={() => setBlockView(null)}>Done</button>}>
          <div className="kv" style={{ marginBottom: 12 }}>
            <dt>Warden</dt><dd>{blockView.warden}</dd>
            <dt>Rooms</dt><dd>{blockView.occupied} occupied / {blockView.rooms} total</dd>
          </div>
          {(() => {
            const rooms = Array.isArray(blockView.roomList) ? blockView.roomList : []
            if (!rooms.length) return <p className="hint" style={{ margin: 0 }}>এই ব্লকে এখনো রুম যোগ করা হয়নি।</p>
            return (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Room</th><th>Beds</th><th>Occupied</th><th>Status</th></tr></thead>
                  <tbody>
                    {rooms.map((r) => (
                      <tr key={r.no}>
                        <td><b>{r.no}</b></td><td>{r.beds || 4}</td><td>{r.occupied || 0}</td>
                        <td><Badge tone={(r.occupied || 0) >= (r.beds || 4) ? 'red' : (r.occupied || 0) ? 'amber' : 'green'}>
                          {(r.occupied || 0) >= (r.beds || 4) ? 'Full' : (r.occupied || 0) ? 'Partial' : 'Free'}
                        </Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })()}
        </Modal>
      )}
    </>
  )
}

export function Leaves() {
  const { toast, user } = useApp()
  const { db, setLeaveStatus, addLeave } = useData()
  const rows = db.leaves
  const [form, setForm] = useState(null)
  const today = new Date().toISOString().slice(0, 10)
  const leaveDaysThisMonth = rows.filter((r) => r.status === 'Approved').reduce((a, r) => {
    const from = new Date(r.from), to = new Date(r.to)
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return a
    const now = new Date()
    if (from.getMonth() !== now.getMonth() || from.getFullYear() !== now.getFullYear()) return a
    return a + Math.max(1, Math.round((to - from) / 86400000) + 1)
  }, 0)
  const act = (id, status) => {
    setLeaveStatus(id, status)
    toast(`লিভ রিকোয়েস্ট ${status.toLowerCase()} হয়েছে`)
  }
  return (
    <>
      <PageHead
        title="ছুটি ব্যবস্থাপনা / Leave Management"
        sub="শিক্ষক, শিক্ষার্থী ও কর্মচারীদের ছুটির আবেদন"
        actions={<button className="btn primary" onClick={() => setForm({ name: user?.name || '', role: user?.role === 'parent' ? 'Parent' : 'Student', type: 'Sick Leave', from: today, to: today })}><Icon name="plus" size={15} /> লিভ আবেদন</button>}
      />
      <div className="stats">
        <Stat label="মোট আবেদন" value={rows.length} icon={<Icon name="clock" size={20} />} />
        <Stat label="অনুমোদিত" value={rows.filter((r) => r.status === 'Approved').length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="অপেক্ষমাণ" value={rows.filter((r) => r.status === 'Pending').length} icon={<Icon name="alert" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="এই মাসে ছুটি" value={`${leaveDaysThisMonth} দিন`} icon={<Icon name="calendar" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <Card noBody title="আবেদনের তালিকা" sub={`${rows.filter((r) => r.status === 'Pending').length} pending`}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Role</th><th>From</th><th>To</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.id}</td>
                  <td><div className="person"><Avatar name={l.name} size={28} /><b>{l.name}</b></div></td>
                  <td>{l.type}</td><td><Badge tone="blue">{l.role}</Badge></td>
                  <td>{l.from}</td><td>{l.to}</td>
                  <td><Badge tone={l.status === 'Approved' ? 'green' : l.status === 'Pending' ? 'amber' : 'red'}>{l.status}</Badge></td>
                  <td>
                    {l.status === 'Pending'
                      ? <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn sm primary" onClick={() => act(l.id, 'Approved')}>Approve</button>
                          <button className="btn sm ghost-danger" onClick={() => act(l.id, 'Rejected')}>Reject</button>
                        </div>
                      : <span className="hint">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {form && (
        <Modal title="লিভ আবেদন / Apply Leave" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.name.trim()) { toast('নাম দিন', 'error'); return }
              addLeave(form); toast('লিভ আবেদন জমা হয়েছে'); setForm(null)
            }}>Submit</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Role</label>
              <select className="sel" style={{ width: '100%' }} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {['Student', 'Teacher', 'Staff'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>Type</label>
              <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['Sick Leave', 'Medical Leave', 'Casual Leave', 'Earned Leave'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field"><label>From</label><input className="inp" type="date" style={{ width: '100%' }} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} /></div>
            <div className="field"><label>To</label><input className="inp" type="date" style={{ width: '100%' }} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Notices() {
  const { sendSms } = useData()
  const { toast } = useApp()
  const { db, addNotice, deleteNotice } = useData()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', titleBn: '', tag: 'Event', body: '', sms: true })
  const list = db.notices
  const publish = () => {
    const title = form.title || form.titleBn
    if (!title.trim()) { toast('শিরোনাম দিন (বাংলা বা ইংরেজি)', 'error'); return }
    addNotice({ ...form, title, titleEn: form.title || title, titleBn: form.titleBn || title })
    setOpen(false)
    setForm({ title: '', titleBn: '', tag: 'Event', body: '', sms: true })
    toast(`নোটিশ প্রকাশিত হয়েছে${form.sms ? ' · অভিভাবকদের SMS পাঠানো হয়েছে' : ''}`)
  }
  return (
    <>
      <PageHead
        title="নোটিশ বোর্ড / Notice Board"
        sub="সকল নোটিশ, ইভেন্ট ও ঘোষণা"
        actions={<button className="btn primary" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> নতুন নোটিশ</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
        <div className="stack">
          {list.map((n) => (
            <Card key={n.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                <Badge tone={n.tag === 'Exam' ? 'red' : n.tag === 'Event' ? 'green' : n.tag === 'Fees' ? 'amber' : 'blue'}>{n.tag}</Badge>
                <span className="hint">{n.date} · {n.by}</span>
              </div>
              <h4 style={{ fontSize: 15 }}>{n.titleBn || n.title}</h4>
              <div className="hint" style={{ marginTop: 2 }}>{n.titleEn || n.title}</div>
              <p style={{ fontSize: 13, color: '#4a5872', lineHeight: 1.7, marginTop: 10 }}>{n.body}</p>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="btn sm" onClick={() => {
                  const res = sendSms({
                    to: 'ALL-GUARDIANS',
                    name: `Bulk (${(db.students || []).length})`,
                    msg: `${n.titleBn || n.title} — ${(n.body || '').slice(0, 70)}`,
                    type: 'Notice',
                    segments: 1,
                  })
                  toast(res.sent ? `SMS পাঠানো হয়েছে · ${(db.students || []).length} অভিভাবক` : `আউটবক্সে জমা হয়েছে (গেটওয়ে/ব্যালেন্স নেই) · ${(db.students || []).length} অভিভাবক`, res.sent ? 'success' : 'error')
                }}><Icon name="send" size={12} /> Send SMS</button>
                <button className="btn sm" onClick={() => {
                  const txt = [`${n.titleBn || n.title}`, n.titleEn || '', n.date || '', '', n.body || ''].join('\n')
                  const a = document.createElement('a')
                  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' }))
                  a.download = `notice-${n.id}.txt`
                  a.click()
                  URL.revokeObjectURL(a.href)
                  toast('নোটিশ ডাউনলোড হয়েছে')
                }}><Icon name="download" size={12} /> PDF</button>
                <button className="btn sm ghost-danger" onClick={() => { deleteNotice(n.id); toast('নোটিশ মুছে ফেলা হয়েছে', 'error') }}><Icon name="trash" size={12} /></button>
              </div>
            </Card>
          ))}
        </div>
        <div className="stack">
          <Card title="ক্যাটাগরি" sub="Notice statistics">
            {(() => {
              const counts = list.reduce((a, n) => { const t = n.tag || '—'; a[t] = (a[t] || 0) + 1; return a }, {})
              const entries = Object.entries(counts)
              if (!entries.length) return <p className="hint" style={{ margin: 0 }}>কোনো নোটিশ নেই।</p>
              const TONE = { Exam: 'red', Event: 'green', Holiday: 'blue', Meeting: 'amber', Fees: 'blue' }
              return entries.map(([t, n]) => (
                <div key={t} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid #f4f7fb' }}>
                  <Badge tone={TONE[t] || 'blue'}>{t}</Badge><b style={{ fontSize: 12.6 }}>{n}</b>
                </div>
              ))
            })()}
          </Card>
          <Card title="প্রকাশের নিয়ম" sub="Guidelines">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.8, color: '#4a5872', lineHeight: 1.9 }}>
              <li>নোটিশ প্রকাশের সাথে সাথে অভিভাবকদের SMS যাবে</li>
              <li>শিক্ষার্থীরা ড্যাশবোর্ডে দেখতে পাবে</li>
              <li>মেয়াদ শেষে নোটিশ আর্কাইভ হবে</li>
            </ul>
          </Card>
        </div>
      </div>

      {open && (
        <Modal title="নতুন নোটিশ" onClose={() => setOpen(false)}
          footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" onClick={publish}>Publish</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>শিরোনাম (বাংলা)</label><input className="inp" style={{ width: '100%' }} value={form.titleBn} onChange={(e) => setForm({ ...form, titleBn: e.target.value })} placeholder="বার্ষিক ক্রীড়া প্রতিযোগিতা" /></div>
            <div className="field"><label>Title (English)</label><input className="inp" style={{ width: '100%' }} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Annual Sports Day" /></div>
          </div>
          <div className="field"><label>Category</label>
            <select className="sel" style={{ width: '100%' }} value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })}>
              {['Event', 'Exam', 'Holiday', 'Meeting', 'Fees'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field"><label>বিস্তারিত / Body</label><textarea className="inp" rows={5} style={{ width: '100%' }} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
          <label className="check"><input type="checkbox" checked={form.sms} onChange={(e) => setForm({ ...form, sms: e.target.checked })} /> Publish to guardians via SMS</label>
        </Modal>
      )}
    </>
  )
}

export function Messages() {
  const { toast } = useApp()
  const { db, sendSms, topUpSms } = useData()
  const smsLog = db.sms
  const [msg, setMsg] = useState('')
  const [target, setTarget] = useState('All Guardians')
  const [topup, setTopup] = useState(false)
  const [amount, setAmount] = useState(500)
  const segments = Math.max(1, Math.ceil(msg.length / 160))
  const recipients = target === 'All Guardians' ? db.students.length : target === 'Teachers' ? db.teachers.length : target === 'Defaulters' ? db.invoices.filter((i) => i.status !== 'Paid').length : db.students.filter((s) => target.startsWith(s.cls)).length
  const classOptions = [...new Set(db.students.map((s) => `${s.cls} (${s.sec})`))]
  const targets = ['All Guardians', ...classOptions, 'Teachers', 'Defaulters']
  const send = () => {
    if (!msg.trim()) { toast('মেসেজ লিখুন', 'error'); return }
    if (db.smsBalance < segments * 0.35 * recipients) { toast('SMS ব্যালেন্স যথেষ্ট নয় — টপ-আপ করুন', 'error'); return }
    const res = sendSms({ to: target === 'All Guardians' ? 'ALL-GUARDIANS' : target, name: `Bulk (${recipients})`, msg, type: 'Bulk', segments })
    toast(res.sent ? `SMS পাঠানো হয়েছে → ${target} (${recipients} জন)` : `আউটবক্সে জমা হয়েছে → ${target} (${recipients} জন) · গেটওয়ে সংযুক্ত নয়`, res.sent ? 'success' : 'error')
    setMsg('')
  }
  return (
    <>
      <PageHead
        title="এসএমএস ও মেসেজ / SMS Gateway"
        sub="বাল্ক SMS, অভিভাবক নোটিফিকেশন ও লগ"
        actions={<button className="btn primary" onClick={send}><Icon name="send" size={15} /> Send SMS</button>}
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.3fr 1fr' }}>
        <Card title="কম্পোজ SMS" sub="Bulk message to guardians & staff">
          <div className="field"><label>Recipients</label>
            <div className="chips">
              {targets.map((t) => (
                <button key={t} className={`chip ${target === t ? 'active' : ''}`} onClick={() => setTarget(t)}>{t}</button>
              ))}
            </div>
          </div>
          <div className="field"><label>Message (বাংলা / English)</label>
            <textarea className="inp" rows={5} style={{ width: '100%', resize: 'vertical' }} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="আগামীকাল বিদ্যালয় বন্ধ থাকবে…" maxLength={160} />
            <div className="hint" style={{ marginTop: 4 }}>{msg.length}/160 characters · {segments} SMS per recipient · {recipients} recipients</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 12 }}>
            <span className="hint">Estimated cost</span><b>৳{(segments * recipients * 0.35).toFixed(0)}</b>
          </div>
          <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={send}>
            <Icon name="send" size={15} /> Send Bulk SMS ({recipients})
          </button>
        </Card>
        <div className="stack">
          <Card title="SMS Balance">
            <div style={{ textAlign: 'center', padding: '6px 0 14px' }}>
              <h3 style={{ fontSize: 30, color: '#2a5298' }}>৳{db.smsBalance.toLocaleString()}</h3>
              <div className="hint">~{Math.floor(db.smsBalance / 0.35).toLocaleString()} SMS remaining</div>
            </div>
            <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setTopup(true)}>Top-up Balance</button>
          </Card>
          <Card title="টেমপ্লেট" sub="Quick templates">
            {[
              ['Absent alert', 'আপনার সন্তান আজ ক্লাসে অনুপস্থিত ছিল।'],
              ['Fee reminder', 'বেতন বাকি আছে, অনুগ্রহ করে পরিশোধ করুন।'],
              ['Exam notice', 'পরীক্ষার রুটিন প্রকাশিত হয়েছে।'],
            ].map(([t, m]) => (
              <div key={t} style={{ padding: '7px 0', borderBottom: '1px solid #f4f7fb' }}>
                <b style={{ fontSize: 12.7 }}>{t}</b>
                <div className="hint">{m}</div>
                <button className="btn sm" style={{ marginTop: 6 }} onClick={() => setMsg(m)}>Use</button>
              </div>
            ))}
          </Card>
        </div>
      </div>
      <Card noBody title="SMS লগ" sub="সর্বশেষ পাঠানো মেসেজ">
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>To</th><th>Name</th><th>Message</th><th>Type</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {smsLog.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td><td>{s.to}</td><td>{s.name}</td>
                  <td className="wrap" style={{ maxWidth: 320 }}>{s.msg}</td>
                  <td><Badge tone="blue">{s.type}</Badge></td>
                  <td className="hint">{s.date}</td>
                  <td><Badge tone="green">{s.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {topup && (
        <Modal title="SMS ব্যালেন্স টপ-আপ" onClose={() => setTopup(false)}
          footer={<><button className="btn" onClick={() => setTopup(false)}>Cancel</button>
            <button className="btn primary" onClick={() => { topUpSms(amount); toast(`৳${amount} রিচার্জ সফল · ব্যালেন্স ৳${(db.smsBalance + Number(amount)).toLocaleString()}`); setTopup(false) }}>Recharge ৳{amount}</button></>}>
          <div className="chips" style={{ marginBottom: 14 }}>
            {[500, 1000, 2000, 5000].map((a) => (
              <button key={a} className={`chip ${Number(amount) === a ? 'active' : ''}`} onClick={() => setAmount(a)}>৳{a}</button>
            ))}
          </div>
          <div className="field"><label>Amount</label><input className="inp" type="number" style={{ width: '100%' }} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        </Modal>
      )}
    </>
  )
}

export function Payroll() {
  const { toast } = useApp()
  const { db, processPayroll } = useData()
  const print = usePrint()
  const payroll = db.payroll
  const expenses = db.expenses
  const [selected, setSelected] = useState([])
  const pending = payroll.filter((p) => p.status !== 'Paid')
  const monthLabel = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
  return (
    <>
      <PageHead
        title="বেতন শীট / Payroll Sheet"
        sub={`${monthLabel} · শিক্ষক ও কর্মচারী`}
        actions={
          <>
            <button className="btn" onClick={() => print(
              <PrintDoc db={db} title="বেতন শীট / Payroll Sheet" meta={monthLabel}>
                <PrintTable
                  head={['#', 'Name', 'Designation', 'Basic', 'Allowance', 'Deduction', 'Net']}
                  align={['left', 'left', 'left', 'right', 'right', 'right', 'right']}
                  rows={payroll.map((p) => [p.id, p.name, p.role || '—', money(p.basic), money(p.allow), money(p.deduct), money(p.basic + p.allow - p.deduct)])}
                  foot={['', '', 'Total', '', '', '', money(payroll.reduce((a, p) => a + p.basic + p.allow - p.deduct, 0))]}
                />
              </PrintDoc>, 'বেতন শীট / Payroll Sheet')}><Icon name="print" size={15} /> Print</button>
            <button className="btn primary" onClick={() => {
              const ids = pending.map((p) => p.id)
              if (!ids.length) { toast('সব বেতন ইতিমধ্যে পরিশোধিত', 'error'); return }
              const total = processPayroll(ids)
              toast(`${ids.length} জনের বেতন প্রসেস হয়েছে · ৳${total.toLocaleString()}`)
            }}><Icon name="money" size={15} /> Process Payroll ({pending.length})</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="মোট বেতন" value={money(payroll.reduce((a, p) => a + p.basic + p.allow - p.deduct, 0))} icon={<Icon name="wallet" size={20} />} />
        <Stat label="পরিশোধিত" value={payroll.filter((p) => p.status === 'Paid').length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="বাকি" value={payroll.filter((p) => p.status === 'Pending').length} icon={<Icon name="alert" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="Staff" value={payroll.length} icon={<Icon name="users" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <Card noBody title={`Payroll — ${monthLabel}`}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Basic</th><th>Allowance</th><th>Deduction</th><th>Net Pay</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {payroll.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td><div className="person"><Avatar name={p.name} size={28} /><b>{p.name}</b></div></td>
                  <td><Badge tone="blue">{p.role}</Badge></td>
                  <td>{money(p.basic)}</td><td>{money(p.allow)}</td><td>{money(p.deduct)}</td>
                  <td><b>{money(p.basic + p.allow - p.deduct)}</b></td>
                  <td><Badge tone={p.status === 'Paid' ? 'green' : p.status === 'Pending' ? 'amber' : 'gray'}>{p.status}</Badge></td>
                  <td><button className="btn sm" onClick={() => print(
                    <PrintDoc db={db} title="পে-স্লিপ / Payslip" meta={p.name}>
                      <PrintKV pairs={[
                        ['কর্মচারীর নাম', p.name],
                        ['পদবি', p.role || p.designation || '—'],
                        ['মাস', p.month || new Date().toISOString().slice(0, 7)],
                        ['মূল বেতন', money(p.basic || 0)],
                        ['ভাতা', money(p.allow || 0)],
                        ['কর্তন', money(p.deduct || 0)],
                        ['নিট বেতন', money((p.basic || 0) + (p.allow || 0) - (p.deduct || 0))],
                      ]} />
                      <div className="pd-mt-lg"><span className="pd-amount">নিট পরিশোধযোগ্য: {money((p.basic || 0) + (p.allow || 0) - (p.deduct || 0))}</span></div>
                      <div className="pd-sign"><span>কর্মচারী</span><span>হিসাবরক্ষক</span></div>
                    </PrintDoc>, 'পে-স্লিপ / Payslip')}>Payslip</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div style={{ marginTop: 16 }}>
        <Card noBody title="অন্যান্য ব্যয় / Expense Register" sub={monthLabel}>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>ID</th><th>Date</th><th>Head</th><th>Amount</th><th>Recorded By</th></tr></thead>
              <tbody>
                {expenses.slice(0, 8).map((e) => (
                  <tr key={e.id}><td>{e.id}</td><td>{e.date}</td><td>{e.head}</td><td><b>{money(e.amount)}</b></td><td>{e.by}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  )
}

export function Users() {
  const { toast } = useApp()
  const { db } = useData()
  const [rows, setRows] = useState(null)          // login directory (null = loading)
  const [form, setForm] = useState(null)
  const [filter, setFilter] = useState('all')     // all | active | inactive
  const [roleFilter, setRoleFilter] = useState('all')   // all | student | teacher
  const [view, setView] = useState(null)          // self-registered entry being inspected
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async () => {
    try { setRows(await listDirectory()) }
    catch (e) { setRows([]); toast(String(e.message || e), 'error') }
  }, [toast])

  useEffect(() => { reload() }, [reload])

  /* auto student id — next number after the highest `sspoint_NNN` already used */
  const nextStudentId = useCallback(() => {
    const max = (rows || []).reduce((m, u) => {
      const mt = /^sspoint_(\d+)$/.exec(String(u.studentId || '').toLowerCase())
      return mt ? Math.max(m, parseInt(mt[1], 10)) : m
    }, 0)
    return `sspoint_${String(max + 1).padStart(3, '0')}`
  }, [rows])

  const openForm = () => setForm({
    name: '', email: '', role: 'Student',
    school: '', studentClass: '', guardian: '', phone: '', address: '',
    studentId: nextStudentId(),
  })

  const changeRole = (r) => setForm((f) => ({ ...f, role: r, studentId: r === 'Student' ? (f.studentId || nextStudentId()) : '' }))

  /* every action below writes straight to the `directory` collection via Firebase */
  const toggleApproval = async (u) => {
    setBusy(true)
    try {
      const approving = !u.approved
      const patch = { ...u, email: u.email, approved: approving }
      /* a self-registered student has no id yet — assign one on first approval */
      if (approving && String(u.role || '').toLowerCase() === 'student' && !u.studentId) {
        patch.studentId = nextStudentId()
      }
      await saveDirectoryEntry(patch)
      await reload()
      toast(`${u.name || u.email} → ${u.approved ? 'Inactive (নিষ্ক্রিয়)' : 'Active (সক্রিয়)'}`)
    } catch (e) { toast(String(e.message || e), 'error') }
    finally { setBusy(false) }
  }

  const createUser = async () => {
    if (!form.name.trim()) { toast('নাম দিন', 'error'); return }
    if (!form.email.trim()) { toast('Google ইমেইল দিন', 'error'); return }
    setBusy(true)
    try {
      const role = String(form.role || 'Student').toLowerCase().replace('guardian', 'parent')
      const isStudent = role === 'student'
      await saveDirectoryEntry({
        email: form.email,
        name: form.name.trim(),
        role,
        approved: true,
        ...(isStudent ? {
          studentId: form.studentId || nextStudentId(),
          school: form.school.trim(),
          studentClass: form.studentClass.trim(),
          guardian: form.guardian.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
        } : {}),
      })
      toast(`${form.name} তৈরি হয়েছে${isStudent ? ` (${form.studentId})` : ''}`)
      setForm(null)
      await reload()
    } catch (e) { toast(String(e.message || e), 'error') }
    finally { setBusy(false) }
  }

  const removeUser = async (u) => {
    if (!window.confirm(`${u.name || u.email} মুছে ফেলবেন?`)) return
    setBusy(true)
    try {
      await deleteDirectoryEntry(u.email)
      await reload()
      toast(`${u.name || u.email} মুছে ফেলা হয়েছে`)
    } catch (e) { toast(String(e.message || e), 'error') }
    finally { setBusy(false) }
  }

  const list = rows || []
  const activeCount = list.filter((u) => u.approved).length
  const inactiveCount = list.length - activeCount
  const filtered = list.filter((u) => {
    const okActive = filter === 'active' ? !!u.approved : filter === 'inactive' ? !u.approved : true
    const role = String(u.role || '').toLowerCase()
    const okRole = roleFilter === 'all' ? true : roleFilter === 'student' ? role === 'student' : role === 'teacher'
    return okActive && okRole
  })
  const isStudentForm = form && String(form.role).toLowerCase() === 'student'

  return (
    <>
      <PageHead
        title="ইউজার ও রোল / Users & Roles"
        sub={`লগইন অ্যাকাউন্ট · সক্রিয় ${activeCount} · নিষ্ক্রিয় ${inactiveCount}`}
        actions={<button className="btn primary" onClick={openForm}><Icon name="plus" size={15} /> নতুন ইউজার</button>}
      />
      <div className="chips" style={{ marginBottom: 14, alignItems: 'center' }}>
        {[['all', 'All'], ['active', `Active (${activeCount})`], ['inactive', `Inactive (${inactiveCount})`]].map(([id, label]) => (
          <button key={id} className={'chip' + (filter === id ? ' active' : '')} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
        <select className="sel" style={{ marginLeft: 'auto', minWidth: 150 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="all">সব রোল / All roles</option>
          <option value="student">ছাত্র / Student</option>
          <option value="teacher">শিক্ষক / Teacher</option>
        </select>
      </div>
      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 2.2fr) minmax(0, 1fr)' }}>
        <Card noBody title="লগইন অ্যাকাউন্ট তালিকা">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>User</th><th>ID</th><th>Role</th><th>Login Access</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {rows === null && <tr><td colSpan={6} className="hint" style={{ padding: 16 }}>লোড হচ্ছে…</td></tr>}
                {rows !== null && !filtered.length && <tr><td colSpan={6} className="hint" style={{ padding: 16 }}>
                  {filter === 'all' ? 'এখনো কোনো লগইন অ্যাকাউন্ট নেই — “নতুন ইউজার” দিয়ে যোগ করুন।' : 'এই ফিল্টারে কোনো অ্যাকাউন্ট নেই।'}
                </td></tr>}
                {filtered.map((u) => (
                  <tr key={u.email}>
                    <td>
                      <div className="person">
                        <Avatar name={u.name || u.email} size={30} />
                        <div>
                          <b>{u.name || '—'}</b>
                          <span>{u.email}</span>
                          {u.source === 'self' && <Badge tone="amber">Self-registered</Badge>}
                        </div>
                      </div>
                    </td>
                    <td><b style={{ fontSize: 12.6 }}>{u.studentId || '—'}</b></td>
                    <td><Badge tone="blue">{roleLabel[String(u.role || '').toLowerCase()] || u.role || '—'}</Badge></td>
                    <td>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!u.approved} disabled={busy} onChange={() => toggleApproval(u)} />
                        <span style={{ fontSize: 12.4 }}>{u.approved ? 'Active' : 'Inactive'}</span>
                      </label>
                    </td>
                    <td><Badge tone={u.approved ? 'green' : 'red'}>{u.approved ? 'Active' : 'Inactive'}</Badge></td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                        {u.source === 'self' && (
                          <button className="btn sm" disabled={busy} onClick={() => setView(u)}>View</button>
                        )}
                        <button className="btn sm" disabled={busy} onClick={() => removeUser(u)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hint" style={{ padding: '10px 14px' }}>
            লগইন Google অ্যাকাউন্ট দিয়ে হয়; <b>Login Access</b> Active হলে তবেই ইউজার ভিতরে ঢুকতে (ও অনলাইন পরীক্ষা দিতে) পারবে, Inactive হলে ব্লকড থাকবে।
          </div>
        </Card>
        <Card title="রোল পারমিশন" sub="Module access matrix">
          {(() => {
            const { roles = [], modules = [], access = {} } = db.rolesMatrix || {}
            if (!roles.length || !modules.length) return <div className="empty">রোল পারমিশন কনফিগার করা হয়নি</div>
            return (
              <table className="tbl">
                <thead><tr><th>Module</th>{roles.map((r) => <th key={r}>{roleLabel[String(r).toLowerCase()] || r}</th>)}</tr></thead>
                <tbody>
                  {modules.map((m) => (
                    <tr key={m}>
                      <td>{m}</td>
                      {roles.map((r) => {
                        const v = access?.[m]?.[r]
                        return <td key={r}>{v ? <span style={{ color: '#16a34a', fontWeight: 700 }}>Yes</span> : <span style={{ color: '#c3cfe3' }}>—</span>}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          })()}
        </Card>
      </div>

      {form && (
        <Modal title="নতুন ইউজার / New User" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" disabled={busy} onClick={createUser}>Create user</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Full name / নাম</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Role</label>
              <select className="sel" style={{ width: '100%' }} value={form.role} onChange={(e) => changeRole(e.target.value)}>
                {['Student', 'Teacher', 'Guardian'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Email (Google account)</label>
              <input className="inp" style={{ width: '100%' }} type="email" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value.trim().toLowerCase() })} placeholder="student@gmail.com" />
            </div>

            {isStudentForm && (
              <>
                <div className="field"><label>Student ID (auto)</label>
                  <input className="inp" style={{ width: '100%' }} value={form.studentId} readOnly
                    onChange={() => {}} />
                </div>
                <div className="field"><label>School / বিদ্যালয়</label><input className="inp" style={{ width: '100%' }} value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} /></div>
                <div className="field"><label>Class / শ্রেণি</label><input className="inp" style={{ width: '100%' }} value={form.studentClass} onChange={(e) => setForm({ ...form, studentClass: e.target.value })} /></div>
                <div className="field"><label>অভিভাবকের নাম / Guardian name</label><input className="inp" style={{ width: '100%' }} value={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.value })} /></div>
                <div className="field"><label>যোগাযোগ নম্বর / Contact number</label><input className="inp" style={{ width: '100%' }} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div className="field" style={{ gridColumn: '1 / -1' }}><label>স্থায়ী ঠিকানা / Permanent address</label>
                  <textarea className="inp" style={{ width: '100%', minHeight: 64 }} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
              </>
            )}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            লগইন শুধু Google দিয়ে — এই ইমেইলের Google অ্যাকাউন্ট দিয়েই ইউজার সাইন ইন করবে। নতুন ইউজার ডিফল্টভাবে অনুমোদিত (on) থাকবে।
          </p>
        </Modal>
      )}

      {view && (
        <Modal title={`রেজিস্ট্রেশন তথ্য · ${view.name || view.email}`} onClose={() => setView(null)}
          footer={<>
            <button className="btn" onClick={() => setView(null)}>Close</button>
            <button className="btn primary" disabled={busy}
              onClick={async () => { await toggleApproval(view); setView(null) }}>
              {view.approved ? 'নিষ্ক্রিয় করুন (Inactive)' : 'সক্রিয় করুন (Active)'}
            </button>
          </>}>
          <dl className="kv" style={{ gridTemplateColumns: '150px 1fr', fontSize: 13 }}>
            <dt>Name</dt><dd>{view.name || '—'}</dd>
            <dt>Google email</dt><dd>{view.email}</dd>
            <dt>Role</dt><dd>{roleLabel[String(view.role || '').toLowerCase()] || view.role || '—'}</dd>
            <dt>Status</dt><dd>{view.approved ? 'Active' : 'Inactive'}</dd>
            {view.registeredAt && <><dt>Registered</dt><dd>{String(view.registeredAt).slice(0, 10)}</dd></>}
            {Object.entries(view.data || {}).map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : (String(v ?? '').trim() || '—')}</dd>
              </React.Fragment>
            ))}
          </dl>
          {!Object.keys(view.data || {}).length && (
            <p className="hint" style={{ marginTop: 10 }}>অতিরিক্ত কোনো তথ্য জমা দেওয়া হয়নি।</p>
          )}
        </Modal>
      )}
    </>
  )
}

export function Settings() {
  const { toast } = useApp()
  const { db, saveSettings, resetDemo } = useData()
  const [s, setS] = useState({ ...db.settings })
  const yearNow = new Date().getFullYear()
  const sessionOptions = Array.from({ length: 5 }, (_, i) => String(yearNow - 1 + i))
  const set = (k) => (e) => setS((old) => ({ ...old, [k]: e.target.value }))
  const save = () => { saveSettings(s); toast('সেটিংস সেভ হয়েছে — পুরো অ্যাপে প্রযোজ্য') }
  return (
    <>
      <PageHead title="সেটিংস / Settings" sub="প্রতিষ্ঠানের তথ্য ও কনফিগারেশন"
        actions={
          <>
            <button className="btn ghost-danger" onClick={async () => { if (confirm('লোকাল ক্যাশ মুছে ডাটাবেজ থেকে আবার লোড হবে। চালিয়ে যাবেন?')) { await resetDemo(); toast('ডাটাবেজ থেকে রি-লোড হয়েছে') } }}>Cache reload</button>
            <button className="btn primary" onClick={save}><Icon name="save" size={15} /> Save Changes</button>
          </>
        } />
      <div className="grid-2">
        <Card title="প্রতিষ্ঠানের তথ্য / Institute Profile">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Institute Name</label><input className="inp" style={{ width: '100%' }} value={s.name} onChange={set('name')} /></div>
            <div className="field"><label>EIIN</label><input className="inp" style={{ width: '100%' }} value={s.eiin} onChange={set('eiin')} /></div>
            <div className="field"><label>Phone</label><input className="inp" style={{ width: '100%' }} value={s.phone} onChange={set('phone')} /></div>
            <div className="field"><label>Email</label><input className="inp" style={{ width: '100%' }} value={s.email} onChange={set('email')} /></div>
          </div>
          <div className="field"><label>Address</label><textarea className="inp" rows={2} style={{ width: '100%' }} value={s.address} onChange={set('address')} /></div>
          <div className="field"><label>Academic Session</label>
            <select className="sel" style={{ width: '100%' }} value={s.session || ''} onChange={set('session')}>
              {sessionOptions.map((y) => <option key={y}>{y}</option>)}
              {s.session && !sessionOptions.includes(s.session) && <option>{s.session}</option>}
            </select>
          </div>
        </Card>
        <div className="stack">
          <Card title="SMS Gateway">
            <div className="field"><label>Provider</label>
              <select className="sel" style={{ width: '100%' }} value={s.smsProvider || ''} onChange={set('smsProvider')}>
                <option value="">Select provider</option>
                <option>BulkSMSBD</option><option>SSL Wireless</option><option>Alpha SMS</option><option>None</option>
              </select>
            </div>
            <div className="field"><label>Sender ID</label><input className="inp" style={{ width: '100%' }} value={s.smsSender} onChange={set('smsSender')} /></div>
            <label className="check"><input type="checkbox" checked={s.autoAbsentSms} onChange={(e) => setS({ ...s, autoAbsentSms: e.target.checked })} /> Auto SMS on student absence</label>
            <div style={{ height: 8 }} />
            <label className="check"><input type="checkbox" checked={s.autoReceiptSms} onChange={(e) => setS({ ...s, autoReceiptSms: e.target.checked })} /> Auto SMS on fee payment receipt</label>
          </Card>
          <Card title="Payment Gateway" sub="সংযোগ বাস্তবে থাকলে টিক দিন — সেটিংস ডাটাবেজে সেভ হয়">
            {['bKash', 'Nagad', 'SSLCommerz', 'Bank Transfer'].map((g) => {
              const on = !!(s.gateways || {})[g]
              return (
                <label key={g} className="check" style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid #f4f7fb', fontSize: 12.8, cursor: 'pointer' }}>
                  <span>{g}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Badge tone={on ? 'green' : 'gray'}>{on ? 'Connected' : 'Not linked'}</Badge>
                    <input type="checkbox" checked={on} onChange={(e) => setS({ ...s, gateways: { ...(s.gateways || {}), [g]: e.target.checked } })} />
                  </span>
                </label>
              )
            })}
          </Card>
        </div>
      </div>
    </>
  )
}

export function Reports() {
  const { toast } = useApp()
  const { db, stats, rateOf } = useData()
  const [preview, setPreview] = useState(null)
  const rowsFor = (name) => {
    if (name.includes('Merit')) return { head: ['Subject', 'Full', 'Obtained', 'Grade'], body: db.results.map((r) => [r.subject, r.full, r.obtained, r.grade]) }
    if (name.includes('Fee')) return { head: ['Invoice', 'Student', 'Head', 'Due'], body: db.invoices.filter((i) => i.status !== 'Paid').map((i) => [i.id, i.student, i.head, i.amount - i.paid]) }
    if (name.includes('Defaulter')) return { head: ['Student', 'Class', 'Due'], body: db.invoices.filter((i) => i.status !== 'Paid').map((i) => [i.student, i.cls, i.amount - i.paid]) }
    if (name.includes('Attendance')) return { head: ['Student', 'Class', 'Attendance %'], body: db.students.map((s) => [s.name, s.cls, rateOf(s) ?? '—']) }
    if (name.includes('Payroll')) return { head: ['Name', 'Role', 'Net pay', 'Status'], body: db.payroll.map((p) => [p.name, p.role, p.basic + p.allow - p.deduct, p.status]) }
    if (name.includes('Transport')) return { head: ['Route', 'Bus', 'Students', 'Capacity'], body: db.transport.map((r) => [r.route, r.bus, r.students, r.capacity]) }
    if (name.includes('Income')) return { head: ['Head', 'Date', 'Amount'], body: db.expenses.map((e) => [e.head, e.date, e.amount]) }
    return { head: ['Name', 'Class', 'ID', 'Status'], body: db.students.map((s) => [s.name, s.cls, s.id, s.status]) }
  }
  const items = [
    ['Class-wise Merit List', 'সকল শ্রেণির মেধাক্রম ও মার্কশিট', 'chart', '/exam/results'],
    ['Monthly Fee Collection', 'মাসিক বেতন আদায় রিপোর্ট', 'money', '/fees'],
    ['Attendance Summary', 'দৈনিক ও মাসিক উপস্থিতি', 'check', '/attendance/report'],
    ['Defaulter List', 'বেতন বকেয়া তালিকা', 'alert', '/fees'],
    ['Teacher Payroll Sheet', 'বেতন শীট ও কর্তন', 'wallet', '/accounts/payroll'],
    ['Result Tabulation', 'ফলাফল ট্যাবুলেশন শিট', 'table', '/exam/results'],
    ['Transport Report', 'রুট ও শিক্ষার্থী বরাদ্দ', 'bus', '/transport'],
    ['Income & Expense', 'আয়-ব্যয়ের সারসংক্ষেপ', 'report', '/accounts'],
    ['Student ID Card', 'আইডি কার্ড প্রিন্ট', 'id', '/students'],
  ]
  return (
    <>
      <PageHead title="রিপোর্ট / Reports" sub={`${items.length}টি লাইভ রিপোর্ট · ${stats.students} students · ${db.invoices.length} invoices`} />
      <div className="grid-3">
        {items.map(([t, d, ic, path]) => (
          <Card key={t}>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 11, background: '#eaf1ff', color: '#2a5298', display: 'grid', placeItems: 'center', flex: '0 0 42px' }}>
                <Icon name={ic} size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13.5 }}>{t}</b>
                <div className="hint" style={{ marginTop: 2 }}>{d}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 7, marginTop: 14 }}>
              <button className="btn sm" onClick={() => setPreview(t)}><Icon name="eye" size={12} /> Preview</button>
              <button className="btn sm" onClick={() => {
                const r = rowsFor(t)
                const csv = [r.head.join(','), ...r.body.map((b) => b.join(','))].join('\n')
                const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
                const a = document.createElement('a'); a.href = url; a.download = t.replace(/\s+/g, '-').toLowerCase() + '.csv'; a.click(); URL.revokeObjectURL(url)
                toast(`${t} — CSV ডাউনলোড হয়েছে`)
              }}><Icon name="table" size={12} /> Excel</button>
              <button className="btn sm" onClick={() => window.print()}><Icon name="print" size={12} /></button>
            </div>
          </Card>
        ))}
      </div>

      {preview && (() => {
        const r = rowsFor(preview)
        return (
          <Modal title={preview} onClose={() => setPreview(null)} width={720}
            footer={<><button className="btn" onClick={() => setPreview(null)}>Close</button><button className="btn primary" onClick={() => window.print()}><Icon name="print" size={14} /> Print</button></>}>
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr>{r.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{r.body.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{String(c)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>{r.body.length} rows · generated {new Date().toLocaleString('en-GB')}</div>
          </Modal>
        )
      })()}
    </>
  )
}

export function Profile() {
  const { toast, user, refreshUser } = useApp()
  const { patch } = useData()
  const [form, setForm] = useState({ name: user?.name || '', mobile: user?.mobile || '', email: user?.email || '', designation: user?.designation || '' })
  const [busy, setBusy] = useState(false)

  const saveProfile = async () => {
    if (!form.name.trim()) { toast('নাম দিন', 'error'); return }
    setBusy(true)
    try {
      refreshUser?.({ ...user, ...form })
      patch('users', (rows) => (rows || []).map((r) => (r.id === user.id ? { ...r, ...form } : r)))
      toast('প্রোফাইল সেভ হয়েছে')
    } catch (e) { toast(String(e.message || e), 'error') }
    finally { setBusy(false) }
  }

  return (
    <>
      <PageHead title="প্রোফাইল / My Profile" sub="অ্যাকাউন্ট তথ্য ও নিরাপত্তা"
        actions={<button className="btn primary" disabled={busy} onClick={saveProfile}><Icon name="save" size={15} /> Save</button>} />
      <div className="grid-2">
        <Card title="ব্যক্তিগত তথ্য">
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 18 }}>
            <Avatar name={user?.name || 'U'} size={62} />
            <div>
              <h3 style={{ fontSize: 16 }}>{form.name}</h3>
              <div className="hint">{form.designation || '—'}</div>
              <Badge tone="blue">{user?.role}</Badge>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Full Name</label><input className="inp" style={{ width: '100%' }} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Mobile</label><input className="inp" style={{ width: '100%' }} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
            <div className="field"><label>Email</label><input className="inp" style={{ width: '100%' }} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>Designation</label><input className="inp" style={{ width: '100%' }} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
            <div className="field"><label>Account ID</label><input className="inp" style={{ width: '100%' }} defaultValue={user?.id} disabled /></div>
            <div className="field"><label>Status</label><input className="inp" style={{ width: '100%' }} defaultValue={user?.status || '—'} disabled /></div>
          </div>
        </Card>
        <div className="stack">
          <Card title="Google অ্যাকাউন্ট" sub="লগইন শুধু Google দিয়ে">
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f4f7fb', fontSize: 12.6 }}>
              <div><b>{user?.email || '—'}</b><div className="hint">Google OAuth</div></div>
              <Badge tone="green">Linked</Badge>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              এই অ্যাপে পাসওয়ার্ড নেই — Google অ্যাকাউন্ট দিয়েই সাইন ইন করা হয়।
            </div>
          </Card>
          <Card title="সেশন ও নিরাপত্তা">
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f4f7fb', fontSize: 12.6 }}>
              <div><b>এই ব্রাউজার</b><div className="hint">{(typeof navigator !== 'undefined' && navigator.platform) || 'Web'} · session local</div></div>
              <Badge tone="green">Active</Badge>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
