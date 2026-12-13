/* ─────────────────────────────────────────────────────────────
   Online MCQ exam schema — shared by the admin builder
   (`pages/OnlineExam.jsx`) and the public test page
   (`pages/PublicExam.jsx`).

   The live list lives at `schools/{SCHOOL_ID}/public/exams`
   ({ list: [Exam, ...] }) — world-readable, admin-writable.
   Each Exam's `id` is its public address: /x/<id>.

   Exam     = { id, title, subject, cls, desc, durationMins, passMarks,
                startAt, endAt, shuffle, showResultNow, lockAnswer, enabled,
                accepting, createdAt, questions: [Question] }
   Question = { id, text, options: [string], correct: <index>, marks, explain }
   ───────────────────────────────────────────────────────────── */

export const newQuestion = (patch = {}) => ({
  id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  text: '',
  options: ['', ''],
  correct: 0,
  marks: 1,
  explain: '',
  ...patch,
})

export const makeExam = (patch = {}) => ({
  id: '',
  title: 'নতুন পরীক্ষা',
  subject: '',
  cls: '',
  desc: '',
  durationMins: 30,
  passMarks: 33,
  startAt: '',
  endAt: '',
  shuffle: false,
  showResultNow: true,
  lockAnswer: true,
  enabled: true,
  accepting: true,
  createdAt: new Date().toISOString(),
  questions: [newQuestion()],
  ...patch,
})

const toInt = (v, d = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n) : d
}
const toStr = (v) => String(v == null ? '' : v)

const normalizeQuestion = (q) => {
  const options = Array.isArray(q?.options) ? q.options.map(toStr) : []
  const correct = toInt(q?.correct, 0)
  return {
    id: toStr(q?.id) || newQuestion().id,
    text: toStr(q?.text),
    options: options.length ? options : ['', ''],
    correct: correct >= 0 && correct < options.length ? correct : 0,
    marks: Math.max(0, toInt(q?.marks, 1)),
    explain: toStr(q?.explain),
  }
}

export const normalizeExam = (e) => ({
  id: toStr(e?.id).trim(),
  title: toStr(e?.title).trim() || 'পরীক্ষা',
  subject: toStr(e?.subject),
  cls: toStr(e?.cls),
  desc: toStr(e?.desc),
  durationMins: Math.max(1, toInt(e?.durationMins, 30)),
  passMarks: Math.min(100, Math.max(0, toInt(e?.passMarks, 33))),
  startAt: toStr(e?.startAt),
  endAt: toStr(e?.endAt),
  shuffle: e?.shuffle === true,
  showResultNow: e?.showResultNow !== false,
  lockAnswer: e?.lockAnswer !== false,
  enabled: e?.enabled !== false,
  accepting: e?.accepting !== false,
  createdAt: toStr(e?.createdAt) || new Date().toISOString(),
  questions: Array.isArray(e?.questions) ? e.questions.map(normalizeQuestion) : [],
})

/* Always returns a real list — the live doc, else a single blank factory exam. */
export const normalizeExams = (saved) => {
  if (Array.isArray(saved?.list) && saved.list.length) return saved.list.map(normalizeExam)
  return [makeExam({ id: 'demo-exam', title: 'নমুনা পরীক্ষা' })]
}

export const findExam = (list, id) => (id ? (list || []).find((e) => e.id === id) || null : null)

export const totalMarks = (exam) => (exam?.questions || []).reduce((sum, q) => sum + (Number(q.marks) || 0), 0)

/* exam-window check — empty startAt/endAt means always open */
export const examWindow = (exam, now = Date.now()) => {
  const s = exam?.startAt ? Date.parse(exam.startAt) : null
  const e = exam?.endAt ? Date.parse(exam.endAt) : null
  if (s && now < s) return { open: false, reason: 'not-started' }
  if (e && now > e) return { open: false, reason: 'closed' }
  return { open: true, reason: 'open' }
}

/* auto-grader — `answers` is { [questionId]: chosenOptionIndex } */
export const scoreAttempt = (exam, answers = {}) => {
  const questions = exam?.questions || []
  let score = 0
  let correct = 0
  let answered = 0
  for (const q of questions) {
    const picked = answers[q.id]
    if (picked === undefined || picked === null || picked === '') continue
    answered++
    if (Number(picked) === Number(q.correct)) {
      correct++
      score += Number(q.marks) || 0
    }
  }
  const total = totalMarks(exam)
  const pct = total ? Math.round((score / total) * 100) : 0
  const pass = pct >= (Number(exam?.passMarks) || 0)
  return { score, total, correct, answered, wrong: answered - correct, pct, pass }
}

