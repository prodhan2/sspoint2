import React, { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Logo } from '../components/icons'
import FieldInput from '../components/FieldInput'
import { getForms, submitApplication, submitRegistration } from '../lib/firebase'
import { findForm, lockedFields, visibleFields } from '../lib/forms'

/* public page — reaches Firestore before sign-in, so the brand falls back here */
const APP_NAME = 'SSPoint ERP'

const I = ({ d, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

const FEATS = {
  admission: [
    { t: 'অনলাইনে ভর্তি আবেদন', d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 15h6 M9 11h2' },
    { t: 'কোনো লগইন লাগবে না', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1' },
    { t: 'সরাসরি স্কুলে পৌঁছাবে', d: 'M22 2 11 13 M22 2l-7 20-4-9-9-4z' },
  ],
  registration: [
    { t: 'নিজেই রেজিস্ট্রেশন করুন', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1' },
    { t: 'অ্যাডমিন অনুমোদনের পর লগইন', d: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4' },
    { t: 'Google অ্যাকাউন্ট দিয়েই প্রবেশ', d: 'M21 12a9 9 0 1 1-9-9 M21 12h-9v-3h6.5' },
  ],
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* `/f/:formId` — the unique public address of any admin-built form.
   `/admissions/new` reuses this with kind="admission" so old links keep working. */
export default function PublicForm({ kind }) {
  const { formId } = useParams()
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      const list = await getForms()
      if (live) { setForm(findForm(list, { formId, kind })); setLoading(false) }
    })()
    return () => { live = false }
  }, [formId, kind])

  const locked = useMemo(() => (form ? lockedFields(form) : []), [form])
  const dynamic = useMemo(() => (form ? visibleFields(form) : []), [form])
  const setField = (k, v) => setData((d) => ({ ...d, [k]: v }))

  const reset = () => { setData({}); setDone(null); setErr('') }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    for (const f of locked) {
      const v = data[f.key]
      if (!String(v ?? '').trim()) { setErr(`"${f.label}" পূরণ করুন।`); return }
      if (f.type === 'email' && !EMAIL_RE.test(String(v).trim())) { setErr('সঠিক Google ইমেইল (Gmail) দিন।'); return }
      if (f.type === 'tel' && String(v).trim().length < 6) { setErr('সঠিক মোবাইল নম্বর দিন।'); return }
    }
    for (const f of dynamic) {
      const v = data[f.key]
      if (f.required && (f.type === 'checkbox' ? v !== true : !String(v ?? '').trim())) {
        setErr(`"${f.label}" পূরণ করুন।`); return
      }
    }
    setBusy(true)
    try {
      if (form.kind === 'registration') {
        const { name, email, ...rest } = data
        await submitRegistration({
          role: form.role,
          name: String(name ?? '').trim(),
          email: String(email ?? '').trim(),
          data: rest,
        })
        setDone({ registration: true })
      } else {
        const { name, mobile, ...rest } = data
        const id = await submitApplication({
          ...rest,
          name: String(name ?? '').trim(),
          mobile: String(mobile ?? '').trim(),
        })
        setDone({ id })
      }
    } catch (ex) {
      setErr('জমা দেওয়া যায়নি — আবার চেষ্টা করুন।')
      console.warn('[sspoint] form submit failed', ex)
    } finally {
      setBusy(false)
    }
  }

  const shell = (children) => (
    <div className="al">
      <aside className="al-hero">
        <div className="al-badge">
          <Logo size={32} />
          <b>{APP_NAME}</b>
        </div>
        <h1 className="al-word">{form ? form.title : 'ফরম'} <span className="al-cap">🎓</span></h1>
        <p className="al-tag">{form?.desc || `অনলাইন ফরম — শিক্ষাবর্ষ ${new Date().getFullYear()}`}</p>
        <ul className="al-feats">
          {(FEATS[form?.kind] || FEATS.admission).map((f) => (
            <li key={f.t}><span className="al-fi"><I d={f.d} size={16} /></span>{f.t}</li>
          ))}
        </ul>
      </aside>
      <main className="al-login"><div className="al-form">{children}</div></main>
    </div>
  )

  if (loading) return shell(<p className="al-sub" style={{ margin: '8px 0' }}>ফরম লোড হচ্ছে…</p>)

  if (!form) {
    return shell(
      <>
        <h2 className="al-h">ফরমটি পাওয়া যায়নি <span>/ Not found</span></h2>
        <p className="al-sub">এই লিংকটি আর সক্রিয় নেই। সঠিক লিংকের জন্য স্কুল অফিসে যোগাযোগ করুন।</p>
        <Link className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} to="/login">লগইন পেজে যান</Link>
      </>
    )
  }

  if (!form.enabled) {
    return shell(
      <>
        <h2 className="al-h">ফরমটি সক্রিয় নয় <span>/ Inactive</span></h2>
        <p className="al-sub">এই ফরমটি অ্যাডমিন বন্ধ রেখেছেন। অনুগ্রহ করে স্কুল অফিসে যোগাযোগ করুন।</p>
      </>
    )
  }

  if (!form.accepting) {
    return shell(
      <>
        <h2 className="al-h">{form.title} <span>/ Closed</span></h2>
        <p className="al-sub">এই ফরমটি এখন বন্ধ — নতুন জমা নেওয়া হচ্ছে না। পরবর্তী সময়ে আবার চেষ্টা করুন।</p>
      </>
    )
  }

  if (done) {
    if (done.registration) {
      return shell(
        <>
          <h2 className="al-h">{form.successTitle} <span>/ Pending approval</span></h2>
          <p className="al-sub">
            {form.successText} অনুমোদিত হলে এই Google অ্যাকাউন্ট (<b>{String(data.email || '').trim()}</b>) দিয়ে সাইন ইন করে ভিতরে ঢুকতে পারবেন।
          </p>
          <Link className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} to="/login">লগইন পেজে যান</Link>
        </>
      )
    }
    return shell(
      <>
        <h2 className="al-h">{form.successTitle} <span>/ Submitted</span></h2>
        <p className="al-sub">{form.successText}</p>
        <div className="field">
          <label>আবেদন নম্বর / Application ID</label>
          <input className="inp" style={{ width: '100%' }} value={done.id} readOnly />
        </div>
        <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={reset}>
          আরেকটি আবেদন করুন
        </button>
      </>
    )
  }

  return shell(
    <form onSubmit={submit}>
      <h2 className="al-h">{form.title} <span>/ {form.kind === 'registration' ? 'Register' : 'Admission'}</span></h2>
      <p className="al-sub">নিচের তথ্য পূরণ করে জমা দিন।</p>

      {err && (
        <div className="lg-err">
          <I d="M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={15} />
          <span>{err}</span>
        </div>
      )}

      {[...locked, ...dynamic].map((f) => (
        <FieldInput key={f.key} field={f} value={data[f.key]} onChange={(v) => setField(f.key, v)} />
      ))}

      <button className="btn primary" type="submit" disabled={busy}
        style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
        {busy ? 'পাঠানো হচ্ছে…' : 'জমা দিন'}
      </button>
      <div className="al-foot">© {new Date().getFullYear()} {APP_NAME}</div>
    </form>
  )
}
