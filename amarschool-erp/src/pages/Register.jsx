import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/icons'
import FieldInput from '../components/FieldInput'
import { getForms, submitRegistration } from '../lib/firebase'
import { lockedFields, visibleFields } from '../lib/forms'

/* public page — reaches Firestore before sign-in, so the brand falls back here */
const APP_NAME = 'SSPoint ERP'

const I = ({ d, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

const FEATS = [
  { t: 'নিজেই রেজিস্ট্রেশন করুন', d: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1' },
  { t: 'অ্যাডমিন অনুমোদনের পর লগইন', d: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4' },
  { t: 'Google অ্যাকাউন্ট দিয়েই প্রবেশ', d: 'M21 12a9 9 0 1 1-9-9 M21 12h-9v-3h6.5' },
]

/* tab label + icon per registration role */
const ROLE_META = {
  student: { bn: 'ছাত্র', en: 'Student', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1' },
  teacher: { bn: 'শিক্ষক', en: 'Teacher', icon: 'M3 7h18v13H3z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M3 13h18' },
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* hub for the admin-built student/teacher registration forms (`/register`) */
export default function Register() {
  const [forms, setForms] = useState([])
  const [tab, setTab] = useState('')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    let live = true
    ;(async () => {
      const all = await getForms()
      const regs = all.filter((f) => f.kind === 'registration' && f.enabled !== false)
      if (!live) return
      setForms(regs)
      setTab(regs.length ? regs[0].id : '')
      setLoading(false)
    })()
    return () => { live = false }
  }, [])

  const form = forms.find((f) => f.id === tab) || null
  const locked = useMemo(() => (form ? lockedFields(form) : []), [form])
  const dynamic = useMemo(() => (form ? visibleFields(form) : []), [form])

  const pickForm = (id) => { setTab(id); setData({}); setErr('') }
  const setField = (k, v) => setData((d) => ({ ...d, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const { name, email, ...rest } = data
    if (!String(name ?? '').trim()) { setErr('আপনার নাম লিখুন।'); return }
    if (!EMAIL_RE.test(String(email ?? '').trim())) { setErr('সঠিক Google ইমেইল (Gmail) দিন।'); return }
    for (const f of dynamic) {
      const v = data[f.key]
      if (f.required && (f.type === 'checkbox' ? v !== true : !String(v ?? '').trim())) {
        setErr(`"${f.label}" পূরণ করুন।`); return
      }
    }
    setBusy(true)
    try {
      await submitRegistration({ role: form.role, name: String(name).trim(), email: String(email).trim(), data: rest })
      setDone(true)
    } catch (ex) {
      setErr('রেজিস্ট্রেশন জমা দেওয়া যায়নি — আবার চেষ্টা করুন।')
      console.warn('[sspoint] submitRegistration failed', ex)
    } finally {
      setBusy(false)
    }
  }

  const meta = ROLE_META[form?.role] || ROLE_META.student

  return (
    <div className="al">
      <aside className="al-hero">
        <div className="al-badge">
          <Logo size={32} />
          <b>{APP_NAME}</b>
        </div>
        <h1 className="al-word">রেজিস্ট্রেশন <span className="al-cap">🎓</span></h1>
        <p className="al-tag">ছাত্র / শিক্ষক হিসেবে নিবন্ধন করুন — অ্যাডমিন অনুমোদনের পর লগইন করতে পারবেন।</p>
        <ul className="al-feats">
          {FEATS.map((f) => (
            <li key={f.t}><span className="al-fi"><I d={f.d} size={16} /></span>{f.t}</li>
          ))}
        </ul>
      </aside>

      <main className="al-login">
        <div className="al-form">
          {done ? (
            <>
              <h2 className="al-h">আবেদন জমা হয়েছে <span>/ Pending approval</span></h2>
              <p className="al-sub">
                {form?.successText || 'আপনার রেজিস্ট্রেশন সফলভাবে জমা হয়েছে — এখন অ্যাডমিন অনুমোদনের অপেক্ষায়।'}
                {' '}অনুমোদিত হলে এই Google অ্যাকাউন্ট (<b>{String(data.email || '').trim()}</b>) দিয়ে সাইন ইন করে ভিতরে ঢুকতে পারবেন।
              </p>
              <Link className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} to="/login">
                লগইন পেজে যান
              </Link>
            </>
          ) : (
            <form onSubmit={submit}>
              <h2 className="al-h">{form?.title || 'রেজিস্ট্রেশন'} <span>/ Register</span></h2>
              <p className="al-sub">{form?.desc || 'আপনি কোন পোর্টালে যোগ দিতে চান সেটি বেছে নিন।'}</p>

              {forms.length > 1 && (
                <div className="al-roles" role="tablist" aria-label="Portal" style={{ gridTemplateColumns: `repeat(${forms.length}, 1fr)` }}>
                  {forms.map((f) => {
                    const m = ROLE_META[f.role] || ROLE_META.student
                    return (
                      <button key={f.id} type="button" className="al-role" role="tab" aria-selected={tab === f.id}
                        data-on={tab === f.id ? 'true' : 'false'} onClick={() => pickForm(f.id)}>
                        <span className="al-role-ic"><I d={m.icon} size={20} /></span>
                        <b>{m.bn}</b>
                        <i>{m.en}</i>
                      </button>
                    )
                  })}
                </div>
              )}

              {err && (
                <div className="lg-err">
                  <I d="M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={15} />
                  <span>{err}</span>
                </div>
              )}

              {loading ? (
                <p className="al-sub" style={{ margin: '8px 0' }}>ফরম লোড হচ্ছে…</p>
              ) : !form ? (
                <p className="al-sub" style={{ margin: '8px 0' }}>
                  রেজিস্ট্রেশন ফরম এখনো কনফিগার করা হয়নি — স্কুল অ্যাডমিনের সাথে যোগাযোগ করুন।
                </p>
              ) : (
                <>
                  {[...locked, ...dynamic].map((f) => (
                    <FieldInput key={f.key} field={f} value={data[f.key] ?? f.defaultValue ?? ''} onChange={(v) => setField(f.key, v)} />
                  ))}
                  <p className="hint" style={{ margin: '6px 0 0' }}>এই Gmail দিয়েই পরে লগইন করবেন।</p>

                  <button className="btn primary" type="submit" disabled={busy}
                    style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
                    {busy ? 'জমা হচ্ছে…' : `${meta.bn} হিসেবে রেজিস্ট্রেশন জমা দিন`}
                  </button>
                </>
              )}

              <div className="al-foot">
                আগে থেকেই অ্যাকাউন্ট আছে? <Link to="/login">লগইন করুন</Link>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
