import React, { useState } from 'react'
import { PageHead, Card, Badge, StatusBadge, Stat, SearchBox, Modal, Bars, Progress } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable, PrintKV } from '../components/PrintDoc'

const money = (n) => '৳' + Number(n).toLocaleString('en-US')


/* shared receipt printer — renders a real A4 fee receipt from the invoice row */
function downloadReceipt(r, db, print) {
  const money = (n) => '৳' + Number(n || 0).toLocaleString('en-US')
  const due = Math.max(0, (r.amount || 0) - (r.paid || 0))
  print(
    <PrintDoc db={db} title="ফি রিসিট / Fee Receipt" meta={r.id}>
      <PrintKV pairs={[
        ['ইনভয়েস / Invoice', r.id],
        ['শিক্ষার্থী / Student', r.student || r.student_name || '—'],
        ['শ্রেণি / Class', r.cls || '—'],
        ['খাত / Head', r.head || '—'],
        ['মোট / Amount', money(r.amount)],
        ['পরিশোধিত / Paid', money(r.paid)],
        ['বাকি / Due', money(due)],
        ['মাধ্যম / Method', r.method || '—'],
        ['Trx ID', r.trx || '—'],
        ['স্ট্যাটাস / Status', r.status || '—'],
        ['তারিখ / Date', r.date || new Date().toLocaleDateString('en-GB')],
      ]} />
      <p className="pd-mt pd-amount">মোট পরিশোধিত: {money(r.paid)}</p>
      <div className="pd-sign"><span>অভিভাবক</span><span>আদায়কারী</span></div>
    </PrintDoc>,
    'Fee Receipt'
  )
}

