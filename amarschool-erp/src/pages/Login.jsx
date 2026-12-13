import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { useData } from '../context/DataContext'
import { roleLabel } from '../nav'
import Icon, { Logo } from '../components/icons'
import { Toasts } from '../components/ui'
import { signInWithGoogle as fbGoogle, resolveUser, finishRedirect, auth } from '../lib/firebase'

/* app identity — falls back here because Firestore cannot be read before sign-in */
const APP_NAME = 'SSPoint ERP'

const I = ({ d, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

/* the three portals — a student/teacher needs an admin-approved Google account */
const ROLES = [
  { id: 'student', bn: 'ছাত্র', en: 'Student', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1' },
  { id: 'teacher', bn: 'শিক্ষক', en: 'Teacher', icon: 'M3 7h18v13H3z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M3 13h18' },
  { id: 'admin', bn: 'অ্যাডমিন', en: 'Admin', icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4' },
]

const FEATS = [
  { t: 'উপস্থিতি ও হাজিরা', d: 'M9 11l3 3 7-7 M20 12v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h8' },
  { t: 'পরীক্ষা ও রেজাল্ট', d: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h4' },
  { t: 'ফি ও পেমেন্ট', d: 'M2 7h20v11H2z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 11h.01' },
  { t: 'ক্লাস রুটিন ও নোটিশ', d: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4' },
]

/* Google is the only sign-in, but you pick a portal card (Student / Teacher /
   Admin). The account's resolved role must match the card, and a student/teacher
   also needs an admin-approved `directory/{email}` entry. */
export default function Login() {
  const { loginWithGoogle, toast, toasts } = useApp()
  const { db } = useData()
  const brand = db?.settings?.name || APP_NAME
  const navigate = useNavigate()
  /* the chosen portal survives the Google redirect flow */
  const [role, setRole] = useState(() => { try { return sessionStorage.getItem('ams_login_role') || 'student' } catch { return 'student' } })
  const [err, setErr] = useState('')
  const [blocked, setBlocked] = useState(null)
  const [gBusy, setGBusy] = useState(false)

  const chooseRole = (v) => {
    setRole(v); setBlocked(null); setErr('')
    try { sessionStorage.setItem('ams_login_role', v) } catch { /* ignore */ }
  }

  /* resolve the signed-in Google account and validate it against the selected portal */
  const finish = async (fbUser) => {
    if (!fbUser) { setErr('অ্যাকাউন্ট যাচাই করা যায়নি'); setGBusy(false); return }
    const profile = await resolveUser(fbUser)
    if (profile?.blocked) {
      const email = profile.email || ''
      if (profile.reason === 'no-account') setBlocked(`এই Google অ্যাকাউন্ট (${email}) সিস্টেমে নেই — অ্যাডমিনকে অ্যাকাউন্ট তৈরি করতে বলুন।`)
      else if (profile.reason === 'pending') setBlocked(`এই Google অ্যাকাউন্ট (${email}) এখনো অ্যাডমিন অনুমোদন পায়নি — আপনার রেজিস্ট্রেশন পর্যালোচনার অপেক্ষায় আছে। অনুমোদিত হলে এই অ্যাকাউন্ট দিয়েই সাইন ইন করতে পারবেন।`)
      else setBlocked(`এই Google অ্যাকাউন্ট (${email}) ভিতরে ঢুকতে পারবে না।`)
      setGBusy(false)
      return
    }
    if (profile.role !== role) {
      setBlocked(`আপনি "${roleLabel[role] || role}" পোর্টালে আছেন, কিন্তু এই অ্যাকাউন্ট "${roleLabel[profile.role] || profile.role}"। সঠিক পোর্টাল বেছে নিয়ে আবার চেষ্টা করুন।`)
      setGBusy(false)
      return
    }
    loginWithGoogle(profile)
    toast(`স্বাগতম, ${profile.name}!`)
    navigate('/dashboard', { replace: true })
  }

  /* finishing a redirect-based Google sign-in */
  useEffect(() => {
    let live = true
    ;(async () => {
      const res = await finishRedirect()
      const fbUser = res?.user
      if (!fbUser || !live) return
      setGBusy(true)
      await finish(fbUser)
    })()
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const google = async () => {
    setErr('')
    setBlocked(null)
    setGBusy(true)
    const r = await fbGoogle()
    if (!r.ok) { setGBusy(false); setErr(r.error); return }
    if (r.redirect) return                    /* the browser is leaving for Google */
    /* popup finished — resolve the role and check the portal */
    try {
      await finish(auth.currentUser)
    } catch (e) {
      setErr(String(e?.message || e))
      setGBusy(false)
    }
  }

  const active = ROLES.find((r) => r.id === role) || ROLES[0]

  return (
    <div className="al">
      {/* ── brand hero ── */}
      <aside className="al-hero">
        <div className="al-badge">
          <Logo size={32} />
          <b>{brand}</b>
        </div>
        <h1 className="al-word">{brand} <span className="al-cap">🎓</span></h1>
        <p className="al-tag">ক্যাডেট কোচিং ও একাডেমিক প্রস্তুতি!</p>
        <ul className="al-feats">
          {FEATS.map((f) => (
            <li key={f.t}><span className="al-fi"><I d={f.d} size={16} /></span>{f.t}</li>
          ))}
        </ul>
      </aside>

      {/* ── sign-in panel ── */}
      <main className="al-login">
        <div className="al-form">
          <h2 className="al-h">লগইন <span>/ Sign in</span></h2>
          <p className="al-sub">
            {role === 'admin' ? 'Google অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করুন' : 'Google অ্যাকাউন্ট দিয়ে সাইন ইন (অ্যাডমিন অনুমোদিত)'}
          </p>

          <div className="al-roles" role="tablist" aria-label="Portal">
            {ROLES.map((r) => (
              <button key={r.id} type="button" className="al-role" role="tab" aria-selected={role === r.id}
                data-on={role === r.id ? 'true' : 'false'} onClick={() => chooseRole(r.id)}>
                <span className="al-role-ic"><I d={r.icon} size={20} /></span>
                <b>{r.bn}</b>
                <i>{r.en}</i>
              </button>
            ))}
          </div>

          {err && (
            <div className="lg-err">
              <I d="M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={15} />
              <span>{err}</span>
            </div>
          )}

          {blocked && (
            <div className="lg-err">
              <I d="M6 10V8a6 6 0 0 1 12 0v2 M5 10h14v10H5z" size={15} />
              <span>{blocked}</span>
            </div>
          )}

          <button className="btn-google" type="button" onClick={google} disabled={gBusy}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
            </svg>
            {gBusy ? 'Google খোলা হচ্ছে…' : `${active.bn} হিসেবে Google দিয়ে লগইন`}
          </button>

          <div className="al-or"><span>অথবা / or</span></div>

          <Link className="btn" to="/register" style={{ width: '100%', justifyContent: 'center' }}>
            <Icon name="plus" size={15} /> Student / Teacher হিসেবে রেজিস্ট্রেশন করুন
          </Link>

          <div className="al-foot">
            নতুন? আগে রেজিস্ট্রেশন করুন — অ্যাডমিন অনুমোদনের পর এই Google অ্যাকাউন্ট দিয়েই লগইন করবেন।
            <div style={{ marginTop: 6 }}>© {new Date().getFullYear()} {brand}</div>
          </div>
        </div>
        <Toasts toasts={toasts} />
      </main>
    </div>
  )
}
