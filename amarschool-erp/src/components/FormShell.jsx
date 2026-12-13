import React from 'react'
import { Logo } from './icons'

/* public-facing brand — the form reaches Firestore before sign-in, so it
   cannot read Settings; this stays a constant. */
export const APP_NAME = 'SSPoint ERP'

const I = ({ d, size = 17 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
)

export const FEATS = {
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
  exam: [
    { t: 'অনলাইন MCQ পরীক্ষা', d: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h4' },
    { t: 'সময় শেষে অটো-সাবমিট', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2' },
    { t: 'জমা দিলেই সাথে সাথে ফল', d: 'M4 12l6 6L20 6' },
  ],
}

/* the public form's outer chrome (hero + card) — reused verbatim by the
   builder preview so the admin sees exactly what the public page renders.
   `preview` disables pointer events so clicks can't escape into the builder. */
export default function FormShell({ form, children, preview = false }) {
  return (
    <div className="al" style={preview ? { pointerEvents: 'none' } : undefined}>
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
}
