import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import FormShell from '../components/FormShell'
import { getOnlineExams, submitExamAttempt } from '../lib/firebase'
import { findExam, scoreAttempt, totalMarks, examWindow, shuffled, fmtClock } from '../lib/exams'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable, PrintKV } from '../components/PrintDoc'

/* printed result / answer-sheet for one attempt */
function ResultDoc({ exam, who, result, answers }) {
  return (
    <PrintDoc db={{ settings: {} }} title={`${exam.title} — ফলাফল / Result`}
      meta={[exam.subject, exam.cls].filter(Boolean).join(' · ')}>
      <PrintKV pairs={[
        ['নাম / Name', who.name],
        ['রোল / Roll', who.roll || '—'],
        ['শ্রেণি / Class', who.cls || '—'],
        ['প্রাপ্ত নম্বর / Score', `${result.score} / ${result.total}`],
        ['শতকরা / Percentage', `${result.pct}%`],
        ['সঠিক উত্তর / Correct', `${result.correct} টি`],
        ['ফলাফল / Result', result.pass ? 'উত্তীর্ণ / Pass' : 'অনুত্তীর্ণ / Fail'],
      ]} />
      <div className="pd-mt">
        <PrintTable
          align={['left', 'left', 'left']}
          head={['প্রশ্ন / Question', 'আপনার উত্তর / Your answer', 'সঠিক / Correct']}
          rows={(exam.questions || []).map((q, i) => {
            const picked = answers[q.id]
            return [
              `${i + 1}. ${q.text || '—'}`,
              picked === undefined ? '—' : (q.options[picked] ?? '—'),
              Number(picked) === Number(q.correct) ? '✔' : '✘',
            ]
          })}
        />
      </div>
    </PrintDoc>
  )
}