/* Fisher–Yates — used when `shuffle` is on (scoring still keys on question id) */
export const shuffled = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* "MM:SS" for the running timer */
export const fmtClock = (secs) => {
  const s = Math.max(0, Math.floor(secs))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/* ─────────────────────────────────────────────────────────────
   JSON import — the admin pastes a JSON blob and the questions
   load straight into the builder. Accepts several shapes:

     [ { "text": "…", "options": ["a","b"], "correct": 0, "marks": 1 } ]
     { "questions": [ … ] }
     { "list": [ … ] }

   Field aliases (per question):
     text    ← text | question | q | title | prompt
     options ← options | choices | opts | option   (array, or { A:…, B:… })
     correct ← correct | answer | ans | correctAnswer | correctIndex | key
               (index number, "B" letter, or the option's own text)
     marks   ← marks | mark | point | points | score | weight
     explain ← explain | explanation | reason | note | solution
   ───────────────────────────────────────────────────────────── */
const pick = (obj, keys) => {
  for (const k of keys) if (obj && obj[k] != null && obj[k] !== '') return obj[k]
  return undefined
}
const letterToIndex = (s) => {
  const m = String(s).trim().toUpperCase().match(/^([A-Z])$/)
  return m ? m[1].charCodeAt(0) - 65 : null
}

const parseJsonQuestion = (raw) => {
  if (!raw || typeof raw !== 'object') return null
  const text = toStr(pick(raw, ['text', 'question', 'q', 'title', 'prompt'])).trim()
  let options = pick(raw, ['options', 'choices', 'opts', 'option'])
  if (options && !Array.isArray(options) && typeof options === 'object') {
    options = Object.keys(options).sort().map((k) => options[k])
  }
  options = Array.isArray(options) ? options.map(toStr) : []
  if (!text || options.length < 2) return null

  const rawCorrect = pick(raw, ['correct', 'answer', 'ans', 'correctAnswer', 'correctIndex', 'key'])
  let correct = 0
  if (typeof rawCorrect === 'number') {
    correct = Math.round(rawCorrect)
  } else if (typeof rawCorrect === 'string') {
    const li = letterToIndex(rawCorrect)
    if (li != null) correct = li
    else if (/^\d+$/.test(rawCorrect.trim())) correct = Number(rawCorrect.trim())
    else {
      const idx = options.findIndex((o) => o.trim() === rawCorrect.trim())
      if (idx >= 0) correct = idx
    }
  }
  if (correct < 0 || correct >= options.length) correct = 0
  const marks = Math.max(0, toInt(pick(raw, ['marks', 'mark', 'point', 'points', 'score', 'weight']), 1))
  const explain = toStr(pick(raw, ['explain', 'explanation', 'reason', 'note', 'solution'])).trim()
  return { id: newQuestion().id, text, options, correct, marks, explain }
}

/* Parse a pasted JSON blob → { ok, questions, error }. */
export const parseQuestionsJson = (text) => {
  const src = toStr(text).trim()
  if (!src) return { ok: false, error: 'JSON খালি — কিছু পেস্ট করুন', questions: [] }
  let data
  try { data = JSON.parse(src) }
  catch { return { ok: false, error: 'JSON ভুল ফরম্যাটে আছে — কমা/ব্র্যাকেট চেক করুন', questions: [] } }
  let arr = data
  if (!Array.isArray(arr)) {
    if (arr && Array.isArray(arr.questions)) arr = arr.questions
    else if (arr && Array.isArray(arr.list)) arr = arr.list
    else arr = [arr]
  }
  const questions = arr.map(parseJsonQuestion).filter(Boolean)
  if (!questions.length) return { ok: false, error: 'একটি প্রশ্নও পাওয়া যায়নি — প্রতিটি আইটেমে "text" ও অন্তত ২টি "options" থাকতে হবে', questions: [] }
  return { ok: true, questions }
}

/* ─────────────────────────────────────────────────────────────
   Ranking — best attempt per (name|roll), highest score first,
   with competition ranking (ties share a rank). Used by both the
   admin results tab and the public post-exam "ranking" view.
   ───────────────────────────────────────────────────────────── */
const attemptKey = (a) => `${String(a?.name || '').trim().toLowerCase()}|${String(a?.roll || '').trim()}`

export const rankAttempts = (attempts = []) => {
  const best = new Map()
  for (const a of attempts) {
    const key = attemptKey(a)
    const prev = best.get(key)
    if (!prev || (Number(a.score) || 0) > (Number(prev.score) || 0)) best.set(key, a)
  }
  const list = [...best.values()].sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0) || (Number(b.pct) || 0) - (Number(a.pct) || 0))
  let rank = 0
  let prevScore = null
  return list.map((a, i) => {
    const score = Number(a.score) || 0
    if (prevScore === null || score !== prevScore) { rank = i + 1; prevScore = score }
    return { ...a, rank }
  })
}

/* the rank of one student within an already-ranked list (matched by name+roll) */
export const rankOf = (ranked = [], who = {}) => {
  const hit = ranked.find((r) => attemptKey(r) === attemptKey(who))
  return hit ? hit.rank : null
}
