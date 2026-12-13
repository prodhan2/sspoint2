import React, { useEffect, useMemo, useState } from 'react'
import { PageHead, Card, Badge, Modal } from '../components/ui'
import Icon from '../components/icons'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { getOnlineExams, saveOnlineExams } from '../lib/firebase'
import { makeExam, newQuestion, totalMarks, parseQuestionsJson } from '../lib/exams'
import { slugify, uniqueKey } from '../lib/forms'
import { usePrint } from '../lib/print'
import { PrintDoc, PrintTable } from '../components/PrintDoc'

/* printed merit list for one online exam — best attempt per (name+roll), ranked */
function OnlineMeritDoc({ db, exam, subs }) {
  return (
    <PrintDoc db={db} title={`${exam?.title || 'পরীক্ষা'} — মেধা তালিকা / Merit List`}
      meta={[exam?.subject, exam?.cls].filter(Boolean).join(' · ')}>
      <PrintTable
        align={['left', 'left', 'left', 'left', 'right', 'right', 'right', 'left']}
        head={['মেধাস্থান / Rank', 'নাম / Name', 'রোল / Roll', 'শ্রেণি / Class', 'Score', 'Total', '%', 'ফলাফল']}
        rows={subs.map((s, i) => [
          i + 1, s.name, s.roll || '—', s.cls || '—', s.score, s.total, `${s.pct}%`, s.pass ? 'উত্তীর্ণ / Pass' : 'অনুত্তীর্ণ / Fail',
        ])}
      />
      <div className="pd-note">মোট পরীক্ষার্থী: {subs.length} জন · পাস নম্বর: {exam?.passMarks ?? 33}%</div>
      <div className="pd-sign"><span>পরীক্ষা নিয়ন্ত্রক</span><span>প্রধান শিক্ষক</span></div>
    </PrintDoc>
  )
}

const TABS = [
  { id: 'build', label: 'প্রশ্ন প্রস্তুত / Builder' },
  { id: 'result', label: 'ফলাফল ও মেধা / Results' },
]

/* sample JSON shown inside the import dialog — "correct" may be an index,
   a letter (A/B/C), or the option's own text; "explain" is optional */
const JSON_SAMPLE = `[
  { "text": "বাংলাদেশের রাজধানী কোথায়?", "options": ["ঢাকা", "খুলনা", "রাজশাহী", "চট্টগ্রাম"], "correct": 0, "marks": 1, "explain": "বাংলাদেশের রাজধানী ঢাকা।" },
  { "text": "২ + ২ = ?", "options": ["৩", "৪", "৫"], "answer": "B", "marks": 2, "explain": "২ যোগ ২ সমান ৪।" }
]`