/* `/x/:examId` — the public, login-free address of an online MCQ exam. */
export default function PublicExam() {
  const { examId } = useParams()
  const print = usePrint()
  const [exam, setExam] = useState(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState('intro')     // intro | taking | submitted
  const [who, setWho] = useState({ name: '', roll: '', cls: '' })
  const [answers, setAnswers] = useState({})
  const [left, setLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [dupe, setDupe] = useState(false)
  const timerRef = useRef(null)
  const submittedRef = useRef(false)

  useEffect(() => {
    let live = true
    ;(async () => {
      const list = await getOnlineExams()
      if (live) { setExam(findExam(list, examId)); setLoading(false) }
    })()
    return () => { live = false }
  }, [examId])

  /* display order — shuffled once when the exam starts (scoring keys on question id) */
  const order = useMemo(() => {
    if (!exam) return []
    return exam.shuffle ? shuffled(exam.questions || []) : (exam.questions || [])
  }, [exam, phase])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearInterval(timerRef.current), [])

  const window_ = exam ? examWindow(exam) : { open: false, reason: 'open' }

  const start = () => {
    setErr('')
    if (!String(who.name).trim()) { setErr('আপনার নাম লিখুন।'); return }
    setPhase('taking')
    setLeft(exam.durationMins * 60)
    submittedRef.current = false
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) { clearInterval(timerRef.current); return 0 }
        return s - 1
      })
    }, 1000)
  }

  /* auto-submit the moment the clock hits zero */
  useEffect(() => {
    if (phase === 'taking' && left === 0 && !submittedRef.current) submit(true)
  }, [left, phase])   // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (auto = false) => {
    if (submittedRef.current) return
    submittedRef.current = true
    clearInterval(timerRef.current)
    setBusy(true)
    const scored = scoreAttempt(exam, answers)
    setResult(scored)
    try {
      await submitExamAttempt({
        examId: exam.id,
        examTitle: exam.title,
        name: String(who.name).trim(),
        roll: String(who.roll).trim(),
        cls: String(who.cls).trim(),
        score: scored.score,
        total: scored.total,
        correct: scored.correct,
        pct: scored.pct,
        pass: scored.pass,
        answers,
      })
      try { localStorage.setItem(`sspoint_exam_done_${exam.id}_${String(who.name).trim().toLowerCase()}`, '1') } catch { /* ignore */ }
    } catch (e) {
      console.warn('[sspoint] exam submit failed', e)
      setErr('উত্তর সংরক্ষণে সমস্যা হয়েছে — তবে নিচে আপনার ফল দেখানো হয়েছে।')
    } finally {
      setBusy(false)
      setPhase('submitted')
    }
    if (auto) { /* no-op — the result screen shows the auto-submit happened */ }
  }

  const pick = (qid, oi) => setAnswers((a) => ({ ...a, [qid]: oi }))

  const shell = (children) => <FormShell form={{ title: exam?.title || 'অনলাইন পরীক্ষা', desc: exam?.desc || '', kind: 'exam' }}>{children}</FormShell>

  if (loading) return shell(<p className="al-sub" style={{ margin: '8px 0' }}>পরীক্ষা লোড হচ্ছে…</p>)

  if (!exam) {
    return shell(
      <>
        <h2 className="al-h">পরীক্ষাটি পাওয়া যায়নি <span>/ Not found</span></h2>
        <p className="al-sub">এই লিংকটি সঠিক নয় বা পরীক্ষাটি সরিয়ে ফেলা হয়েছে। স্কুল অফিসে যোগাযোগ করুন।</p>
        <Link className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} to="/login">লগইন পেজে যান</Link>
      </>
    )
  }

  if (!exam.enabled) {
    return shell(
      <>
        <h2 className="al-h">পরীক্ষাটি সক্রিয় নয় <span>/ Inactive</span></h2>
        <p className="al-sub">অ্যাডমিন এই পরীক্ষাটি বন্ধ রেখেছেন।</p>
      </>
    )
  }

  if (!exam.accepting) {
    return shell(
      <>
        <h2 className="al-h">{exam.title} <span>/ Closed</span></h2>
        <p className="al-sub">এই পরীক্ষাটি এখন বন্ধ — নতুন উত্তর নেওয়া হচ্ছে না।</p>
      </>
    )
  }

  if (!window_.open) {
    return shell(
      <>
        <h2 className="al-h">{exam.title} <span>/ Not open</span></h2>
        <p className="al-sub">
          {window_.reason === 'not-started'
            ? 'পরীক্ষা এখনো শুরু হয়নি — নির্ধারিত সময়ে আবার চেষ্টা করুন।'
            : 'পরীক্ষার নির্ধারিত সময় শেষ হয়ে গেছে।'}
        </p>
        {exam.startAt && <p className="al-sub">শুরু: <b>{String(exam.startAt).replace('T', ' ')}</b></p>}
      </>
    )
  }

  if (phase === 'submitted') {
    const showResult = exam.showResultNow
    return shell(
      <>
        <h2 className="al-h">উত্তর জমা হয়েছে <span>/ Submitted</span></h2>
        {err && <div className="lg-err"><span>{err}</span></div>}
        <p className="al-sub">{who.name} — {exam.title}</p>
        {showResult && result ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '10px 0 4px' }}>
              <div><div className="hint">প্রাপ্ত নম্বর</div><h3 style={{ fontSize: 22 }}>{result.score} / {result.total}</h3></div>
              <div><div className="hint">শতকরা</div><h3 style={{ fontSize: 22 }}>{result.pct}%</h3></div>
              <div><div className="hint">সঠিক উত্তর</div><h3 style={{ fontSize: 18 }}>{result.correct} টি</h3></div>
              <div><div className="hint">ফলাফল</div><h3 style={{ fontSize: 18, color: result.pass ? '#16a34a' : '#dc2626' }}>{result.pass ? 'উত্তীর্ণ / Pass' : 'অনুত্তীর্ণ / Fail'}</h3></div>
            </div>
            <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
              onClick={() => print(<ResultDoc exam={exam} who={who} result={result} answers={answers} />, 'Result')}>
              ফলাফল প্রিন্ট / PDF
            </button>
          </>
        ) : (
          <p className="al-sub">আপনার উত্তর সফলভাবে জমা হয়েছে। ফলাফল পরবর্তীতে প্রকাশ করা হবে।</p>
        )}
        <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
      </>
    )
  }

  if (phase === 'intro') {
    return shell(
      <form onSubmit={(e) => { e.preventDefault(); start() }}>
        <h2 className="al-h">{exam.title} <span>/ Exam</span></h2>
        <p className="al-sub">
          {[exam.subject, exam.cls].filter(Boolean).join(' · ')}
          {exam.subject || exam.cls ? ' · ' : ''}সময় <b>{exam.durationMins} মিনিট</b> · মোট নম্বর <b>{totalMarks(exam)}</b>
        </p>
        {exam.desc && <p className="al-sub">{exam.desc}</p>}
        {dupe && <div className="lg-err"><span>আপনি ইতিমধ্যে এই পরীক্ষা দিয়েছেন — আবার দিলে নতুন এক attempt হিসেবে জমা হবে।</span></div>}
        {err && <div className="lg-err"><span>{err}</span></div>}
        <div className="field"><label>নাম / Name *</label>
          <input className="inp" style={{ width: '100%' }} value={who.name}
            onChange={(e) => setWho((w) => ({ ...w, name: e.target.value }))}
            onBlur={() => { try { setDupe(!!localStorage.getItem(`sspoint_exam_done_${exam.id}_${String(who.name).trim().toLowerCase()}`)) } catch { /* ignore */ } }} /></div>
        <div className="field"><label>রোল / Roll</label>
          <input className="inp" style={{ width: '100%' }} value={who.roll} onChange={(e) => setWho((w) => ({ ...w, roll: e.target.value }))} /></div>
        <div className="field"><label>শ্রেণি / Class</label>
          <input className="inp" style={{ width: '100%' }} value={who.cls} onChange={(e) => setWho((w) => ({ ...w, cls: e.target.value }))} placeholder={exam.cls || ''} /></div>
        <button className="btn primary" type="submit" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
          পরীক্ষা শুরু করুন / Start Exam
        </button>
        <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
      </form>
    )
  }

  /* phase === 'taking' */
  const urgent = left <= 60
  const answered = Object.keys(answers).length
  return (
    <div className="al" style={{ display: 'block' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, background: 'var(--surface, #fff)', zIndex: 5 }}>
        <div>
          <b>{exam.title}</b>
          <div className="hint">{who.name} · উত্তর দেওয়া {answered}/{order.length}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="hint">বাকি সময়</div>
          <b style={{ fontSize: 20, fontVariantNumeric: 'tabular-nums', color: urgent ? '#dc2626' : 'inherit' }}>{fmtClock(left)}</b>
        </div>
      </div>
      <div style={{ padding: 16, maxWidth: 820, margin: '0 auto' }}>
        {order.map((q, i) => (
          <div key={q.id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{i + 1}. {q.text || '—'} <span className="hint">({q.marks} নম্বর)</span></div>
            <div style={{ display: 'grid', gap: 6 }}>
              {(q.options || []).map((o, oi) => {
                const on = answers[q.id] === oi
                return (
                  <label key={oi} style={{
                    display: 'flex', gap: 9, alignItems: 'center', padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                    border: `1px solid ${on ? '#2a5298' : 'var(--line)'}`, background: on ? 'rgba(42,82,152,0.08)' : 'transparent',
                  }}>
                    <input type="radio" name={q.id} checked={on} onChange={() => pick(q.id, oi)} />
                    <span>{o || `অপশন ${oi + 1}`}</span>
                  </label>
                )
              })}
            </div>
          </div>
        ))}
        <button className="btn primary" type="button" disabled={busy} onClick={() => submit(false)}
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
          {busy ? 'জমা হচ্ছে…' : 'পরীক্ষা শেষ করে জমা দিন / Submit'}
        </button>
        <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
      </div>
    </div>
  )
}
