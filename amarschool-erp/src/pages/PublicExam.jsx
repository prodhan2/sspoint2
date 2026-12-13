import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import FormShell from '../components/FormShell'
import { getOnlineExams, submitExamAttempt, getExamAttempts, signInWithGoogle, finishRedirect, watchAuth, resolveUser, getExamLock, saveExamLock } from '../lib/firebase'
import { findExam, scoreAttempt, totalMarks, examWindow, shuffled, fmtClock, rankAttempts, rankOf } from '../lib/exams'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable, PrintKV } from '../components/PrintDoc'

/* printed result / answer-sheet for one attempt */
function ResultDoc({ exam, who, result, answers, rank }) {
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
        ...(rank ? [['মেধাস্থান / Rank', String(rank)]] : []),
        ['ফলাফল / Result', result.pass ? 'উত্তীর্ণ / Pass' : 'অনুত্তীর্ণ / Fail'],
      ]} />
      <div className="pd-mt">
        <PrintTable
          align={['left', 'left', 'left', 'left']}
          head={['প্রশ্ন / Question', 'আপনার উত্তর / Your answer', 'সঠিক / Correct', 'ব্যাখ্যা / Explanation']}
          rows={(exam.questions || []).map((q, i) => {
            const picked = answers[q.id]
            return [
              `${i + 1}. ${q.text || '—'}`,
              picked === undefined ? '—' : (q.options[picked] ?? '—'),
              Number(picked) === Number(q.correct) ? '✔' : '✘',
              q.explain || '—',
            ]
          })}
        />
      </div>
    </PrintDoc>
  )
}

/* post-exam answer key — every option, the correct one, the student's pick,
   and the admin-written explanation */
