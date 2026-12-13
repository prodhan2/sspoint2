import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { PageHead, Stat, Card, LineChart, Bars, Donut, Progress, Badge, StatusBadge, Avatar } from '../components/ui'
import Hero from '../components/Hero'
import Icon from '../components/icons'

import { useData, gradeOf } from '../context/DataContext'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

const fmt = (n) => '৳' + n.toLocaleString('en-US')

/* print document — key school stats + recent notices */
function SummaryDoc({ db, stats, teachers, notices }) {
  const list = (notices || []).slice(0, 5)
  return (
    <PrintDoc db={db} title="স্কুল সারসংক্ষেপ / Summary Report">
      <PrintTable
        head={['বিবরণ / Metric', 'মান / Value']}
        rows={[
          ['মোট শিক্ষার্থী / Students', String(stats.students)],
          ['শিক্ষক ও কর্মচারী / Staff', String(teachers.length)],
          ['মোট আদায় / Collected', '৳' + Number(stats.collected).toLocaleString('en-IN')],
          ['বকেয়া / Outstanding', '৳' + Number(stats.due).toLocaleString('en-IN')],
          ['ডিফল্টার / Defaulters', String(stats.defaulters)],
        ]}
        align={['left', 'right']}
      />
      <div className="pd-mt-lg">
        <PrintTable head={['Date', 'Notice']} rows={list.map((n) => [n.date || '—', n.titleBn || n.title || '—'])} />
      </div>
    </PrintDoc>
  )
}

