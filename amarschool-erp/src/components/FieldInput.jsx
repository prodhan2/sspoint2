import React from 'react'

/* one schema-driven input — shared by the public form, the registration hub
   and the builder preview. `field.help` shows a small hint under the control;
   number/date inputs honour `field.min` / `field.max`. */
export default function FieldInput({ field, value, onChange }) {
  const { label, type, required, placeholder, help, min, max } = field
  const req = required ? <span className="hint"> *</span> : null
  const hint = help ? <p className="hint" style={{ margin: '6px 0 0' }}>{help}</p> : null

  if (type === 'textarea') {
    return (
      <div className="field">
        <label>{label}{req}</label>
        <textarea className="inp" style={{ width: '100%', minHeight: 64 }} value={value ?? ''}
          placeholder={placeholder || ''} onChange={(e) => onChange(e.target.value)} />
        {hint}
      </div>
    )
  }
  if (type === 'select') {
    return (
      <div className="field">
        <label>{label}{req}</label>
        <select className="sel" style={{ width: '100%' }} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">— নির্বাচন করুন —</option>
          {(field.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        {hint}
      </div>
    )
  }
  if (type === 'checkbox') {
    return (
      <div className="field">
        <label className="check">
          <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>{label}{req}</span>
        </label>
        {hint}
      </div>
    )
  }
  const inputType = ['number', 'email', 'tel', 'date'].includes(type) ? type : 'text'
  const bound = (inputType === 'number' || inputType === 'date')
    ? { min: min || undefined, max: max || undefined }
    : {}
  return (
    <div className="field">
      <label>{label}{req}</label>
      <input className="inp" style={{ width: '100%' }} type={inputType} value={value ?? ''}
        placeholder={placeholder || ''} {...bound} onChange={(e) => onChange(e.target.value)} />
      {hint}
    </div>
  )
}