function SolutionList({ exam, answers }) {
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      {(exam.questions || []).map((q, i) => {
        const picked = answers[q.id]
        const ok = Number(picked) === Number(q.correct)
        return (
          <div key={q.id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 6 }}>
              <div style={{ fontWeight: 600, flex: 1 }}>
                {i + 1}. {q.text || '—'} <span className="hint">({q.marks} নম্বর)</span>
              </div>
              <span className={`badge ${ok ? 'green' : 'red'}`}>{ok ? 'সঠিক' : 'ভুল'}</span>
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              {(q.options || []).map((o, oi) => {
                const isCorrect = oi === Number(q.correct)
                const isPicked = Number(picked) === oi
                return (
                  <div key={oi} style={{
                    padding: '5px 9px', borderRadius: 7, fontSize: 13,
                    border: `1px solid ${isCorrect ? '#16a34a' : isPicked ? '#dc2626' : 'var(--line)'}`,
                    background: isCorrect ? 'rgba(22,163,74,0.08)' : isPicked ? 'rgba(220,38,38,0.07)' : 'transparent',
                  }}>
                    {o || `অপশন ${oi + 1}`}
                    {isCorrect && <b style={{ color: '#15803d' }}> — সঠিক উত্তর</b>}
                    {isPicked && !isCorrect && <span style={{ color: '#b91c1c' }}> — আপনার উত্তর</span>}
                  </div>
                )
              })}
            </div>
            {q.explain && (
              <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--muted)', background: 'rgba(0,0,0,0.03)', padding: '6px 9px', borderRadius: 7 }}>
                <b>ব্যাখ্যা:</b> {q.explain}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* `/x/:examId` — the public address of an online MCQ exam.
   Taking an exam now requires a Google sign-in with an admin-approved
   SSPoint account (`directory`); the student's name/roll/class come from
   that account, so nothing is typed at exam time. */
export default function PublicExam() {
  const { examId } = useParams()
  const print = usePrint()
  const [exam, setExam] = useState(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState('intro')     // intro | taking | submitted
  const [who, setWho] = useState({ name: '', roll: '', cls: '' })
  const [gate, setGate] = useState('checking')    // checking | signedout | blocked | pending | ready
  const [profile, setProfile] = useState(null)
  const [gateErr, setGateErr] = useState('')
  const [gBusy, setGBusy] = useState(false)
  const [lock, setLock] = useState(null)          // server-side one-attempt lock for this account
  const [answers, setAnswers] = useState({})
  const [left, setLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [dupe, setDupe] = useState(false)
  const [ranked, setRanked] = useState([])
  const [myRank, setMyRank] = useState(null)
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

  /* exam দিতে Google login বাধ্যতামূলক — SSPoint account (`directory`) থাকলে সরাসরি,
     না থাকলে registration form-এ। নাম/রোল/শ্রেণি account থেকেই আসে, টাইপ করতে হয় না। */
  useEffect(() => {
    let live = true
    let off = null
    ;(async () => {
      /* finish a redirect-based sign-in that started from a blocked popup */
      try { await finishRedirect() } catch { /* ignore */ }
      off = watchAuth(async (fbUser) => {
        if (!live) return
        if (!fbUser) { setProfile(null); setGate('signedout'); return }
        const p = await resolveUser(fbUser)
        if (!live) return
        if (p?.blocked) {
          setProfile(null)
          setGate(p.reason === 'pending' ? 'pending' : 'blocked')
          return
        }
        setProfile(p)
        setWho({ name: p.name || '', roll: p.roll || '', cls: p.cls || '' })
        try { setDupe(!!localStorage.getItem(`sspoint_exam_done_${examId}_${String(p.email || '').toLowerCase()}`)) } catch { /* ignore */ }
        /* server-side one-attempt lock — a student who already started this exam
           can never re-enter (survives refresh, tab close and the back button) */
        if (p.role === 'student') {
          const lk = await getExamLock(examId, p.email)
          if (!live) return
          setLock(lk)
        } else {
          setLock(null)
        }
        setGate('ready')
      })
    })()
    return () => { live = false; if (off) off() }
  }, [])

  const doSignIn = async () => {
    setGateErr('')
    setGBusy(true)
    try {
      const r = await signInWithGoogle()
      if (r?.redirect) return          /* page will reload; the watch above picks it up */
      if (!r?.ok) setGateErr(r?.error || 'সাইন ইন করা যায়নি — আবার চেষ্টা করুন।')
    } catch (e) {
      setGateErr(String(e?.message || e))
    } finally {
      setGBusy(false)
    }
  }

  /* display order — shuffled once when the exam starts (scoring keys on question id) */
  const order = useMemo(() => {
    if (!exam) return []
    return exam.shuffle ? shuffled(exam.questions || []) : (exam.questions || [])
  }, [exam, phase])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearInterval(timerRef.current), [])

  const window_ = exam ? examWindow(exam) : { open: false, reason: 'open' }

  const start = async () => {
    if (busy) return
    setErr('')
    if (!String(who.name).trim()) { setErr('অ্যাকাউন্ট থেকে নাম পাওয়া যায়নি — আবার সাইন ইন করুন।'); return }
    /* lock this exam to this account BEFORE starting — one attempt only, no re-entry */
    if (profile?.role === 'student') {
      setBusy(true)
      try {
        await saveExamLock({ examId: exam.id, examTitle: exam.title, email: profile.email, name: who.name, roll: who.roll, cls: who.cls })
        setLock(true)
      } catch (e) {
        /* likely already locked (another tab) — re-check and block */
        const lk = await getExamLock(exam.id, profile.email).catch(() => null)
        setBusy(false)
        if (lk) { setLock(lk); return }
        setErr('পরীক্ষা শুরু করা যায়নি — ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।')
        return
      }
      setBusy(false)
    }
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

  /* warn before a refresh / tab-close while the exam is running — leaving locks
     the exam for this account, so an accidental reload cannot be undone */
  useEffect(() => {
    if (phase !== 'taking') return undefined
    const onBefore = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBefore)
    return () => window.removeEventListener('beforeunload', onBefore)
  }, [phase])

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
        email: String(profile?.email || '').trim().toLowerCase(),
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
      try { localStorage.setItem(`sspoint_exam_done_${exam.id}_${String(profile?.email || who.name).trim().toLowerCase()}`, '1') } catch { /* ignore */ }
      /* pull every attempt of this exam → build the public ranking */
      const attempts = await getExamAttempts(exam.id)
      const rk = rankAttempts(attempts)
      setRanked(rk)
      setMyRank(rankOf(rk, { name: who.name, roll: who.roll }))
    } catch (e) {
      console.warn('[sspoint] exam submit failed', e)
      setErr('উত্তর সংরক্ষণে সমস্যা হয়েছে — তবে নিচে আপনার ফল দেখানো হয়েছে।')
    } finally {
      setBusy(false)
      setPhase('submitted')
    }
    if (auto) { /* no-op — the result screen shows the auto-submit happened */ }
  }

  const pick = (qid, oi) => setAnswers((a) => {
    /* once answered, a locked question can never be changed */
    if (exam?.lockAnswer && a[qid] !== undefined && a[qid] !== null) return a
    return { ...a, [qid]: oi }
  })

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
    const isMe = (r) =>
      (profile?.email && String(r.email || '').trim().toLowerCase() === String(profile.email).trim().toLowerCase())
      || (String(r.name || '').trim().toLowerCase() === String(who.name).trim().toLowerCase()
          && String(r.roll || '').trim() === String(who.roll).trim())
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
              <div><div className="hint">মেধাস্থান / Rank</div><h3 style={{ fontSize: 18 }}>{myRank ? `${myRank} / ${ranked.length}` : '—'}</h3></div>
              <div><div className="hint">মোট পরীক্ষার্থী</div><h3 style={{ fontSize: 18 }}>{ranked.length || '—'}</h3></div>
            </div>
            <button className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
              onClick={() => print(<ResultDoc exam={exam} who={who} result={result} answers={answers} rank={myRank} />, 'Result')}>
              ফলাফল ও সমাধান প্রিন্ট / PDF
            </button>

            {ranked.length > 1 && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ fontSize: 13, marginBottom: 8 }}>মেধা তালিকা / Ranking</h4>
                <div className="table-wrap">
                  <table className="tbl">
                    <thead><tr><th>মেধাস্থান</th><th>নাম</th><th>রোল</th><th>নম্বর</th><th>%</th></tr></thead>
                    <tbody>
                      {ranked.map((r, i) => (
                        <tr key={i} style={isMe(r) ? { background: 'rgba(42,82,152,0.10)' } : undefined}>
                          <td><b>{r.rank}</b></td>
                          <td>{r.name}{isMe(r) && <span className="hint"> (আপনি)</span>}</td>
                          <td>{r.roll || '—'}</td>
                          <td>{r.score} / {r.total}</td>
                          <td>{r.pct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <h4 style={{ fontSize: 13, marginBottom: 2 }}>সমাধান / Solution & ব্যাখ্যা</h4>
              <SolutionList exam={exam} answers={answers} />
            </div>
          </>
        ) : (
          <p className="al-sub">আপনার উত্তর সফলভাবে জমা হয়েছে। ফলাফল পরবর্তীতে প্রকাশ করা হবে।</p>
        )}
        <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
      </>
    )
  }

  if (phase === 'intro') {
    /* login বাধ্যতামূলক — account যাচাই না হওয়া পর্যন্ত পরীক্ষা শুরু করা যাবে না */
    if (gate !== 'ready') {
      return shell(
        <>
          <h2 className="al-h">{exam.title} <span>/ Exam</span></h2>
          <p className="al-sub">
            {[exam.subject, exam.cls].filter(Boolean).join(' · ')}
            {exam.subject || exam.cls ? ' · ' : ''}সময় <b>{exam.durationMins} মিনিট</b> · মোট নম্বর <b>{totalMarks(exam)}</b>
          </p>
          {exam.desc && <p className="al-sub">{exam.desc}</p>}

          {gate === 'checking' && <p className="al-sub" style={{ margin: '8px 0' }}>অ্যাকাউন্ট যাচাই হচ্ছে…</p>}

          {gate === 'signedout' && (
            <>
              <p className="al-sub" style={{ margin: '4px 0 10px' }}>
                পরীক্ষা দিতে হলে আপনার <b>SSPoint Google account</b> দিয়ে সাইন ইন করুন। যে account ইতিমধ্যে সিস্টেমে আছে সে সরাসরি পরীক্ষা দিতে পারবে।
              </p>
              {gateErr && <div className="lg-err"><span>{gateErr}</span></div>}
              <button className="btn primary" type="button" disabled={gBusy} onClick={doSignIn}
                style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                {gBusy ? 'সাইন ইন করা হচ্ছে…' : 'Google দিয়ে সাইন ইন করুন'}
              </button>
            </>
          )}

          {gate === 'blocked' && (
            <>
              <div className="lg-err"><span>এই Google ইমেইলের কোনো SSPoint account পাওয়া যায়নি।</span></div>
              <p className="al-sub">পরীক্ষা দিতে হলে আগে রেজিস্ট্রেশন করুন — অ্যাডমিন অনুমোদনের পর নিজের account দিয়েই পরীক্ষা দিতে পারবেন।</p>
              <Link className="btn primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} to="/register">রেজিস্ট্রেশন ফরমে যান</Link>
            </>
          )}

          {gate === 'pending' && (
            <>
              <div className="lg-err"><span>আপনার account এখনো অ্যাডমিন অনুমোদন পায়নি।</span></div>
              <p className="al-sub">অনুমোদিত হলে এই Google account দিয়েই পরীক্ষা দিতে পারবেন।</p>
            </>
          )}
          <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
        </>
      )
    }

    /* server-side one-attempt lock (or a previous local attempt) → no re-entry */
    if (lock || dupe) {
      return shell(
        <>
          <h2 className="al-h">{exam.title} <span>/ Locked</span></h2>
          <div className="lg-err"><span>আপনি ইতিমধ্যে এই পরীক্ষায় অংশ নিয়েছেন।</span></div>
          <p className="al-sub">
            প্রতি শিক্ষার্থী একটি পরীক্ষা কেবল <b>একবারই</b> দিতে পারে — একবার শুরু করার পর আর ঢোকা যায় না (refresh, tab বন্ধ বা back button করলেও)।
          </p>
          <p className="al-sub">
            {who.name}
            {profile?.email ? <> · <span className="hint">{profile.email}</span></> : null}
          </p>
          <p className="al-sub">কোনো সমস্যা হলে স্কুল অফিসে যোগাযোগ করুন।</p>
          <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
        </>
      )
    }

    return shell(
      <form onSubmit={(e) => { e.preventDefault(); start() }}>
        <h2 className="al-h">{exam.title} <span>/ Exam</span></h2>
        <p className="al-sub">
          {[exam.subject, exam.cls].filter(Boolean).join(' · ')}
          {exam.subject || exam.cls ? ' · ' : ''}সময় <b>{exam.durationMins} মিনিট</b> · মোট নম্বর <b>{totalMarks(exam)}</b>
        </p>
        {exam.desc && <p className="al-sub">{exam.desc}</p>}
        {err && <div className="lg-err"><span>{err}</span></div>}
        <p className="al-sub" style={{ margin: '4px 0 10px' }}>
          আপনি পরীক্ষা দিচ্ছেন: <b>{who.name}</b>
          {profile?.email ? <> · <span className="hint">{profile.email}</span></> : null}
          {who.roll ? <> · রোল {who.roll}</> : null}
          {who.cls ? <> · শ্রেণি {who.cls}</> : null}
        </p>
        {profile?.role === 'student' && (
          <p className="al-sub" style={{ marginBottom: 8 }}>
            <b>সতর্কতা:</b> পরীক্ষা একবারই দেওয়া যাবে — শুরু করার পর বের হলে (refresh/back) আর ঢোকা যাবে না।
          </p>
        )}
        <button className="btn primary" type="submit" disabled={busy} style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
          {busy ? 'শুরু হচ্ছে…' : 'পরীক্ষা শুরু করুন / Start Exam'}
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
          <div className="hint">{who.name} · উত্তর দেওয়া {answered}/{order.length}{exam.lockAnswer ? ' · 🔒 উত্তর একবার দিলে বদলানো যাবে না' : ''}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="hint">বাকি সময়</div>
          <b style={{ fontSize: 20, fontVariantNumeric: 'tabular-nums', color: urgent ? '#dc2626' : 'inherit' }}>{fmtClock(left)}</b>
        </div>
      </div>
      <div style={{ padding: 16, maxWidth: 820, margin: '0 auto' }}>
        {order.map((q, i) => {
          const answered = answers[q.id] !== undefined && answers[q.id] !== null
          const locked = !!exam.lockAnswer && answered
          return (
          <div key={q.id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{i + 1}. {q.text || '—'} <span className="hint">({q.marks} নম্বর)</span></div>
            <div style={{ display: 'grid', gap: 6 }}>
              {(q.options || []).map((o, oi) => {
                const on = answers[q.id] === oi
                return (
                  <label key={oi} style={{
                    display: 'flex', gap: 9, alignItems: 'center', padding: '8px 10px', borderRadius: 8,
                    cursor: locked ? 'default' : 'pointer',
                    border: `1px solid ${on ? '#2a5298' : 'var(--line)'}`, background: on ? 'rgba(42,82,152,0.08)' : 'transparent',
                    opacity: locked && !on ? 0.55 : 1,
                  }}>
                    <input type="radio" name={q.id} checked={on} disabled={locked} onChange={() => pick(q.id, oi)} />
                    <span>{o || `অপশন ${oi + 1}`}</span>
                  </label>
                )
              })}
            </div>
            {locked && <div className="hint" style={{ marginTop: 6 }}>🔒 উত্তর লক হয়েছে — আর পরিবর্তন করা যাবে না।</div>}
          </div>
          )
        })}
        <button className="btn primary" type="button" disabled={busy} onClick={() => submit(false)}
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
          {busy ? 'জমা হচ্ছে…' : 'পরীক্ষা শেষ করে জমা দিন / Submit'}
        </button>
        <div className="al-foot">© {new Date().getFullYear()} SSPoint ERP</div>
      </div>
    </div>
  )
}