export default function Dashboard() {
  const { user } = useApp()
  const { db, stats, attendanceToday, monthlyCollection, attendanceTrend, classPerformance, rateOf } = useData()
  const print = usePrint()
  const school = db.settings
  const notices = db.notices
  const students = db.students
  const teachers = db.teachers
  const leaves = db.leaves
  const assignments = db.assignments
  const feeSummary = { thisMonth: stats.collected, totalDue: stats.due, defaulters: stats.defaulters, collected: stats.collected }
  /* today's periods come from the saved routine (erp_docs · key=routine) */
  const PERIODS = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const todayDow = DOW[new Date().getDay()]
  const routineCls = user?.cls ? `${user.cls} (${user.sec || ''})` : (students[0]?.cls ? `${students[0].cls} (${students[0].sec || ''})` : '')
  const todayGrid = db.routine?.classes?.[routineCls]?.[todayDow] || []
  const todayPeriods = (todayGrid.length ? todayGrid : PERIODS.map(() => 'Free'))
    .map((p, i) => ({ time: PERIODS[i], sub: p || 'Free' }))
  const nav = useNavigate()
  const role = user.role

  return (
    <>
      <div className="dash-hero-wrap">
        <Hero
          compact
          pill={`${school.name || 'SSPoint'} · সেশন ${school.session || '—'}`}
          accent={user?.name ? `স্বাগতম, ${user.name}` : 'স্বাগতম'}
          lines={[new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })]}
          actions={
            <>
              {role === 'admin' && <button className="hero-cta" onClick={() => nav('/students/new')}><Icon name="plus" size={15} /> নতুন ভর্তি</button>}
              {role === 'teacher' && <button className="hero-cta" onClick={() => nav('/attendance')}><Icon name="check" size={15} /> উপস্থিতি নিন</button>}
              {role === 'student' && <button className="hero-cta" onClick={() => nav('/exam/results')}><Icon name="exam" size={15} /> রেজাল্ট দেখুন</button>}
              {role === 'parent' && <button className="hero-cta" onClick={() => nav('/fees')}><Icon name="money" size={15} /> বেতন পরিশোধ</button>}
              <button className="hero-ghost" onClick={() => print(<SummaryDoc db={db} stats={stats} teachers={teachers} notices={notices} />, 'স্কুল সারসংক্ষেপ / Summary Report')}><Icon name="print" size={15} /> Print</button>
            </>
          }
          card={
            <div className="dh-stats">
              <div className="dh-stat"><b>{students.length}</b><span>শিক্ষার্থী</span></div>
              <div className="dh-stat"><b>{teachers.length}</b><span>স্টাফ</span></div>
              <div className="dh-stat"><b>৳{Number(stats.collected).toLocaleString('en-IN')}</b><span>আদায়</span></div>
              <div className="dh-stat"><b>৳{Number(stats.due).toLocaleString('en-IN')}</b><span>বকেয়া</span></div>
              <div className="dh-stat"><b>{stats.defaulters}</b><span>ডিফল্টার</span></div>
            </div>
          }
        />
      </div>

      {role === 'admin' && <AdminDash nav={nav} />}
      {role === 'teacher' && <TeacherDash nav={nav} />}
      {role === 'student' && <StudentDash nav={nav} />}
      {role === 'parent' && <ParentDash nav={nav} />}

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Card
          title="সাম্প্রতিক নোটিশ / Recent Notices"
          sub="Notice board — সর্বশেষ ৩টি"
          action={<button className="btn sm" onClick={() => nav('/notices')}>সব দেখুন</button>}
          noBody
        >
          <div style={{ padding: 14, display: 'grid', gap: 10 }}>
            {notices.slice(0, 3).map((n) => (
              <div className="notice-card" key={n.id} style={{ padding: 12 }}>
                <div className="meta" style={{ justifyContent: 'space-between' }}>
                  <Badge tone={n.tag === 'Exam' ? 'red' : n.tag === 'Event' ? 'green' : n.tag === 'Fees' ? 'amber' : 'blue'}>{n.tag}</Badge>
                  <span>{n.date}</span>
                </div>
                <h4 style={{ marginTop: 8 }}>{n.titleBn}</h4>
                <p style={{ marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</p>
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card title="উপস্থিতি — আজ / Today's Attendance" sub={`${new Date().toLocaleDateString('en-GB')} · Class-wise`}>
            <div style={{ display: 'grid', gap: 12 }}>
              {attendanceToday.slice(0, 5).map((a) => (
                <div key={a.cls}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.6, marginBottom: 5 }}>
                    <b>{a.cls}</b>
                    <span className="hint">{a.present}/{a.total} · {Math.round((a.present / a.total) * 100)}%</span>
                  </div>
                  <Progress value={(a.present / a.total) * 100} />
                </div>
              ))}
            </div>
          </Card>
          <Card title="Quick Actions">
            <div className="dash-pair">
              {[
                ['Fees Collection', '/fees', 'money'],
                ['Result Sheet', '/exam/results', 'exam'],
                ['Send SMS', '/messages', 'message'],
                ['Reports', '/reports', 'report'],
              ].map(([t, p, ic]) => (
                <button key={t} className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => nav(p)}>
                  <Icon name={ic} size={15} /> {t}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function AdminDash({ nav }) {
  const { db, stats, monthlyCollection, classPerformance, attendanceTrend, attendanceToday, rateOf } = useData()
  const teachers = db.teachers
  const students = db.students
  const leaves = db.leaves
  const examResults = { rows: db.results }
  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const [q, setQ] = React.useState('')
  const rows = students.filter((s) => s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 7)
  /* today's routine for the admin overview */
  const PERIODS = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const todayDow = DOW[new Date().getDay()]
  const routineCls = students[0]?.cls ? `${students[0].cls} (${students[0].sec || ''})` : ''
  const todayPeriods = (db.routine?.classes?.[routineCls]?.[todayDow] || PERIODS.map(() => 'Free'))
    .map((p, i) => ({ time: PERIODS[i], sub: p || 'Free' }))
  const MONTHLY_RANGE = monthlyCollection.length
    ? (monthlyCollection.length > 1
        ? `${monthlyCollection[0].m} – ${monthlyCollection[monthlyCollection.length - 1].m} ${db.settings?.session || new Date().getFullYear()}`
        : `${monthlyCollection[0].m} ${db.settings?.session || new Date().getFullYear()}`)
    : 'কোনো আদায় নেই'
  return (
    <>
      <div className="stats">
        <Stat label="মোট শিক্ষার্থী / Students" value={stats.students} icon={<Icon name="students" size={20} />} delta="live data" />
        <Stat label="শিক্ষক ও কর্মচারী / Staff" value={teachers.length} icon={<Icon name="teacher" size={20} />} tone="#e8f7ee" color="#15803d" delta={`${db.classes.length} classes`} />
        <Stat label="মোট আদায় / Collected" value={fmt(stats.collected)} icon={<Icon name="money" size={20} />} tone="#fdf3e3" color="#b45309" delta={`${db.invoices.filter((i) => i.status === 'Paid').length} paid`} />
        <Stat label="বকেয়া / Outstanding" value={fmt(stats.due)} icon={<Icon name="alert" size={20} />} tone="#fdecec" color="#b91c1c" delta={`${stats.defaulters} defaulters`} deltaDir="down" />
      </div>

      <div className="dash-split">
        <Card
          title="শিক্ষার্থী তালিকা / Recent Students"
          sub="Click a row to open profile"
          action={
            <input className="inp" placeholder="Search student…" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 190 }} />
          }
          noBody
        >
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Student</th><th>Class</th><th>Roll</th><th>Fee</th><th>Attendance</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} onClick={() => nav('/students')} style={{ cursor: 'pointer' }}>
                    <td>
                      <div className="person">
                        <Avatar name={s.name} size={28} />
                        <div><b>{s.name}</b><span>{s.id}</span></div>
                      </div>
                    </td>
                    <td>{s.cls} ({s.sec})</td>
                    <td>{String(s.roll).padStart(2, '0')}</td>
                    <td><StatusBadge status={s.fee} /></td>
                    <td>
                      {rateOf(s) === null ? (
                        <span className="hint">—</span>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 92 }}>
                          <Progress value={rateOf(s)} />
                          <span className="hint" style={{ width: 34 }}>{rateOf(s)}%</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="stack">
          <Card title="ফি কালেকশন ব্রেকডাউন" sub="This month by head">
          {(() => {
            /* grouped from the invoices themselves — the same rows the rest of the page shows */
            const byHead = db.invoices.reduce((a, r) => {
              const key = String(r.head || 'Other').replace(/\s*\(.*\)/, '')
              a[key] = (a[key] || 0) + Number(r.amount || 0)
              return a
            }, {})
            const COLOR = ['#2a5298', '#4a86d8', '#f5b301', '#16a34a', '#9333ea', '#0f766e']
            const segments = Object.entries(byHead).sort((a, b) => b[1] - a[1]).slice(0, 6)
              .map(([label, v], i) => ({ label, v, color: COLOR[i % COLOR.length] }))
            const totalHead = segments.reduce((a, s2) => a + s2.v, 0)
            const topHead = segments[0]
            const topPct = totalHead ? Math.round((topHead.v / totalHead) * 100) : 0
            if (!segments.length) return <div className="empty">কোনো ইনভয়েস নেই</div>
            return (
              <Donut
                size={150}
                centerValue={`${topPct}%`}
                centerLabel={String(topHead.label).slice(0, 16)}
                segments={segments}
                format={(v) => fmt(v)}
              />
            )
          })()}
          <div className="divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span className="hint">Total collected (live)</span>
            <b>{fmt(stats.collected)}</b>
          </div>
          </Card>
          <Card title="মাসিক বেতন আদায় / Monthly Collection" sub={`${MONTHLY_RANGE} · টাকায়`}>
          {monthlyCollection.length ? (
            <div className="perf">
              {monthlyCollection.map((m) => {
                const maxV = Math.max(...monthlyCollection.map((x) => Number(x.v) || 0), 1)
                return (
                  <div className="perf-row" key={m.m}>
                    <span className="perf-lbl">{m.m}</span>
                    <span className="perf-track"><i style={{ width: `${Math.max(2, (Number(m.v || 0) / maxV) * 100)}%` }} /></span>
                    <b className="perf-val">{fmt(m.v)}</b>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="empty">এই সেশনে কোনো আদায় রেকর্ড হয়নি</div>
          )}
          </Card>
          <Card title="ক্লাস পারফরম্যান্স" sub="Average score %">
            {classPerformance.length ? (
              <div className="perf">
                {classPerformance.map((c) => (
                  <div className="perf-row" key={c.cls}>
                    <span className="perf-lbl">{c.cls}</span>
                    <span className="perf-track"><i style={{ width: `${Math.min(100, c.v)}%` }} /></span>
                    <b className="perf-val">{c.v}%</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">কোনো ফলাফল সেভ করা হয়নি</div>
            )}
          </Card>
          <Card title="Pending Approvals" sub="যেগুলো আপনার অনুমোদন দরকার">
            <div className="tl">
              {leaves.filter((l) => l.status === 'Pending').map((l) => (
                <div className="tl-item" key={l.id}>
                  <div className="tl-dot" style={{ background: '#d97706', boxShadow: '0 0 0 3px #fdf3e3' }} />
                  <div style={{ flex: 1 }}>
                    <b>{l.name}</b>
                    <span>{l.type} · {l.from} – {l.to}</span>
                  </div>
                  <button className="btn sm" onClick={() => nav('/leaves')}>Review</button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid-3" style={{ marginTop: 16 }}>
        <Card title="উপস্থিতি ট্রেন্ড" sub="Monthly average %">
          <LineChart data={attendanceTrend} height={140} color="#16a34a" fill="rgba(22,163,74,0.14)" />
        </Card>
        <Card title="Top Performers" sub={examName}>
          {examResults.rows.length === 0 && <div className="empty">কোনো ফলাফল নেই</div>}
          {examResults.rows.slice(0, 4).map((r, i) => (
            <div key={r.subject} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 11 }}>
              <span className="badge blue" style={{ width: 22, height: 22, justifyContent: 'center', padding: 0 }}>{i + 1}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.8, fontWeight: 600 }}>{r.subject}</div>
                <Progress value={(r.obtained / r.full) * 100} />
              </div>
              <b style={{ fontSize: 12.5 }}>{r.obtained}</b>
            </div>
          ))}
        </Card>
        <Card title="আজকের রুটিন" sub={`${routineCls} · ${todayDow}`}>
          <div style={{ display: 'grid', gap: 8 }}>
            {todayPeriods.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, fontSize: 12.7, alignItems: 'center' }}>
                <span className="hint" style={{ width: 82 }}>{p.time}</span>
                <span style={{ fontWeight: p.sub === 'BREAK' ? 700 : 600, color: p.sub === 'BREAK' ? '#b45309' : '#1a2340' }}>{p.sub === 'BREAK' ? 'Tiffin Break' : p.sub}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}

function TeacherDash({ nav }) {
  const { user } = useApp()
  const { db, stats, attendanceToday, rateOf } = useData()
  const assignments = db.assignments
  const students = db.students
  const PERIODS = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const todayDow = DOW[new Date().getDay()]
  const todayStr = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
  const cellVal = (v) => (!v ? 'Free' : typeof v === 'string' ? v : v.subject || v.name || 'Free')
  const myGrid = db.routine?.teachers?.[user?.name]?.[todayDow] || []
  const routineRows = PERIODS.map((p, i) => ({ time: p, subject: cellVal(myGrid[i]) }))
  const att = attendanceToday.filter((a) => a.saved && a.total)
  const presentPct = att.length ? Math.round((att.reduce((s, a) => s + a.present, 0) / att.reduce((s, a) => s + a.total, 0)) * 100) : null
  const firstCls = db.classes[0] ? `${db.classes[0].name} (${db.classes[0].section})` : '—'
  const classStudents = db.classes[0] ? students.filter((s) => s.cls === db.classes[0].name) : students
  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const marksBars = db.subjects.map((subj) => ({ m: subj.name, v: students.length ? Math.round((db.results.filter((r) => r.subject === subj.name).length / students.length) * 100) : 0 }))
  return (
    <>
      <div className="stats">
        <Stat label="আমার ক্লাস / My Classes" value={db.classes.length} icon={<Icon name="classes" size={20} />} />
        <Stat label="মোট শিক্ষার্থী" value={students.length} icon={<Icon name="students" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="আজ উপস্থিত" value={presentPct === null ? '—' : `${presentPct}%`} icon={<Icon name="check" size={20} />} tone="#fdf3e3" color="#b45309" />
        <Stat label="চেক করার অপেক্ষায়" value={assignments.length} icon={<Icon name="doc" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <div className="grid-2">
        <Card title="আজকের ক্লাস রুটিন / My Routine" sub={`${todayDow} · ${todayStr}`} noBody>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Period</th><th>Subject</th><th>Action</th></tr></thead>
              <tbody>
                {routineRows.every((r) => r.subject === 'Free') && <tr><td colSpan={3} className="hint" style={{ padding: 14 }}>আজকের রুটিন সেট করা হয়নি</td></tr>}
                {routineRows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.time}</td><td>{r.subject === 'BREAK' ? 'Tiffin Break' : r.subject}</td>
                    <td>{r.subject && r.subject !== 'Free' && r.subject !== 'BREAK' ? <button className="btn sm" onClick={() => nav('/attendance')}>Attendance</button> : <span className="hint">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="অ্যাসাইনমেন্ট জমা / Submissions" sub={firstCls}>
          <div style={{ display: 'grid', gap: 14 }}>
            {assignments.length === 0 && <div className="empty">কোনো অ্যাসাইনমেন্ট নেই</div>}
            {assignments.map((a) => (
              <div key={a.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 5 }}>
                  <b>{a.title}</b>
                  <span className="hint">{a.submitted}/{a.total}</span>
                </div>
                <Progress value={a.total ? (a.submitted / a.total) * 100 : 0} />
              </div>
            ))}
          </div>
          <button className="btn primary" style={{ marginTop: 16, width: '100%', justifyContent: 'center' }} onClick={() => nav('/assignments')}>
            <Icon name="plus" size={15} /> নতুন অ্যাসাইনমেন্ট
          </button>
        </Card>
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <Card title="Marks Entry Progress" sub={examName}>
          {marksBars.length === 0 && <div className="empty">বিষয় যোগ করা হয়নি</div>}
          {marksBars.length > 0 && <Bars data={marksBars} format={(v) => v + '%'} />}
        </Card>
        <Card title="আমার শিক্ষার্থী" sub={`${firstCls} · Top 5 by attendance`}>
          {classStudents.length === 0 && <div className="empty">কোনো শিক্ষার্থী নেই</div>}
          {classStudents.slice().sort((a, b) => (rateOf(b) || 0) - (rateOf(a) || 0)).slice(0, 5).map((s) => (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 11 }}>
              <Avatar name={s.name} size={30} />
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 12.8 }}>{s.name}</b>
                <div className="hint">Roll {s.roll} · {s.fee}</div>
              </div>
              <Badge tone="green">{rateOf(s) === null ? '—' : `${rateOf(s)}%`}</Badge>
            </div>
          ))}
        </Card>
      </div>
    </>
  )
}

function StudentDash({ nav }) {
  const { db, myResults, myInvoices, myStudent, rateOf } = useData()
  const PERIODS = ['9:00-9:45', '9:45-10:30', '10:30-11:15', '11:15-11:30', '11:30-12:15', '12:15-1:00']
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const todayDow = DOW[new Date().getDay()]
  const routineCls = myStudent ? `${myStudent.cls || ''} (${myStudent.sec || ''})` : ''
  const todayPeriods = (db.routine?.classes?.[routineCls]?.[todayDow] || PERIODS.map(() => 'Free'))
    .map((p, i) => ({ time: PERIODS[i], sub: p || 'Free' }))

  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const assignments = db.assignments
  const attendance = myStudent ? rateOf(myStudent) : null
  const total = myResults.reduce((a, r) => a + Number(r.obtained || 0), 0)
  const full = myResults.reduce((a, r) => a + Number(r.full || 100), 0)
  const gpa = myResults.length ? myResults.reduce((a, r) => a + Number(r.gp || 0), 0) / myResults.length : null
  const overallGrade = myResults.length && full ? gradeOf(total, full) : null
  const due = myInvoices.reduce((a, i) => a + (Number(i.amount || 0) - Number(i.paid || 0)), 0)
  return (
    <>
      <div className="stats">
        <Stat label="আমার উপস্থিতি / Attendance" value={attendance === null ? '—' : `${attendance}%`} icon={<Icon name="check" size={20} />} />
        <Stat label={`GPA (${examName})`} value={gpa === null ? '—' : gpa.toFixed(2)} icon={<Icon name="star" size={20} />} tone="#fdf3e3" color="#b45309" delta={overallGrade || undefined} />
        <Stat label="মোট নম্বর" value={myResults.length ? `${total}/${full}` : '—'} icon={<Icon name="exam" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="বকেয়া ফি" value={myInvoices.length ? fmt(due) : '—'} icon={<Icon name="money" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <div className="grid-2">
        <Card title="বিষয়ভিত্তিক ফলাফল / Subject-wise Result" sub={examName} noBody>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Subject</th><th>Full</th><th>Obtained</th><th>Grade</th><th>GP</th></tr></thead>
              <tbody>
                {myResults.length === 0 && <tr><td colSpan={5} className="hint" style={{ padding: 14 }}>কোনো ফলাফল নেই</td></tr>}
                {myResults.map((r) => (
                  <tr key={r.subject}>
                    <td><b>{r.subject}</b></td><td>{r.full}</td><td>{r.obtained}</td>
                    <td><Badge tone={r.grade === 'A+' ? 'green' : 'blue'}>{r.grade}</Badge></td>
                    <td>{Number(r.gp || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="stack">
          <Card title="আজকের ক্লাস" sub={`${routineCls || '—'} · ${todayDow}`}>
            {todayPeriods.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, padding: '6px 0', borderBottom: i < 5 ? '1px solid #f3f6fa' : 0, fontSize: 12.7 }}>
                <span className="hint" style={{ width: 82 }}>{p.time}</span>
                <b style={{ color: p.sub === 'BREAK' ? '#b45309' : '#1a2340' }}>{p.sub === 'BREAK' ? 'Tiffin Break' : p.sub}</b>
              </div>
            ))}
          </Card>
          <Card title="জরুরি অ্যাসাইনমেন্ট" sub="Due soon">
            {assignments.length === 0 && <div className="empty">কোনো অ্যাসাইনমেন্ট নেই</div>}
            {assignments.slice(0, 3).map((a) => (
              <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid #f3f6fa' }}>
                <div>
                  <b style={{ fontSize: 12.7 }}>{a.title}</b>
                  <div className="hint">{a.subject} · due {a.due || '—'}</div>
                </div>
                <button className="btn sm" onClick={() => nav('/assignments')}>Open</button>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  )
}

function ParentDash({ nav }) {
  const { db, myResults, myInvoices, myStudent, rateOf } = useData()
  const examName = db.settings.examName || (db.settings.session ? `Session ${db.settings.session}` : '—')
  const attendance = myStudent ? rateOf(myStudent) : null
  const gpa = myResults.length ? myResults.reduce((a, r) => a + Number(r.gp || 0), 0) / myResults.length : null
  const total = myResults.reduce((a, r) => a + Number(r.obtained || 0), 0)
  const full = myResults.reduce((a, r) => a + Number(r.full || 100), 0)
  const overallGrade = myResults.length && full ? gradeOf(total, full) : null
  const paid = myInvoices.reduce((a, i) => a + Number(i.paid || 0), 0)
  const due = myInvoices.reduce((a, i) => a + (Number(i.amount || 0) - Number(i.paid || 0)), 0)
  const recentInv = myInvoices[0]
  const activity = []
  if (recentInv) activity.push([`ইনভয়েস — ${recentInv.head || 'বেতন'}`, `${recentInv.month || recentInv.date || '—'} · ${fmt(recentInv.paid || 0)} · ${recentInv.status || '—'}`, '#2a5298'])
  if (myResults.length) activity.push([`${examName} ফলাফল`, `GPA ${gpa.toFixed(2)}${overallGrade ? ` (${overallGrade})` : ''}`, '#d97706'])
  if (myStudent && attendance !== null) activity.push(['উপস্থিতি', `বর্তমান হার ${attendance}%`, '#16a34a'])
  return (
    <>
      <div className="stats">
        <Stat label="সন্তানের উপস্থিতি" value={attendance === null ? '—' : `${attendance}%`} icon={<Icon name="check" size={20} />} />
        <Stat label="সর্বশেষ GPA" value={gpa === null ? '—' : gpa.toFixed(2)} icon={<Icon name="star" size={20} />} tone="#fdf3e3" color="#b45309" delta={overallGrade || undefined} />
        <Stat label="পরিশোধিত (সর্বমোট)" value={myInvoices.length ? fmt(paid) : '—'} icon={<Icon name="money" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="বকেয়া" value={myInvoices.length ? fmt(due) : '—'} icon={<Icon name="wallet" size={20} />} tone="#eaf1ff" color="#2a5298" />
      </div>
      <div className="grid-2">
        <Card title={myStudent ? `${myStudent.name} — ${myStudent.cls || '—'} (${myStudent.sec || '—'})` : 'শিক্ষার্থী তথ্য'} sub="Guardian view">
          <div className="kv" style={{ marginBottom: 16 }}>
            <dt>Student ID</dt><dd>{myStudent?.id || '—'}</dd>
            <dt>Roll</dt><dd>{myStudent?.roll ?? '—'}</dd>
            <dt>Guardian</dt><dd>{myStudent?.guardian || myStudent?.fatherName || myStudent?.guardianName || '—'}</dd>
            <dt>Class Teacher</dt><dd>{myStudent?.classTeacher || '—'}</dd>
            <dt>Bus Route</dt><dd>{myStudent?.route || myStudent?.transport || '—'}</dd>
            <dt>Status</dt><dd>{myStudent?.fee ? <StatusBadge status={myStudent.fee} /> : '—'}</dd>
          </div>
          <div className="divider" />
          <b style={{ fontSize: 12.8 }}>সন্তানের সাম্প্রতিক কার্যক্রম</b>
          <div className="tl" style={{ marginTop: 12 }}>
            {activity.length === 0 && <div className="empty">কোনো কার্যক্রম রেকর্ড নেই</div>}
            {activity.map(([t, m, c]) => (
              <div className="tl-item" key={t}>
                <div className="tl-dot" style={{ background: c, boxShadow: `0 0 0 3px ${c}22` }} />
                <div><b>{t}</b><span>{m}</span></div>
              </div>
            ))}
          </div>
        </Card>
        <div className="stack">
          <Card title="শিক্ষার্থীর ফলাফল" sub={examName}>
            {myResults.length === 0 && <div className="empty">কোনো ফলাফল নেই</div>}
            {myResults.slice(0, 4).map((r) => (
              <div key={r.subject} style={{ marginBottom: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.6, marginBottom: 4 }}>
                  <b>{r.subject}</b><span className="hint">{r.obtained}/{r.full}</span>
                </div>
                <Progress value={(Number(r.obtained || 0) / Number(r.full || 100)) * 100} />
              </div>
            ))}
            <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }} onClick={() => nav('/exam/results')}>Full marksheet</button>
          </Card>
          <Card title="বেতন পরিশোধ" sub="সর্বশেষ ইনভয়েস">
            {myInvoices.length === 0 ? (
              <div className="empty">কোনো ইনভয়েস নেই</div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 12 }}>
                <span className="hint">{recentInv.month || recentInv.date || '—'} · {recentInv.head || '—'}</span><b>{fmt(recentInv.amount || 0)}</b>
              </div>
            )}
            <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => nav('/fees')}>
              <Icon name="money" size={15} /> এখনই পরিশোধ করুন
            </button>
          </Card>
        </div>
      </div>
    </>
  )
}
