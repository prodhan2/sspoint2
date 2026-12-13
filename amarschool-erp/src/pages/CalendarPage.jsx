import React, { useState } from 'react'
import { PageHead, Card, Badge, Modal } from '../components/ui'
import Icon from '../components/icons'
import { useData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const TYPE_COLOR = {
  Exam: '#b91c1c', Holiday: '#b91c1c', Academic: '#2a5298', Meeting: '#2a5298',
  Sports: '#15803d', Cultural: '#b45309',
}

/* print document — the month grid (7 columns) + the month's events list */
function CalendarDoc({ db, month, year, cells, eventDays, events }) {
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  const gridRows = weeks.map((w) =>
    w.map((d) => {
      if (!d) return ''
      const evs = eventDays[d] || []
      return (
        <>
          {d}
          {evs.length > 0 && <div className="pd-note">{evs.map((e) => e.title).join(' · ')}</div>}
        </>
      )
    }),
  )
  return (
    <PrintDoc db={db} title={`${MONTHS[month]} ${year} — Academic Calendar`} meta={`মোট ${events.length} টি ইভেন্ট`}>
      <div className="pd-cal">
        <PrintTable head={WEEKDAYS} rows={gridRows} align={WEEKDAYS.map(() => 'center')} />
      </div>
      <div className="pd-mt-lg">
        <PrintTable
          head={['Date', 'Event']}
          rows={events.map((e) => [e.start || '—', `${e.title || e.en || '—'}${e.type ? ` · ${e.type}` : ''}`])}
        />
      </div>
    </PrintDoc>
  )
}

export default function CalendarPage() {
  const { toast } = useApp()
  const { db, patch } = useData()
  const print = usePrint()
  const realNow = new Date()
  const [month, setMonth] = useState(realNow.getMonth())
  const [year, setYear] = useState(realNow.getFullYear())
  const [selected, setSelected] = useState(realNow.getDate())
  const [form, setForm] = useState(null)
  const firstCls = db.classes[0] ? `${db.classes[0].name} (${db.classes[0].section})` : ''

  /* the calendar now renders the live events collection (erp_docs · key=events) */
  const events = db.events || []
  const stamp = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const inMonth = events.filter((e) => {
    const s0 = String(e.start || '')
    return s0.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`) ||
      String(e.end || '').startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)
  })
  const dayOf = (e, d) => stamp(year, month, d) >= String(e.start || '') && stamp(year, month, d) <= String(e.end || e.start || '')
  const eventDays = {}
  for (let d = 1; d <= 31; d++) {
    const list = inMonth.filter((e) => dayOf(e, d))
    if (list.length) eventDays[d] = list.map((e) => ({ ...e, label: e.title, color: TYPE_COLOR[e.type] || '#2a5298' }))
  }
  const saveEvent = () => {
    if (!form.title.trim()) { toast('ইভেন্টের নাম দিন', 'error'); return }
    if (form.id) patch('events', (rows) => rows.map((r) => (r.id === form.id ? { ...r, ...form } : r)))
    else patch('events', (rows) => [{ id: 'EV-' + Date.now().toString().slice(-4), reg: 0, seats: 0, en: form.title, ...form }, ...rows])
    toast(form.id ? 'ইভেন্ট আপডেট হয়েছে' : 'নতুন ইভেন্ট ক্যালেন্ডারে যোগ হয়েছে')
    setForm(null)
  }
  const removeEvent = (id) => {
    patch('events', (rows) => rows.filter((r) => r.id !== id))
    toast('ইভেন্ট মুছে ফেলা হয়েছে', 'error')
  }

  const first = new Date(year, month, 1)
  const startPad = first.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < startPad; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  const today = (month === realNow.getMonth() && year === realNow.getFullYear()) ? realNow.getDate() : -1
  const isFriday = (d) => new Date(year, month, d).getDay() === 5
  const dayEvents = eventDays[selected] || []

  return (
    <>
      <PageHead
        title="ক্যালেন্ডার / Academic Calendar"
        sub="পরীক্ষা, ইভেন্ট, ছুটি ও সাপ্তাহিক রুটিন"
        actions={
          <>
            <button className="btn" onClick={() => { if (month === 0) { setMonth(11); setYear(year - 1) } else setMonth(month - 1) }}>◀ Previous</button>
            <button className="btn" onClick={() => { if (month === 11) { setMonth(0); setYear(year + 1) } else setMonth(month + 1) }}>Next ▶</button>
            <button className="btn" onClick={() => print(<CalendarDoc db={db} month={month} year={year} cells={cells} eventDays={eventDays} events={inMonth} />, `${MONTHS[month]} ${year} — Academic Calendar`)}><Icon name="print" size={15} /> Print</button>
            <button className="btn primary" onClick={() => setForm({ title: '', type: 'Academic', venue: '', start: stamp(year, month, selected), end: stamp(year, month, selected) })}><Icon name="plus" size={15} /> নতুন ইভেন্ট</button>
          </>
        }
      />
      <div className="grid-2" style={{ gridTemplateColumns: '1.7fr 1fr' }}>
        <Card title={`${MONTHS[month]} ${year}`} sub="শুক্র-শনিবার সাপ্তাহিক ছুটি · লাল = ছুটি, নীল = পরীক্ষা/ইভেন্ট">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="hint" style={{ textAlign: 'center', fontWeight: 700, padding: '4px 0', textTransform: 'uppercase', fontSize: 10.5 }}>{w}</div>
            ))}
            {cells.map((d, i) => {
              if (!d) return <div key={'x' + i} />
              const evs = eventDays[d] || []
              const off = isFriday(d)
              return (
                <button
                  key={d}
                  onClick={() => setSelected(d)}
                  style={{
                    minHeight: 62, borderRadius: 10, cursor: 'pointer', padding: '6px 7px', textAlign: 'left',
                    border: `1px solid ${selected === d ? 'var(--brand-2)' : 'var(--line)'}`,
                    background: today === d ? 'var(--blue-soft)' : off ? 'var(--bg)' : 'var(--surface)',
                    boxShadow: selected === d ? '0 0 0 2px rgba(42,82,152,0.15)' : 'none',
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: today === d ? 800 : 600, color: today === d ? 'var(--brand-2)' : off ? 'var(--muted)' : 'var(--text)' }}>{d}</div>
                  {evs.slice(0, 1).map((e) => (
                    <div key={e.title} style={{ fontSize: 9.5, marginTop: 4, color: e.color, fontWeight: 700, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {e.title}
                    </div>
                  ))}
                  {evs.length > 1 && <div className="hint" style={{ fontSize: 9 }}>+{evs.length - 1} more</div>}
                </button>
              )
            })}
          </div>
        </Card>
        <div className="stack">
          <Card title={`${selected} ${MONTHS[month]} ${year}`} sub={dayEvents.length ? `${dayEvents.length} টি ইভেন্ট` : 'কোনো ইভেন্ট নেই'}>
            {dayEvents.length === 0 && <div className="empty" style={{ padding: 20 }}>এই দিনে কোনো ইভেন্ট নেই</div>}
            {dayEvents.map((e) => (
              <div key={e.id} style={{ display: 'flex', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
                <span style={{ width: 4, borderRadius: 3, background: e.color, flex: '0 0 4px' }} />
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 12.8 }}>{e.title}</b>
                  <div className="hint">{e.type}{e.venue && e.venue !== '—' ? ` · ${e.venue}` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn sm" onClick={() => setForm({ ...e })}><Icon name="edit" size={12} /></button>
                  <button className="btn sm ghost-danger" onClick={() => removeEvent(e.id)}><Icon name="trash" size={12} /></button>
                </div>
              </div>
            ))}
            {selected === today && (
              <>
                <div className="divider" />
                <b style={{ fontSize: 12.8 }}>আজকের ক্লাস</b>
                <div style={{ marginTop: 8 }}>
                  {(() => {
                    /* periods come from the saved routine for the selected class */
                    const periods = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
                    const dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                    const day = dows[new Date(year, month, selected).getDay()]
                    const grid = db.routine?.classes?.[firstCls]?.[day] || []
                    if (!grid.length) return <span className="hint">এই দিনের রুটিন সেট করা হয়নি</span>
                    return periods.map((p, i) => (
                      <div key={i} style={{ display: 'flex', gap: 10, fontSize: 12.4, padding: '4px 0' }}>
                        <span className="hint" style={{ width: 78 }}>{p}</span>
                        <b style={{ color: grid[i] === 'BREAK' ? '#b45309' : 'var(--text)' }}>
                          {grid[i] === 'BREAK' ? 'Tiffin Break' : (grid[i] || '—')}
                        </b>
                      </div>
                    ))
                  })()}
                </div>
              </>
            )}
          </Card>
          <Card title="আসন্ন ইভেন্ট" sub="Next 30 days">
            {events.filter((e) => e.type !== 'Holiday').slice(0, 6).map((e) => (
              <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <b style={{ fontSize: 12.6 }}>{e.title}</b>
                  <div className="hint">{e.start} · {e.venue}</div>
                </div>
                <Badge tone={e.type === 'Sports' ? 'green' : e.type === 'Academic' ? 'blue' : 'amber'}>{e.type}</Badge>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {form && (
        <Modal title={form.id ? 'ইভেন্ট সম্পাদনা' : 'নতুন ইভেন্ট'} onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" onClick={saveEvent}>Save</button></>}>
          <div className="field"><label>ইভেন্টের নাম</label>
            <input className="inp" style={{ width: '100%' }} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="বার্ষিক ক্রীড়া প্রতিযোগিতা" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>ধরন / Type</label>
              <select className="sel" style={{ width: '100%' }} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {['Academic', 'Exam', 'Sports', 'Cultural', 'Meeting', 'Holiday'].map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="field"><label>স্থান / Venue</label>
              <input className="inp" style={{ width: '100%' }} value={form.venue || ''} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div className="field"><label>শুরু</label>
              <input className="inp" type="date" style={{ width: '100%' }} value={form.start || ''} onChange={(e) => setForm({ ...form, start: e.target.value })} />
            </div>
            <div className="field"><label>শেষ</label>
              <input className="inp" type="date" style={{ width: '100%' }} value={form.end || form.start || ''} onChange={(e) => setForm({ ...form, end: e.target.value })} />
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}