export default function OnlineExam() {
  const { toast } = useApp()
  const { db } = useData()
  const print = usePrint()
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selIdx, setSelIdx] = useState(0)
  const [tab, setTab] = useState('build')
  const [preview, setPreview] = useState(null)
  const [jsonOpen, setJsonOpen] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [jsonErr, setJsonErr] = useState('')

  useEffect(() => {
    let live = true
    ;(async () => {
      const list = await getOnlineExams()
      if (live) { setExams(list); setLoading(false) }
    })()
    return () => { live = false }
  }, [])

  const exam = exams[selIdx] || null
  const origin = globalThis.window?.location?.origin || 'https://sspoint1.web.app'
  const linkFor = (e) => `${origin}/x/${e.id}`

  const update = (patch) => setExams((list) => list.map((e, i) => (i === selIdx ? { ...e, ...patch } : e)))
  const questions = exam?.questions || []
  const setQuestions = (next) => update({ questions: next })
  const updateQ = (i, patch) => setQuestions(questions.map((q, n) => (n === i ? { ...q, ...patch } : q)))
  const moveQ = (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= questions.length) return
    const next = [...questions]
    ;[next[i], next[j]] = [next[j], next[i]]
    setQuestions(next)
  }
  const removeQ = (i) => setQuestions(questions.filter((_, n) => n !== i))
  const addQ = () => setQuestions([...questions, newQuestion()])
  const addOption = (i) => updateQ(i, { options: [...(questions[i].options || []), ''] })
  const setOption = (i, oi, v) => updateQ(i, { options: questions[i].options.map((o, k) => (k === oi ? v : o)) })
  const removeOption = (i, oi) => {
    const opts = questions[i].options.filter((_, k) => k !== oi)
    const correct = questions[i].correct >= opts.length ? 0 : questions[i].correct
    updateQ(i, { options: opts.length ? opts : [''], correct })
  }

  /* paste-and-load: replace the question list with the parsed JSON */
  const openJson = () => { setJsonText(''); setJsonErr(''); setJsonOpen(true) }
  const loadJson = () => {
    const res = parseQuestionsJson(jsonText)
    if (!res.ok) { setJsonErr(res.error); return }
    setQuestions(res.questions)
    setJsonOpen(false); setJsonText(''); setJsonErr('')
    toast(`${res.questions.length} টি প্রশ্ন লোড হয়েছে — Save চাপুন`)
  }

  const newExam = () => {
    const taken = exams.map((e) => e.id)
    const id = uniqueKey(taken, slugify('exam') || 'exam', []) || `exam-${Date.now().toString(36)}`
    const e = makeExam({ id, title: 'নতুন পরীক্ষা' })
    setExams((list) => [...list, e])
    setSelIdx(exams.length)
    setTab('build')
    toast('নতুন পরীক্ষা যোগ হয়েছে — তথ্য পূরণ করে Save করুন')
  }

  const removeExam = () => {
    if (!exam) return
    const next = exams.filter((_, i) => i !== selIdx)
    setExams(next)
    setSelIdx(0)
    toast('পরীক্ষা মুছে ফেলা হয়েছে', 'error')
  }

  const save = async () => {
    if (!exam) return
    if (!exam.id) { toast('পরীক্ষার ID দিন', 'error'); return }
    setSaving(true)
    try {
      await saveOnlineExams(exams)
      toast(`সেভ হয়েছে — ${exams.length} টি পরীক্ষা`)
    } catch (e) {
      toast('সেভ করা যায়নি — আবার চেষ্টা করুন', 'error')
      console.warn('[sspoint] saveOnlineExams failed', e)
    } finally { setSaving(false) }
  }

  const copyLink = async (e) => {
    const link = linkFor(e)
    try { await navigator.clipboard.writeText(link); toast('পাবলিক লিংক কপি হয়েছে') }
    catch { toast(link) }
  }

  /* submissions for the selected exam */
  const subs = useMemo(() => {
    if (!exam) return []
    return (db.examSubmissions || [])
      .filter((s) => s.examId === exam.id)
      .sort((a, b) => (b.score || 0) - (a.score || 0) || String(a.submittedAt).localeCompare(String(b.submittedAt)))
  }, [db.examSubmissions, exam])

  /* merit = best attempt per (name|roll|cls) */
  const merit = useMemo(() => {
    const best = new Map()
    for (const s of subs) {
      const key = `${String(s.name || '').trim().toLowerCase()}|${String(s.roll || '').trim()}|${String(s.cls || '').trim()}`
      const prev = best.get(key)
      if (!prev || (s.score || 0) > (prev.score || 0)) best.set(key, s)
    }
    return [...best.values()].sort((a, b) => (b.score || 0) - (a.score || 0))
  }, [subs])

  if (loading) return <PageHead title="অনলাইন পরীক্ষা / Online Exam" sub="লোড হচ্ছে…" />

  return (
    <>
      <PageHead
        title="অনলাইন পরীক্ষা / Online Exam"
        sub="MCQ পরীক্ষা তৈরি করুন — সময়, নম্বর ও সঠিক উত্তর সেট করুন; শিক্ষার্থীরা পাবলিক লিংকে পরীক্ষা দেবে"
        actions={
          <>
            <button className="btn" onClick={newExam}><Icon name="plus" size={15} /> নতুন পরীক্ষা</button>
            <button className="btn primary" onClick={save} disabled={saving}><Icon name="save" size={15} /> {saving ? 'সেভ হচ্ছে…' : 'Save'}</button>
          </>
        }
      />

      <div className="grid-2" style={{ gridTemplateColumns: '300px 1fr', alignItems: 'start' }}>
        <Card title="পরীক্ষার তালিকা" sub={`${exams.length} টি`}>
          <div style={{ display: 'grid', gap: 8 }}>
            {exams.map((e, i) => (
              <button key={e.id || i} className={`btn ${i === selIdx ? 'primary' : ''}`} style={{ justifyContent: 'space-between', width: '100%' }}
                onClick={() => { setSelIdx(i); setTab('build') }}>
                <span>{e.title || 'পরীক্ষা'}</span>
                <Badge tone={e.enabled && e.accepting ? 'green' : 'red'}>{e.enabled && e.accepting ? 'Live' : 'Off'}</Badge>
              </button>
            ))}
            {!exams.length && <div className="empty">কোনো পরীক্ষা নেই — “নতুন পরীক্ষা” চাপুন</div>}
          </div>
        </Card>

        <div className="stack">
          {!exam ? <Card><div className="empty">একটি পরীক্ষা নির্বাচন করুন</div></Card> : (
            <>
              <Card title="পাবলিক লিংক" sub="শিক্ষার্থীরা নিজের SSPoint Google account দিয়ে লগইন করে পরীক্ষা দেবে">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input className="inp" style={{ flex: 1, minWidth: 220 }} readOnly value={linkFor(exam)} onFocus={(e) => e.target.select()} />
                  <button className="btn" onClick={() => copyLink(exam)}><Icon name="send" size={14} /> কপি</button>
                  <a className="btn" href={linkFor(exam)} target="_blank" rel="noreferrer"><Icon name="eye" size={14} /> দেখুন</a>
                </div>
                <div className="hint" style={{ marginTop: 6 }}>exam id: <b>{exam.id}</b></div>
              </Card>

              <div className="chips">
                {TABS.map((t) => (
                  <button key={t.id} className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
                ))}
              </div>

              {tab === 'build' && (
                <>
                  <Card title="পরীক্ষার তথ্য">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 13 }}>
                      <div className="field"><label>শিরোনাম / Title</label>
                        <input className="inp" value={exam.title} onChange={(e) => update({ title: e.target.value })} /></div>
                      <div className="field"><label>ID (পাবলিক ঠিকানা)</label>
                        <input className="inp" value={exam.id} onChange={(e) => update({ id: slugify(e.target.value) })} /></div>
                      <div className="field"><label>বিষয় / Subject</label>
                        <input className="inp" value={exam.subject} onChange={(e) => update({ subject: e.target.value })} /></div>
                      <div className="field"><label>শ্রেণি / Class</label>
                        <input className="inp" value={exam.cls} onChange={(e) => update({ cls: e.target.value })} /></div>
                      <div className="field"><label>সময় (মিনিট)</label>
                        <input className="inp" type="number" min={1} value={exam.durationMins} onChange={(e) => update({ durationMins: e.target.value })} /></div>
                      <div className="field"><label>পাস নম্বর (%)</label>
                        <input className="inp" type="number" min={0} max={100} value={exam.passMarks} onChange={(e) => update({ passMarks: e.target.value })} /></div>
                      <div className="field"><label>শুরু (ঐচ্ছিক)</label>
                        <input className="inp" type="datetime-local" value={exam.startAt} onChange={(e) => update({ startAt: e.target.value })} /></div>
                      <div className="field"><label>শেষ (ঐচ্ছিক)</label>
                        <input className="inp" type="datetime-local" value={exam.endAt} onChange={(e) => update({ endAt: e.target.value })} /></div>
                    </div>
                    <div className="field" style={{ marginTop: 4 }}><label>বিবরণ / Description</label>
                      <textarea className="inp" rows={2} style={{ width: '100%', resize: 'vertical' }} value={exam.desc} onChange={(e) => update({ desc: e.target.value })} /></div>
                    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 8 }}>
                      {[['enabled', 'চালু / Enabled'], ['accepting', 'উত্তর গ্রহণ / Accepting'], ['shuffle', 'প্রশ্ন এলোমেলো / Shuffle'], ['showResultNow', 'সাথে সাথে ফল / Show result'], ['lockAnswer', 'উত্তর একবার দিলে বদলানো যাবে না / Lock answer']].map(([k, label]) => (
                        <label key={k} style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}>
                          <input type="checkbox" checked={!!exam[k]} onChange={(e) => update({ [k]: e.target.checked })} /> {label}
                        </label>
                      ))}
                    </div>
                    <div className="hint" style={{ marginTop: 8 }}>মোট নম্বর: <b>{totalMarks(exam)}</b> · প্রশ্ন: <b>{questions.length}</b></div>
                  </Card>

                  <Card title="প্রশ্ন ও উত্তর" sub="সঠিক অপশনের পাশে রেডিও নির্বাচন করুন, অথবা JSON পেস্ট করে অটো লোড করুন"
                    action={
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn" onClick={openJson}><Icon name="doc" size={14} /> JSON লোড</button>
                        <button className="btn" onClick={addQ}><Icon name="plus" size={14} /> প্রশ্ন যোগ</button>
                      </div>
                    }>
                    <div style={{ display: 'grid', gap: 14 }}>
                      {questions.map((q, i) => (
                        <div key={q.id} className="pd-block" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12 }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                            <b>প্রশ্ন {i + 1}</b>
                            <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                              <button className="btn sm" disabled={i === 0} title="উপরে" onClick={() => moveQ(i, -1)}><Icon name="arrowUp" size={12} /></button>
                              <button className="btn sm" disabled={i === questions.length - 1} title="নিচে" onClick={() => moveQ(i, 1)}><Icon name="arrowDown" size={12} /></button>
                              <button className="btn sm ghost-danger" title="মুছুন" onClick={() => removeQ(i)}><Icon name="trash" size={12} /></button>
                            </span>
                          </div>
                          <div className="field"><label>প্রশ্নের লেখা</label>
                            <input className="inp" style={{ width: '100%' }} value={q.text} onChange={(e) => updateQ(i, { text: e.target.value })} placeholder="যেমন: বাংলাদেশের রাজধানী কোথায়?" /></div>
                          <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                            {(q.options || []).map((o, oi) => (
                              <div key={oi} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <input type="radio" name={`q-${q.id}`} checked={q.correct === oi} onChange={() => updateQ(i, { correct: oi })} title="সঠিক উত্তর" />
                                <input className="inp" style={{ flex: 1 }} value={o} onChange={(e) => setOption(i, oi, e.target.value)} placeholder={`অপশন ${oi + 1}`} />
                                {(q.options || []).length > 2 && (
                                  <button className="btn sm ghost-danger" title="অপশন মুছুন" onClick={() => removeOption(i, oi)}><Icon name="x" size={12} /></button>
                                )}
                              </div>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'end', marginTop: 8, flexWrap: 'wrap' }}>
                            <button className="btn sm" onClick={() => addOption(i)}><Icon name="plus" size={12} /> অপশন</button>
                            <div className="field" style={{ margin: 0 }}><label>নম্বর / Marks</label>
                              <input className="inp" type="number" min={0} style={{ width: 90 }} value={q.marks} onChange={(e) => updateQ(i, { marks: e.target.value })} /></div>
                          </div>
                          <div className="field" style={{ marginTop: 8 }}><label>ব্যাখ্যা / Explanation (ঐচ্ছিক)</label>
                            <textarea className="inp" rows={2} style={{ width: '100%', resize: 'vertical' }}
                              value={q.explain || ''} onChange={(e) => updateQ(i, { explain: e.target.value })}
                              placeholder="সঠিক উত্তরের ব্যাখ্যা — পরীক্ষা শেষে শিক্ষার্থীর solution-এ দেখাবে" /></div>
                        </div>
                      ))}
                      {!questions.length && <div className="empty">কোনো প্রশ্ন নেই — “প্রশ্ন যোগ” চাপুন</div>}
                    </div>
                  </Card>

                  <div style={{ display: 'flex', gap: 9 }}>
                    <button className="btn primary" onClick={save} disabled={saving}><Icon name="save" size={15} /> {saving ? 'সেভ হচ্ছে…' : 'Save Exam'}</button>
                    <button className="btn ghost-danger" onClick={removeExam}><Icon name="trash" size={15} /> পরীক্ষা মুছুন</button>
                  </div>
                </>
              )}

              {tab === 'result' && (
                <Card title="জমা হওয়া উত্তর ও মেধা তালিকা" sub={`${subs.length} টি attempt · ${merit.length} জন পরীক্ষার্থী`}
                  action={<button className="btn primary" disabled={!merit.length} onClick={() => print(<OnlineMeritDoc db={db} exam={exam} subs={merit} />, 'Merit List')}><Icon name="print" size={14} /> Merit List PDF</button>}>
                  <div className="table-wrap">
                    <table className="tbl">
                      <thead><tr><th>#</th><th>নাম</th><th>রোল</th><th>শ্রেণি</th><th>Score</th><th>%</th><th>ফল</th><th>সময়</th><th></th></tr></thead>
                      <tbody>
                        {subs.map((s, i) => (
                          <tr key={s.id || i}>
                            <td>{i + 1}</td>
                            <td><b>{s.name}</b></td>
                            <td>{s.roll || '—'}</td>
                            <td>{s.cls || '—'}</td>
                            <td>{s.score} / {s.total}</td>
                            <td>{s.pct}%</td>
                            <td><Badge tone={s.pass ? 'green' : 'red'}>{s.pass ? 'Pass' : 'Fail'}</Badge></td>
                            <td className="hide-sm">{String(s.submittedAt || '').replace('T', ' ').slice(0, 16)}</td>
                            <td><button className="btn sm" title="বিস্তারিত" onClick={() => setPreview(s)}><Icon name="eye" size={13} /></button></td>
                          </tr>
                        ))}
                        {!subs.length && <tr><td colSpan={9} className="empty">এখনো কোনো উত্তর জমা হয়নি</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  {!!merit.length && (
                    <div style={{ marginTop: 14 }}>
                      <h4 style={{ fontSize: 13, marginBottom: 8 }}>মেধা তালিকা (সর্বোচ্চ নম্বর)</h4>
                      <div className="table-wrap">
                        <table className="tbl">
                          <thead><tr><th>মেধাস্থান</th><th>নাম</th><th>রোল</th><th>শ্রেণি</th><th>Score</th><th>%</th></tr></thead>
                          <tbody>
                            {merit.map((s, i) => (
                              <tr key={s.id || i}><td><b>{i + 1}</b></td><td>{s.name}</td><td>{s.roll || '—'}</td><td>{s.cls || '—'}</td><td>{s.score} / {s.total}</td><td>{s.pct}%</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {preview && (
        <Modal title={`${preview.name} — উত্তরপত্র`} onClose={() => setPreview(null)}
          footer={<button className="btn" onClick={() => setPreview(null)}>Close</button>}>
          <dl className="kv">
            <dt>নাম</dt><dd>{preview.name}</dd>
            <dt>রোল</dt><dd>{preview.roll || '—'}</dd>
            <dt>শ্রেণি</dt><dd>{preview.cls || '—'}</dd>
            <dt>Score</dt><dd>{preview.score} / {preview.total} ({preview.pct}%)</dd>
            <dt>সঠিক উত্তর</dt><dd>{preview.correct} টি</dd>
            <dt>ফল</dt><dd>{preview.pass ? 'উত্তীর্ণ' : 'অনুত্তীর্ণ'}</dd>
          </dl>
          <div className="divider" />
          <h4 style={{ fontSize: 13, marginBottom: 8 }}>প্রশ্নভিত্তিক উত্তর</h4>
          <table className="tbl">
            <thead><tr><th>প্রশ্ন</th><th>দেওয়া উত্তর</th><th>সঠিক</th></tr></thead>
            <tbody>
              {(exam.questions || []).map((q, i) => {
                const picked = preview.answers?.[q.id]
                const ok = Number(picked) === Number(q.correct)
                return (
                  <tr key={q.id}>
                    <td className="wrap">{i + 1}. {q.text || '—'}</td>
                    <td className="wrap">{picked === undefined ? '—' : (q.options[picked] || '—')}</td>
                    <td>{ok ? <Badge tone="green">✔</Badge> : <Badge tone="red">✘</Badge>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Modal>
      )}
      {jsonOpen && (
        <Modal title="JSON থেকে প্রশ্ন লোড" onClose={() => setJsonOpen(false)}
          footer={
            <>
              <button className="btn" onClick={() => setJsonText(JSON_SAMPLE)}><Icon name="doc" size={14} /> নমুনা বসান</button>
              <button className="btn primary" onClick={loadJson}><Icon name="check" size={14} /> লোড করুন</button>
            </>
          }>
          <div className="hint" style={{ marginBottom: 8 }}>
            নিচের বক্সে JSON পেস্ট করুন — প্রতিটি প্রশ্নে <b>text</b> ও অন্তত ২টি <b>options</b> থাকবে।
            সঠিক উত্তর <b>correct</b> (index) / <b>answer</b> (অক্ষর যেমন "B", বা অপশনের লেখা) দিয়ে দিন, এবং চাইলে <b>explain</b> (ব্যাখ্যা) যোগ করুন। বর্তমান প্রশ্নগুলো নতুন লিস্ট দিয়ে বদলে যাবে।
          </div>
          <textarea className="inp" rows={12} spellCheck={false}
            style={{ width: '100%', resize: 'vertical', fontFamily: 'monospace', fontSize: 12.5 }}
            value={jsonText} onChange={(e) => { setJsonText(e.target.value); if (jsonErr) setJsonErr('') }}
            placeholder={JSON_SAMPLE} />
          {jsonErr && <div className="hint" style={{ color: 'var(--red)', marginTop: 8 }}>{jsonErr}</div>}
        </Modal>
      )}
    </>
  )
}
