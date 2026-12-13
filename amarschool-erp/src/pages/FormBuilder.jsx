import React, { useEffect, useState } from 'react'
import { PageHead, Card, Badge } from '../components/ui'
import Icon from '../components/icons'
import FieldInput from '../components/FieldInput'
import { useApp } from '../context/AppContext'
import { getForms, saveForms } from '../lib/firebase'
import {
  FIELD_TYPES, KINDS, REG_ROLES, RESERVED, SLUG_RE,
  slugify, newField, makeForm, lockedFields, visibleFields,
} from '../lib/forms'

/* অ্যাডমিনের একক কেন্দ্র — যত খুশি ফরম, প্রতিটির নিজস্ব unique id ও শেয়ার-লিংক /f/<id> */
export default function FormBuilder() {
  const { toast } = useApp()
  const [forms, setForms] = useState([])
  const [selIdx, setSelIdx] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      const list = await getForms()
      if (live) { setForms(list); setLoading(false) }
    })()
    return () => { live = false }
  }, [])

  const origin = globalThis.window?.location?.origin || 'https://sspoint1.web.app'
  const linkFor = (f) => `${origin}/f/${f.id}`
  const form = forms[selIdx] || null

  const update = (patch) => setForms((list) => list.map((f, i) => (i === selIdx ? { ...f, ...patch } : f)))
  const fields = form?.fields || []
  const setFields = (next) => update({ fields: next })
  const updateField = (i, patch) => setFields(fields.map((f, n) => (n === i ? { ...f, ...patch } : f)))
  const addField = () => setFields([...fields, newField()])
  const removeField = (i) => setFields(fields.filter((_, n) => n !== i))
  const move = (i, dir) => {
    const j = i + dir
    if (j < 0 || j >= fields.length) return
    const next = [...fields]
    ;[next[i], next[j]] = [next[j], next[i]]
    setFields(next)
  }

  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text) } catch { /* clipboard blocked */ }
    toast(`লিংক কপি হয়েছে — ${text}`)
  }

  /* ── নতুন ফরম ───────────────────────────────────── */
  const startCreate = () => setDraft({ title: '', id: '', kind: 'admission', role: 'student', idTouched: false })
  const setDraftTitle = (v) => setDraft((d) => ({ ...d, title: v, id: d.idTouched ? d.id : slugify(v) }))
  const addForm = () => {
    const id = slugify(draft.id)
    if (!draft.title.trim()) { setErr('ফরমের নাম দিন।'); return }
    if (!SLUG_RE.test(id)) { setErr('লিংক আইডি ছোট হাতের অক্ষর/সংখ্যা/ড্যাশ দিয়ে দিন (যেমন: admission-2027)।'); return }
    if (forms.some((f) => f.id === id)) { setErr(`"${id}" আইডি আগেই ব্যবহৃত — অন্য আইডি দিন।`); return }
    setErr('')
    const next = makeForm({ id, title: draft.title.trim(), kind: draft.kind, role: draft.role })
    setForms((list) => [...list, next])
    setSelIdx(forms.length)
    setDraft(null)
    toast(`নতুন ফরম তৈরি হয়েছে — /f/${id}`)
  }

  const deleteForm = (i) => {
    const f = forms[i]
    if (!globalThis.confirm(`"${f.title}" ফরমটি মুছে ফেলবেন? লিংক /f/${f.id} আর কাজ করবে না।`)) return
    setForms((list) => list.filter((_, n) => n !== i))
    setSelIdx(0)
  }

  /* ── যাচাই + সংরক্ষণ ─────────────────────────────── */
  const validate = () => {
    const ids = new Set()
    const labels = Object.fromEntries(KINDS.map((k) => [k.id, k.label]))
    if (!forms.length) return 'অন্তত একটি ফরম রাখুন।'
    for (const f of forms) {
      const name = f.title || f.id || 'ফরম'
      if (!String(f.id || '').trim()) return `"${name}" এর লিংক আইডি দিন।`
      if (!SLUG_RE.test(f.id)) return `"${name}" এর লিংক আইডি সঠিক নয় (ছোট হাতের অক্ষর/সংখ্যা/ড্যাশ)।`
      if (ids.has(f.id)) return `লিংক আইডি "${f.id}" দুইবার আছে — প্রতিটি ফরমের আইডি আলাদা হতে হবে।`
      ids.add(f.id)
      const reserved = RESERVED[f.kind] || []
      const keys = new Set()
      for (const x of f.fields || []) {
        const key = String(x.key || '').trim().toLowerCase()
        if (!key) return `${labels[f.kind] || ''} "${name}" — "${x.label || 'নতুন ফিল্ড'}" এর একটা Key দিন।`
        if (reserved.includes(key)) return `Key "${key}" সংরক্ষিত — অন্য Key ব্যবহার করুন।`
        if (keys.has(key)) return `"${name}" ফরমে Key "${key}" দুইবার আছে।`
        keys.add(key)
        if (!String(x.label || '').trim()) return `Key "${key}" এর Label দিন।`
        if (x.type === 'select' && !(x.options || []).length) return `"${x.label}" ড্রপডাউনে অন্তত একটি অপশন দিন।`
      }
    }
    return ''
  }

  const save = async () => {
    const msg = validate()
    if (msg) { setErr(msg); return }
    setErr('')
    setSaving(true)
    try {
      await saveForms(forms)
      toast('ফরমগুলো সংরক্ষিত হয়েছে')
    } catch (e) {
      setErr('সংরক্ষণ করা যায়নি — আবার চেষ্টা করুন।')
      console.warn('[sspoint] saveForms failed', e)
    } finally {
      setSaving(false)
    }
  }

  const activeLocked = form ? lockedFields(form) : []
  const previewFields = form ? [...activeLocked, ...visibleFields(form)] : []

  return (
    <>
      <PageHead
        title="ফরম বিল্ডার / Form Builder"
        sub="যত খুশি পাবলিক ফরম বানান — প্রতিটির নিজস্ব লিংক /f/<id>"
        actions={<button className="btn primary" onClick={save} disabled={saving || loading}>
          <Icon name="save" size={15} /> {saving ? 'সংরক্ষণ হচ্ছে…' : 'Save'}
        </button>}
      />

      {err && (
        <div className="lg-err" style={{ marginBottom: 14 }}>
          <Icon name="alert" size={15} /><span>{err}</span>
        </div>
      )}

      {loading ? (
        <Card><p className="hint" style={{ margin: 0 }}>লোড হচ্ছে…</p></Card>
      ) : (
        <>
          <div className="grid-2">
            {/* ── ফরম তালিকা ── */}
            <Card title="ফরম তালিকা" sub={`${forms.length}টি ফরম`}
              action={<button className="btn sm" onClick={startCreate}><Icon name="plus" size={14} /> নতুন ফরম</button>}>
              {draft && (
                <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                  <div className="field" style={{ margin: '0 0 10px' }}>
                    <label>ফরমের নাম</label>
                    <input className="inp" style={{ width: '100%' }} value={draft.title}
                      onChange={(e) => setDraftTitle(e.target.value)} placeholder="যেমন: ভর্তি আবেদন ২০২৭" />
                  </div>
                  <div className="field" style={{ margin: '0 0 10px' }}>
                    <label>লিংক আইডি (unique)</label>
                    <input className="inp" style={{ width: '100%' }} value={draft.id}
                      onChange={(e) => setDraft((d) => ({ ...d, id: slugify(e.target.value), idTouched: true }))}
                      placeholder="admission-2027" />
                    <p className="hint" style={{ margin: '6px 0 0' }}>{origin}/f/{draft.id || '...'}</p>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: draft.kind === 'registration' ? '1fr 1fr' : '1fr', gap: 10 }}>
                    <div className="field" style={{ margin: 0 }}>
                      <label>ধরন</label>
                      <select className="sel" style={{ width: '100%' }} value={draft.kind}
                        onChange={(e) => setDraft((d) => ({ ...d, kind: e.target.value }))}>
                        {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                      </select>
                    </div>
                    {draft.kind === 'registration' && (
                      <div className="field" style={{ margin: 0 }}>
                        <label>রোল</label>
                        <select className="sel" style={{ width: '100%' }} value={draft.role}
                          onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}>
                          {REG_ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button className="btn primary sm" onClick={addForm}><Icon name="save" size={14} /> যোগ করুন</button>
                    <button className="btn sm" onClick={() => { setDraft(null); setErr('') }}>Cancel</button>
                  </div>
                </div>
              )}

              {!forms.length && !draft && (
                <p className="hint" style={{ margin: 0 }}>কোনো ফরম নেই — "নতুন ফরম" চাপুন।</p>
              )}

              <div style={{ display: 'grid', gap: 10 }}>
                {forms.map((f, i) => (
                  <div key={f.id || i}
                    style={{
                      border: `1px solid ${i === selIdx ? 'var(--brand-1)' : 'var(--line)'}`,
                      borderRadius: 12, padding: 12, cursor: 'pointer',
                      background: i === selIdx ? 'var(--brand-soft, #eef3ff)' : 'transparent',
                    }}
                    onClick={() => { setSelIdx(i); setErr('') }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <b style={{ fontSize: 13 }}>{f.title || '(নামহীন ফরম)'}</b>
                      <Badge tone={f.kind === 'registration' ? 'green' : 'blue'}>
                        {f.kind === 'registration' ? `Registration · ${f.role}` : 'Admission'}
                      </Badge>
                      {!f.enabled && <Badge tone="gray">Off</Badge>}
                      <span style={{ marginLeft: 'auto' }}>
                        <button className="btn sm ghost-danger" title="মুছুন"
                          onClick={(e) => { e.stopPropagation(); deleteForm(i) }}><Icon name="trash" size={13} /></button>
                      </span>
                    </div>
                    <code style={{ fontSize: 12, color: 'var(--muted)' }}>/f/{f.id || '—'}</code>
                    <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
                      <button className="btn sm" onClick={(e) => { e.stopPropagation(); copy(linkFor(f)) }}>
                        <Icon name="id" size={13} /> Copy link
                      </button>
                      <label className="check" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={f.enabled !== false}
                          onChange={(e) => setForms((list) => list.map((x, n) => (n === i ? { ...x, enabled: e.target.checked } : x)))} />
                        <span>Enabled</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* ── ফরম সেটিংস ── */}
            <Card title="ফরম সেটিংস" sub={form ? `লিংক: ${linkFor(form)}` : 'বাঁ দিক থেকে একটি ফরম বাছুন'}>
              {!form ? (
                <p className="hint" style={{ margin: 0 }}>কোনো ফরম নির্বাচন করা হয়নি।</p>
              ) : (
                <>
                  <div className="field">
                    <label>ফরমের নাম (শিরোনাম)</label>
                    <input className="inp" style={{ width: '100%' }} value={form.title}
                      onChange={(e) => update({ title: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>সংক্ষিপ্ত বর্ণনা</label>
                    <textarea className="inp" style={{ width: '100%', minHeight: 56 }} value={form.desc}
                      onChange={(e) => update({ desc: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>লিংক আইডি (unique — ভাগ করে দেওয়া লিংক)</label>
                    <input className="inp" style={{ width: '100%' }} value={form.id}
                      onChange={(e) => update({ id: slugify(e.target.value) })} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                    <input className="inp" style={{ width: '100%' }} value={linkFor(form)} readOnly />
                    <button className="btn" onClick={() => copy(linkFor(form))}>Copy</button>
                  </div>
                  <div className="field">
                    <label>সফল হলে শিরোনাম</label>
                    <input className="inp" style={{ width: '100%' }} value={form.successTitle}
                      onChange={(e) => update({ successTitle: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>সফল হলে বার্তা</label>
                    <textarea className="inp" style={{ width: '100%', minHeight: 56 }} value={form.successText}
                      onChange={(e) => update({ successText: e.target.value })} />
                  </div>
                  <div style={{ display: 'flex', gap: 18 }}>
                    <label className="check">
                      <input type="checkbox" checked={form.enabled !== false} onChange={(e) => update({ enabled: e.target.checked })} />
                      <span>Enabled (ফরমটি সক্রিয়)</span>
                    </label>
                    <label className="check">
                      <input type="checkbox" checked={form.accepting !== false} onChange={(e) => update({ accepting: e.target.checked })} />
                      <span>জমা নেওয়া চলছে (Accepting)</span>
                    </label>
                  </div>

                  <div className="divider" />
                  <h4 style={{ fontSize: 13, marginBottom: 8 }}>
                    🔒 সর্বদা থাকবে <span className="hint">(নিয়ম অনুযায়ী বাধ্যতামূলক — শুধু লেবেল বদলানো যাবে)</span>
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {activeLocked.map((l) => (
                      <div className="field" key={l.key} style={{ margin: 0 }}>
                        <label>Key: <code>{l.key}</code></label>
                        <input className="inp" style={{ width: '100%' }} value={form.labels?.[l.key] ?? ''}
                          placeholder={l.label}
                          onChange={(e) => update({ labels: { ...(form.labels || {}), [l.key]: e.target.value } })} />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </div>

          {form && (
            <div className="grid-2" style={{ marginTop: 16 }}>
              {/* ── ফিল্ড এডিটর ── */}
              <Card title="ফিল্ড এডিটর" sub={`${fields.length}টি ফিল্ড — add / edit / reorder / delete`}
                action={<button className="btn sm" onClick={addField}><Icon name="plus" size={14} /> Add field</button>}>
                {!fields.length ? (
                  <p className="hint" style={{ margin: 0 }}>কোনো ফিল্ড নেই — "Add field" চাপুন।</p>
                ) : (
                  <div style={{ display: 'grid', gap: 12 }}>
                    {fields.map((f, i) => (
                      <div key={f.id || i} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                          <Badge tone={f.enabled === false ? 'gray' : 'blue'}>{f.enabled === false ? 'Off' : 'On'}</Badge>
                          <b style={{ fontSize: 13 }}>{f.label || '(নতুন ফিল্ড)'}</b>
                          <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                            <button className="btn sm" title="উপরে" onClick={() => move(i, -1)} disabled={i === 0}><Icon name="arrowUp" size={13} /></button>
                            <button className="btn sm" title="নিচে" onClick={() => move(i, 1)} disabled={i === fields.length - 1}><Icon name="arrowDown" size={13} /></button>
                            <button className="btn sm ghost-danger" title="মুছুন" onClick={() => removeField(i)}><Icon name="trash" size={13} /></button>
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                          <div className="field" style={{ margin: 0 }}>
                            <label>Label</label>
                            <input className="inp" style={{ width: '100%' }} value={f.label || ''}
                              onChange={(e) => updateField(i, { label: e.target.value })} placeholder="যেমন: মোবাইল নম্বর" />
                          </div>
                          <div className="field" style={{ margin: 0 }}>
                            <label>Key</label>
                            <input className="inp" style={{ width: '100%' }} value={f.key || ''}
                              onChange={(e) => updateField(i, { key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '') })} placeholder="mobile" />
                          </div>
                          <div className="field" style={{ margin: 0 }}>
                            <label>Type</label>
                            <select className="sel" style={{ width: '100%' }} value={f.type || 'text'}
                              onChange={(e) => updateField(i, { type: e.target.value })}>
                              {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                            </select>
                          </div>
                          <div className="field" style={{ margin: 0 }}>
                            <label>Placeholder</label>
                            <input className="inp" style={{ width: '100%' }} value={f.placeholder || ''}
                              onChange={(e) => updateField(i, { placeholder: e.target.value })} />
                          </div>
                        </div>

                        {f.type === 'select' && (
                          <div className="field" style={{ margin: '10px 0 0' }}>
                            <label>Options (কমা দিয়ে আলাদা করুন)</label>
                            <input className="inp" style={{ width: '100%' }} value={(f.options || []).join(', ')}
                              onChange={(e) => updateField(i, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
                              placeholder="Science, Arts, Commerce" />
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 18, marginTop: 10 }}>
                          <label className="check">
                            <input type="checkbox" checked={f.required === true} onChange={(e) => updateField(i, { required: e.target.checked })} />
                            <span>Required</span>
                          </label>
                          <label className="check">
                            <input type="checkbox" checked={f.enabled !== false} onChange={(e) => updateField(i, { enabled: e.target.checked })} />
                            <span>Enabled</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* ── লাইভ প্রিভিউ ── */}
              <Card title="লাইভ প্রিভিউ" sub={`পাবলিক লিংকে এভাবে দেখাবে — ${linkFor(form)}`}>
                <div style={{ opacity: 0.95, pointerEvents: 'none' }}>
                  <h3 style={{ fontSize: 15, marginBottom: 4 }}>{form.title || 'ফরম'}</h3>
                  {form.desc && <p className="hint" style={{ marginTop: 0 }}>{form.desc}</p>}
                  {previewFields.map((f) => (
                    <FieldInput key={f.key || f.id} field={f} value="" onChange={() => {}} />
                  ))}
                  {!previewFields.length && <p className="hint" style={{ margin: 0 }}>কোনো ফিল্ড নেই।</p>}
                  <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }}>জমা দিন</button>
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </>
  )
}