export function FeeCollection() {
  const { toast } = useApp()
  const { db, stats, collectFee, generateInvoices, monthlyCollection } = useData()
  const print = usePrint()
  const rows = db.invoices
  const [q, setQ] = useState('')
  const [pay, setPay] = useState(null)
  const [method, setMethod] = useState('bKash')
  const [amount, setAmount] = useState('')
  const [trx, setTrx] = useState('')
  const [gen, setGen] = useState(false)
  const monthNow = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
  const blankGen = () => ({ head: db.feeHeads[0]?.name || '', amount: db.feeHeads[0]?.amount || 0, cls: 'All', month: monthNow })
  const [genForm, setGenForm] = useState(blankGen)
  const trendLabel = monthlyCollection.length ? `${monthlyCollection[0].m} – ${monthlyCollection[monthlyCollection.length - 1].m}` : '—'

  const filtered = rows.filter((r) => [r.student, r.id, r.head].join(' ').toLowerCase().includes(q.toLowerCase()))

  const openPay = (r) => { setPay(r); setAmount(String(r.amount - r.paid)); setMethod('bKash'); setTrx('') }
  const collect = () => {
    const inv = collectFee(pay.id, { amount: Number(amount), method, trx: trx || 'TRX-' + Date.now().toString().slice(-6) })
    toast(`${pay.student} — ${money(amount)} গ্রহণ (${method}) · রিসিট SMS পাঠানো হয়েছে`)
    setPay(null)
    return inv
  }

  return (
    <>
      <PageHead
        title="বেতন ও ফি আদায় / Fee Collection"
        sub={`Session ${db.settings.session || '—'} · বাকি, আংশিক ও পরিশোধিত ইনভয়েস`}
        actions={
          <>
            <button className="btn" onClick={() => {
              const list = rows.filter((r) => r.status !== 'Paid')
              const csv = 'Invoice,Student,Class,Due\n' + list.map((r) => [r.id, r.student, r.cls, r.amount - r.paid].join(',')).join('\n')
              const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
              const a = document.createElement('a'); a.href = url; a.download = 'defaulters.csv'; a.click(); URL.revokeObjectURL(url)
              toast(`${list.length} defaulters এক্সপোর্ট হয়েছে`)
            }}><Icon name="download" size={15} /> Defaulter List</button>
            <button className="btn primary" onClick={() => { setGenForm(blankGen()); setGen(true) }}><Icon name="plus" size={15} /> Generate Invoice</button>
          </>
        }
      />

      <div className="stats">
        <Stat label="মোট আদায় (live)" value={money(stats.collected)} icon={<Icon name="money" size={20} />} delta={`${rows.filter((r) => r.status === 'Paid').length} invoices paid`} />
        <Stat label="মোট বকেয়া" value={money(stats.due)} icon={<Icon name="alert" size={20} />} tone="#fdecec" color="#b91c1c" delta={`${stats.defaulters} defaulters`} deltaDir="down" />
        <Stat label="মোট ইনভয়েস" value={rows.length} icon={<Icon name="doc" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="আংশিক" value={rows.filter((r) => r.status === 'Partial').length} icon={<Icon name="clock" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <Card title="মাসিক আদায় / Collection Trend" sub={trendLabel}>
          <Bars data={monthlyCollection} format={(v) => (v / 100000).toFixed(1) + 'L'} />
        </Card>
        <Card title="Payment Method" sub="এই মাসে আদায়ের মাধ্যম">
          {(() => {
            /* really counted from the invoices — no fixed percentages */
            const paid = db.invoices.filter((r) => Number(r.paid) > 0)
            const byMethod = paid.reduce((a, r) => {
              const key = r.method || 'Cash'
              a[key] = (a[key] || 0) + Number(r.paid || 0)
              return a
            }, {})
            const total = Object.values(byMethod).reduce((a, b) => a + b, 0)
            const COLORS = { bKash: '#e2136e', Nagad: '#f6921e', 'Bank Transfer': '#2a5298', Bank: '#2a5298', Cash: '#16a34a' }
            const rows = Object.entries(byMethod).sort((a, b) => b[1] - a[1])
            if (!rows.length) return <p className="hint" style={{ margin: 0 }}>এখনো কোনো পেমেন্ট আদায় হয়নি।</p>
            return rows.map(([m, v]) => {
              const pct = Math.round((v / total) * 100)
              return (
                <div key={m} style={{ marginBottom: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 5 }}>
                    <span style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                      <i style={{ width: 9, height: 9, borderRadius: 3, background: COLORS[m] || '#94a3b8' }} />{m}
                    </span>
                    <b>{pct}%</b>
                  </div>
                  <Progress value={pct} tone={COLORS[m] || '#94a3b8'} />
                </div>
              )
            })
          })()}
        </Card>
      </div>

      <Card noBody title="ইনভয়েস তালিকা / Invoice List" sub={`${filtered.length} invoices`} action={<SearchBox value={q} onChange={setQ} placeholder="শিক্ষার্থী / ইনভয়েস…" />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Invoice</th><th>Student</th><th>Class</th><th>Fee Head</th><th>Amount</th><th>Paid</th><th>Method</th><th>Date</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.id}</b></td>
                  <td>{r.student}</td>
                  <td>{r.cls}</td>
                  <td>{r.head}</td>
                  <td>{money(r.amount)}</td>
                  <td><b>{money(r.paid)}</b></td>
                  <td>{r.method}</td>
                  <td className="hint">{r.date}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    {r.status !== 'Paid'
                      ? <button className="btn sm primary" onClick={() => openPay(r)}>Collect</button>
                      : <button className="btn sm" onClick={() => downloadReceipt(r, db, print)}>Receipt</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {gen && (
        <Modal title="ইনভয়েস তৈরি / Generate Invoices" onClose={() => setGen(false)}
          footer={<><button className="btn" onClick={() => setGen(false)}>Cancel</button>
            <button className="btn primary" onClick={() => { const n = generateInvoices(genForm); toast(`${n} টি ইনভয়েস তৈরি হয়েছে`); setGen(false) }}>Generate for {genForm.cls === 'All' ? `${db.students.length} students` : genForm.cls}</button></>}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
            <div className="field"><label>Fee head</label>
              <select className="sel" style={{ width: '100%' }} value={genForm.head} onChange={(e) => {
                const h = db.feeHeads.find((x) => x.name === e.target.value)
                setGenForm({ ...genForm, head: e.target.value, amount: h ? h.amount : genForm.amount })
              }}>
                {db.feeHeads.map((h) => <option key={h.id}>{h.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Amount</label><input className="inp" type="number" style={{ width: '100%' }} value={genForm.amount} onChange={(e) => setGenForm({ ...genForm, amount: Number(e.target.value) })} /></div>
            <div className="field"><label>Class</label>
              <select className="sel" style={{ width: '100%' }} value={genForm.cls} onChange={(e) => setGenForm({ ...genForm, cls: e.target.value })}>
                <option>All</option>
                {db.classes.map((c) => <option key={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field"><label>Month / Period</label><input className="inp" style={{ width: '100%' }} value={genForm.month} onChange={(e) => setGenForm({ ...genForm, month: e.target.value })} /></div>
          </div>
          <div className="hint">ইনভয়েস তৈরি হলে শিক্ষার্থীদের Due স্ট্যাটাস ও ড্যাশবোর্ড আপডেট হবে।</div>
        </Modal>
      )}

      {pay && (
        <Modal
          title="ফি গ্রহণ / Collect Fee"
          onClose={() => setPay(null)}
          footer={<><button className="btn" onClick={() => setPay(null)}>Cancel</button><button className="btn primary" onClick={collect}>Confirm Payment</button></>}
        >
          <div className="kv" style={{ marginBottom: 16 }}>
            <dt>Student</dt><dd>{pay.student}</dd>
            <dt>Class</dt><dd>{pay.cls}</dd>
            <dt>Fee Head</dt><dd>{pay.head}</dd>
            <dt>Payable</dt><dd>{money(pay.amount - pay.paid)}</dd>
          </div>
          <div className="field"><label>Payment Method</label>
            <div className="chips" style={{ marginTop: 2 }}>
              {['bKash', 'Nagad', 'Bank', 'Cash'].map((m) => (
                <button key={m} className={`chip ${method === m ? 'active' : ''}`} onClick={() => setMethod(m)}>{m}</button>
              ))}
            </div>
          </div>
          <div className="field"><label>Amount</label><input className="inp" type="number" style={{ width: '100%' }} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div className="field"><label>Transaction / Receipt No.</label><input className="inp" style={{ width: '100%' }} placeholder="TRX-8821374" value={trx} onChange={(e) => setTrx(e.target.value)} /></div>
          <div className="hint">কনফার্ম করলে অভিভাবকের মোবাইলে অটো রিসিট SMS যাবে।</div>
        </Modal>
      )}
    </>
  )
}

export function Invoices() {
  const { db, stats, myStudent } = useData()
  const { toast } = useApp()
  const print = usePrint()
  const [q, setQ] = useState('')
  const rows = db.invoices.filter((r) => [r.student, r.id, r.head].join(' ').toLowerCase().includes(q.toLowerCase()))
  const first = db.invoices[0]
  const who = myStudent?.name || first?.student || '—'
  const clsLabel = myStudent ? `${myStudent.cls || '—'} (${myStudent.sec || '—'})` : (first?.cls || '—')
  const totalAmount = rows.reduce((a, r) => a + Number(r.amount || 0), 0)
  const totalPaid = rows.reduce((a, r) => a + Number(r.paid || 0), 0)
  const totalDue = rows.reduce((a, r) => a + (r.amount - r.paid), 0)
  return (
    <>
      <PageHead
        title="আমার ইনভয়েস / Invoice List"
        sub={`${who} · ${clsLabel} · Session ${db.settings.session || '—'}`}
        actions={<button className="btn" onClick={() => print(
          <PrintDoc db={db} title="ইনভয়েস তালিকা / Invoice List" meta={`${rows.length} invoices`}>
            <PrintTable
              head={['Invoice', 'Student', 'Class', 'Head', 'Amount', 'Paid', 'Due', 'Status']}
              rows={rows.map((r) => [r.id, r.student, r.cls, r.head, money(r.amount), money(r.paid), money(r.amount - r.paid), r.status])}
              align={['left', 'left', 'left', 'left', 'right', 'right', 'right', 'left']}
              foot={['', '', '', 'Total', money(totalAmount), money(totalPaid), money(totalDue), '']}
            />
          </PrintDoc>,
          'Invoice List'
        )}><Icon name="print" size={15} /> Print</button>}
      />
      <div className="stats">
        <Stat label="মোট ইনভয়েস" value={db.invoices.length} icon={<Icon name="doc" size={20} />} />
        <Stat label="পরিশোধিত" value={db.invoices.filter((r) => r.status === 'Paid').length} icon={<Icon name="check" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="বকেয়া" value={money(stats.due)} icon={<Icon name="alert" size={20} />} tone="#fdecec" color="#b91c1c" />
        <Stat label="আগামী কিস্তি" value={db.settings.nextInstallment || '—'} icon={<Icon name="clock" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <Card noBody title="ইনভয়েস" action={<SearchBox value={q} onChange={setQ} />}>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Invoice</th><th>Fee Head</th><th>Amount</th><th>Paid</th><th>Due</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.id}</b></td><td>{r.head}</td><td>{money(r.amount)}</td><td>{money(r.paid)}</td>
                  <td><b>{money(r.amount - r.paid)}</b></td>
                  <td><StatusBadge status={r.status} /></td>
                  <td><button className="btn sm" onClick={() => (r.status === 'Paid' ? downloadReceipt(r, db, print) : toast('উপরের Collect থেকে পেমেন্ট নিন', 'error'))}>{r.status === 'Paid' ? 'Receipt' : 'Pay Now'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

export function MyPayments() {
  const { toast } = useApp()
  const { db, collectFee, myInvoices, myStudent } = useData()
  const print = usePrint()
  const [step, setStep] = useState(1)
  const [method, setMethod] = useState('bKash')
  /* only the signed-in student's/child's invoices — never another family's */
  const dueRows = myInvoices.filter((r) => r.status !== 'Paid')
  const payer = myStudent?.name || db.students[0]?.name || ''
  const total = dueRows.reduce((a, r) => a + (r.amount - r.paid), 0)
  const payAll = () => {
    dueRows.forEach((r) => collectFee(r.id, { amount: r.amount - r.paid, method, trx: 'TRX-' + Date.now().toString().slice(-6) }))
    setStep(3)
    toast(`পেমেন্ট সফল · ${money(total)} · ${method}`)
  }

  return (
    <>
      <PageHead title="বেতন পরিশোধ / My Payments" sub={`${payer || 'Student'} · Live invoices`} />
      <div className="grid-2">
        <Card title="বকেয়া ইনভয়েস" sub={`${dueRows.length} invoices`}>
          {dueRows.length === 0 && (
            <div className="hint" style={{ padding: 12 }}>
              {myStudent ? 'কোনো বকেয়া নেই — সব পরিশোধিত।' : 'এই অ্যাকাউন্টের সাথে কোনো শিক্ষার্থী রেকর্ড লিংক করা নেই।'}
            </div>
          )}
          {dueRows.map((r) => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f3f6fa' }}>
              <div>
                <b style={{ fontSize: 12.9 }}>{r.head}</b>
                <div className="hint">{r.id} · paid {money(r.paid)}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <b>{money(r.amount - r.paid)}</b>
                <div><StatusBadge status={r.status} /></div>
              </div>
            </div>
          ))}
          <div className="divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
            <b>মোট পরিশোধযোগ্য</b><b style={{ color: '#2a5298' }}>{money(total)}</b>
          </div>
        </Card>

        <Card title="পেমেন্ট করুন" sub="bKash / Nagad / Bank / Cash">
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            {[1, 2, 3].map((s) => (
              <div key={s} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', margin: '0 auto 6px', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, background: step >= s ? '#2a5298' : '#eef2f8', color: step >= s ? '#fff' : '#8b99b1' }}>{s}</div>
                <div className="hint" style={{ fontSize: 10.5 }}>{['Method', 'Confirm', 'Done'][s - 1]}</div>
              </div>
            ))}
          </div>

          {step === 1 && (
            <>
              <div className="field"><label>Payment Method</label>
                <div className="chips">
                  {['bKash', 'Nagad', 'Bank', 'Cash'].map((m) => (
                    <button key={m} className={`chip ${method === m ? 'active' : ''}`} onClick={() => setMethod(m)}>{m}</button>
                  ))}
                </div>
              </div>
              {method !== 'Cash' && (
                <div className="field"><label>{method} Mobile / Account Number</label><input className="inp" style={{ width: '100%' }} placeholder="01XXXXXXXXX" /></div>
              )}
              <div className="field"><label>Amount</label><input className="inp" style={{ width: '100%' }} defaultValue={total} /></div>
              <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setStep(2)}>Continue</button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="kv" style={{ marginBottom: 14 }}>
                <dt>Method</dt><dd>{method}</dd>
                <dt>Amount</dt><dd>{money(total)}</dd>
                <dt>Fee Head</dt><dd>{dueRows.map((r) => r.head).join(' + ') || '—'}</dd>
                <dt>Student</dt><dd>{payer || '—'}</dd>
              </div>
              <div className="hint" style={{ marginBottom: 14 }}>
                নিশ্চিত করলে পেমেন্ট ডাটাবেজে রেকর্ড হবে ({dueRows.length} ইনভয়েস · {method})।
              </div>
              <div style={{ display: 'flex', gap: 9 }}>
                <button className="btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setStep(1)}>Back</button>
                <button className="btn primary" style={{ flex: 1, justifyContent: 'center' }} disabled={!dueRows.length}
                  onClick={() => {
                    if (!dueRows.length) { toast('কোনো বকেয়া নেই', 'error'); return }
                    payAll()
                  }}>Pay {money(total)}</button>
              </div>
            </>
          )}

          {step === 3 && (
            <div style={{ textAlign: 'center', padding: '14px 0' }}>
              <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#e8f7ee', color: '#16a34a', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
                <Icon name="check" size={28} />
              </div>
              <h4 style={{ fontSize: 16 }}>পেমেন্ট সফল হয়েছে</h4>
              <p className="hint" style={{ marginTop: 6 }}>TRX-{Date.now().toString().slice(-6)} · {money(total)} · {method}</p>
              <div style={{ display: 'flex', gap: 9, marginTop: 16 }}>
                <button className="btn" style={{ flex: 1, justifyContent: 'center' }} onClick={() => print(
                  <PrintDoc db={db} title="ফি রিসিট / Fee Receipt" meta={payer || 'Student'}>
                    <PrintKV pairs={[
                      ['শিক্ষার্থী / Student', payer || '—'],
                      ['মাধ্যম / Method', method],
                      ['মোট / Total', money(total)],
                      ['তারিখ / Date', new Date().toLocaleDateString('en-GB')],
                    ]} />
                    <div className="pd-mt">
                      <PrintTable
                        head={['Invoice', 'Head', 'Amount']}
                        rows={dueRows.map((r) => [r.id, r.head, money(r.amount - r.paid)])}
                        align={['left', 'left', 'right']}
                      />
                    </div>
                    <p className="pd-mt pd-amount">মোট পরিশোধিত: {money(total)}</p>
                    <div className="pd-sign"><span>অভিভাবক</span><span>আদায়কারী</span></div>
                  </PrintDoc>,
                  'Fee Receipt'
                )}>Download Receipt</button>
                <button className="btn primary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setStep(1)}>Done</button>
              </div>
            </div>
          )}
        </Card>
      </div>

    </>
  )
}

export function Accounts() {
  const { toast } = useApp()
  const { db, stats, addExpense, monthlyCollection } = useData()
  const income = stats.collected
  const expense = db.expenses.reduce((a, e) => a + Number(e.amount || 0), 0)
  const [form, setForm] = useState(null)
  const expMonths = new Set(db.expenses.map((e) => String(e.date || '').slice(0, 7)).filter(Boolean))
  const avgExpense = expMonths.size ? expense / expMonths.size : 0
  const avgLabel = avgExpense >= 100000 ? `৳${(avgExpense / 100000).toFixed(2)}L` : `৳${Math.round(avgExpense).toLocaleString('en-US')}`
  const byHead = db.expenses.reduce((a, e) => { const h = e.head || '—'; a[h] = (a[h] || 0) + Number(e.amount || 0); return a }, {})
  const headRows = Object.entries(byHead).sort((a, b) => b[1] - a[1])
  const maxHead = Math.max(1, ...headRows.map(([, v]) => v))
  const HEAD_COLORS = ['#2a5298', '#4a86d8', '#f5b301', '#16a34a', '#9333ea', '#e2136e']
  const trendLabel = monthlyCollection.length ? `${monthlyCollection[0].m} – ${monthlyCollection[monthlyCollection.length - 1].m}` : '—'
  return (
    <>
      <PageHead
        title="হিসাব / Accounts & Finance"
        sub={`Session ${db.settings.session || '—'} · আয়-ব্যয় ও লেজার`}
        actions={
          <>
            <button className="btn" onClick={() => {
              const csv = 'Head,Date,Amount,RecordedBy\n' + db.expenses.map((e) => [e.head, e.date, e.amount, e.by].join(',')).join('\n')
              const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
              const a = document.createElement('a'); a.href = url; a.download = 'expenses.csv'; a.click(); URL.revokeObjectURL(url)
              toast('Expense statement ডাউনলোড হয়েছে')
            }}><Icon name="download" size={15} /> Export</button>
            <button className="btn primary" onClick={() => setForm({ head: '', amount: '', by: 'Accounts' })}><Icon name="plus" size={15} /> নতুন লেনদেন</button>
          </>
        }
      />
      <div className="stats">
        <Stat label="মোট আয় / Total Income" value={money(income)} icon={<Icon name="arrowDown" size={20} />} tone="#e8f7ee" color="#15803d" />
        <Stat label="মোট ব্যয় / Total Expense" value={money(expense)} icon={<Icon name="arrowUp" size={20} />} tone="#fdecec" color="#b91c1c" />
        <Stat label="নিট ব্যালেন্স" value={money(income - expense)} icon={<Icon name="wallet" size={20} />} />
        <Stat label="ব্যয় এন্ট্রি" value={db.expenses.length} icon={<Icon name="money" size={20} />} tone="#fdf3e3" color="#b45309" />
      </div>
      <div className="grid-2">
        <Card title="মাসিক আয় বনাম ব্যয়" sub={trendLabel}>
          <Bars data={monthlyCollection.map((m) => ({ m: m.m, v: m.v }))} format={(v) => (v / 100000).toFixed(1) + 'L'} />
          <div className="divider" />
          <div className="legend"><span><i style={{ background: '#2a5298' }} />Income</span><span><i style={{ background: '#f5b301' }} />Expense ~ {avgLabel} avg</span></div>
        </Card>
        <Card title="ব্যয়ের খাত / Expense Heads" sub="সর্বকালীন">
          {headRows.length === 0 && <p className="hint" style={{ margin: 0 }}>কোনো ব্যয় রেকর্ড নেই।</p>}
          {headRows.map(([h, v], i) => (
            <div key={h} style={{ marginBottom: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.7, marginBottom: 5 }}>
                <span style={{ display: 'flex', gap: 7, alignItems: 'center' }}><i style={{ width: 9, height: 9, borderRadius: 3, background: HEAD_COLORS[i % HEAD_COLORS.length] }} />{h}</span>
                <b>{money(v)}</b>
              </div>
              <Progress value={(v / maxHead) * 100} tone={HEAD_COLORS[i % HEAD_COLORS.length]} />
            </div>
          ))}
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Card noBody title="সাম্প্রতিক ব্যয় / Expense Register" sub="live entries">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>ID</th><th>Date</th><th>Head</th><th>Amount</th><th>Recorded by</th></tr></thead>
              <tbody>
                {db.expenses.slice(0, 8).map((e) => (
                  <tr key={e.id}><td>{e.id}</td><td className="hint">{e.date}</td><td>{e.head}</td><td><b>{money(e.amount)}</b></td><td>{e.by}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {form && (
        <Modal title="নতুন লেনদেন / Add Expense" onClose={() => setForm(null)}
          footer={<><button className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn primary" onClick={() => {
              if (!form.head.trim() || !form.amount) { toast('খাত ও টাকার পরিমাণ দিন', 'error'); return }
              addExpense({ ...form, amount: Number(form.amount) }); toast('ব্যয় রেকর্ড হয়েছে'); setForm(null)
            }}>Save</button></>}>
          <div className="field"><label>Expense head</label><input className="inp" style={{ width: '100%' }} value={form.head} onChange={(e) => setForm({ ...form, head: e.target.value })} placeholder="Electricity bill" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field"><label>Amount</label><input className="inp" type="number" style={{ width: '100%' }} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="field"><label>Recorded by</label>
              <select className="sel" style={{ width: '100%' }} value={form.by} onChange={(e) => setForm({ ...form, by: e.target.value })}>
                {['Accounts', 'Academic', 'Transport', 'Admin', 'ICT'].map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
