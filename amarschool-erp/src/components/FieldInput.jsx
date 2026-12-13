import React from 'react'

/* one schema-driven input — shared by the public form and the registration hub */
export default function FieldInput({ field, value, onChange }) {
  const { label, type, required, placeholder } = field
  const req = required ? <span className="hint"> *</span> : null

  if (type === 'textarea') {
    return (
      <div className="field">
        <label>{label}{req}</label>
        <textarea className="inp" style={{ width: '100%', minHeight: 64 }} value={value ?? ''}
          placeholder={placeholder || ''} onChange={(e) => onChange(e.target.value)} />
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
      </div>
    )
  }
  const inputType = ['number', 'email', 'tel', 'date'].includes(type) ? type : 'text'
  return (
    <div className="field">
      <label>{label}{req}</label>
      <input className="inp" style={{ width: '100%' }} type={inputType} value={value ?? ''}
        placeholder={placeholder || ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
