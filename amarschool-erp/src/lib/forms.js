/* ─────────────────────────────────────────────────────────────
   Public forms schema — shared by the admin form builder
   (`pages/FormBuilder.jsx`), the generic public page
   (`pages/PublicForm.jsx`) and the registration hub
   (`pages/Register.jsx`).

   The live schema lives at `schools/{SCHOOL_ID}/public/forms`
   ({ list: [Form, ...] }). Each Form carries its own unique `id`
   which doubles as its public address: /f/<id>.

   Form  = { id, title, desc, kind, role, enabled, accepting,
             successTitle, successText, fields: [Field] }
   Field = { id, key, label, type, required, placeholder, options, enabled }
   kind  = 'admission' | 'registration'
   ───────────────────────────────────────────────────────────── */

export const FIELD_TYPES = [
  { id: 'text', label: 'Text' },
  { id: 'textarea', label: 'Long text' },
  { id: 'number', label: 'Number' },
  { id: 'email', label: 'Email' },
  { id: 'tel', label: 'Phone' },
  { id: 'date', label: 'Date' },
  { id: 'select', label: 'Dropdown' },
  { id: 'checkbox', label: 'Checkbox' },
]

export const KINDS = [
  { id: 'admission', label: 'ভর্তি আবেদন / Admission' },
  { id: 'registration', label: 'রেজিস্ট্রেশন / Registration' },
]

export const REG_ROLES = [
  { id: 'student', label: 'ছাত্র / Student' },
  { id: 'teacher', label: 'শিক্ষক / Teacher' },
]

/* keys the app itself writes on the saved row — a custom field may not shadow them */
export const RESERVED = {
  admission: ['id', '__k', '__id', 'date', 'docs', 'test', 'status', 'source', 'name', 'mobile'],
  registration: ['id', '__k', '__id', 'name', 'email', 'role', 'approved', 'source', 'registeredAt', 'data', 'addedAt'],
}

/* fields the firestore rules force us to always collect — label editable, key/type/remove not */
export const LOCKED = (kind) => (kind === 'registration'
  ? [{ key: 'name', label: 'নাম', type: 'text' }, { key: 'email', label: 'Google ইমেইল (Gmail)', type: 'email' }]
  : [{ key: 'name', label: 'আবেদনকারীর নাম', type: 'text' }, { key: 'mobile', label: 'মোবাইল', type: 'tel' }])

export const isLockedKey = (key) => ['name', 'email', 'mobile'].includes(key)

/* the always-present fields, with the admin's label overrides applied */
export const lockedFields = (form) => LOCKED(form?.kind).map((l) => ({ ...l, label: form?.labels?.[l.key] || l.label }))

const F = (key, label, type, required = false, extra = {}) => ({
  id: key, key, label, type, required, placeholder: '', options: [], enabled: true, ...extra,
})

export const DEFAULT_ADMISSION_FIELDS = [
  F('guardian', 'অভিভাবকের নাম', 'text'),
  F('cls', 'আবেদনকৃত শ্রেণি', 'text', false, { placeholder: 'যেমন: Class 6' }),
  F('prevSchool', 'পূর্ববর্তী বিদ্যালয়', 'text'),
  F('address', 'ঠিকানা', 'textarea'),
]

export const DEFAULT_REGISTRATION_FIELDS = {
  student: [
    F('mobile', 'মোবাইল নম্বর', 'tel', true, { placeholder: '01711-000000' }),
    F('studentClass', 'শ্রেণি', 'text', false, { placeholder: 'যেমন: Class 6' }),
    F('guardian', 'অভিভাবকের নাম', 'text'),
    F('address', 'ঠিকানা', 'textarea'),
  ],
  teacher: [
    F('mobile', 'মোবাইল নম্বর', 'tel', true, { placeholder: '01711-000000' }),
    F('subject', 'বিষয়', 'text', false, { placeholder: 'যেমন: গণিত' }),
    F('qualification', 'শিক্ষাগত যোগ্যতা', 'text'),
    F('address', 'ঠিকানা', 'textarea'),
  ],
}

const REG_DESC = 'অ্যাডমিন অনুমোদনের পর এই Google অ্যাকাউন্ট দিয়ে লগইন করতে পারবেন।'

export const DEFAULT_FORMS = [
  {
    id: 'admission',
    title: 'ভর্তি আবেদন',
    desc: 'নিচের তথ্য পূরণ করে আবেদন জমা দিন।',
    kind: 'admission',
    role: null,
    enabled: true,
    accepting: true,
    successTitle: 'আবেদন জমা হয়েছে',
    successText: 'আপনার আবেদন সফলভাবে জমা হয়েছে। স্কুল কর্তৃপক্ষ যোগাযোগ করবেন।',
    fields: DEFAULT_ADMISSION_FIELDS,
  },
  {
    id: 'student-registration',
    title: 'ছাত্র রেজিস্ট্রেশন',
    desc: REG_DESC,
    kind: 'registration',
    role: 'student',
    enabled: true,
    accepting: true,
    successTitle: 'আবেদন জমা হয়েছে',
    successText: 'আপনার রেজিস্ট্রেশন সফলভাবে জমা হয়েছে — এখন অ্যাডমিন অনুমোদনের অপেক্ষায়।',
    fields: DEFAULT_REGISTRATION_FIELDS.student,
  },
  {
    id: 'teacher-registration',
    title: 'শিক্ষক রেজিস্ট্রেশন',
    desc: REG_DESC,
    kind: 'registration',
    role: 'teacher',
    enabled: true,
    accepting: true,
    successTitle: 'আবেদন জমা হয়েছে',
    successText: 'আপনার রেজিস্ট্রেশন সফলভাবে জমা হয়েছে — এখন অ্যাডমিন অনুমোদনের অপেক্ষায়।',
    fields: DEFAULT_REGISTRATION_FIELDS.teacher,
  },
]

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/

export const slugify = (s) => String(s || '')
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 40)

export const newField = () => ({
  id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  key: '', label: '', type: 'text', required: false, placeholder: '', options: [], enabled: true,
})

export const cloneForm = (f) => ({ ...f, fields: (f.fields || []).map((x) => ({ ...x, options: [...(x.options || [])] })) })

/* a brand-new form — the caller passes { id, title, kind, role } */
export const makeForm = (patch = {}) => {
  const kind = patch.kind === 'registration' ? 'registration' : 'admission'
  const role = kind === 'registration' ? (patch.role === 'teacher' ? 'teacher' : 'student') : null
  const fields = kind === 'registration'
    ? DEFAULT_REGISTRATION_FIELDS[role]
    : DEFAULT_ADMISSION_FIELDS
  return {
    id: '', title: '', desc: '', kind, role,
    enabled: true, accepting: true, labels: {},
    successTitle: 'আবেদন জমা হয়েছে',
    successText: 'স্কুল কর্তৃপক্ষ আপনার সাথে যোগাযোগ করবেন।',
    fields: fields.map((f) => ({ ...f, options: [...(f.options || [])] })),
    ...patch, kind, role,
  }
}

const normalizeForm = (f) => {
  const kind = f?.kind === 'registration' ? 'registration' : 'admission'
  return {
    id: String(f?.id || '').trim(),
    title: String(f?.title || '').trim() || 'ফরম',
    desc: String(f?.desc || ''),
    kind,
    role: kind === 'registration' ? (f?.role === 'teacher' ? 'teacher' : 'student') : null,
    enabled: f?.enabled !== false,
    accepting: f?.accepting !== false,
    labels: (f?.labels && typeof f.labels === 'object') ? { ...f.labels } : {},
    successTitle: String(f?.successTitle || 'আবেদন জমা হয়েছে'),
    successText: String(f?.successText || 'স্কুল কর্তৃপক্ষ আপনার সাথে যোগাযোগ করবেন।'),
    fields: Array.isArray(f?.fields) ? f.fields.map((x) => ({ ...x, options: [...(x.options || [])] })) : [],
  }
}

/* Always returns a non-empty list:
   1. the live `public/forms` doc
   2. else the legacy `public/registrationForm` ({ student, teacher }) + the default admission form
   3. else the factory defaults */
export const normalizeForms = (saved) => {
  if (Array.isArray(saved?.list) && saved.list.length) return saved.list.map(normalizeForm)
  if (saved && (Array.isArray(saved.student) || Array.isArray(saved.teacher))) {
    const [adm, stu, tea] = DEFAULT_FORMS.map(cloneForm)
    return [
      adm,
      { ...stu, fields: saved.student?.length ? normalizeForm({ fields: saved.student }).fields : stu.fields },
      { ...tea, fields: saved.teacher?.length ? normalizeForm({ fields: saved.teacher }).fields : tea.fields },
    ]
  }
  return DEFAULT_FORMS.map(cloneForm)
}

/* the fields the public page actually renders for a form */
export const visibleFields = (form) => (form?.fields || []).filter((f) => f && f.key && f.enabled !== false)

/* locate one form by its unique id, falling back to the first of a kind */
export const findForm = (list, { formId, kind } = {}) =>
  (formId && list.find((f) => f.id === formId)) || (kind && list.find((f) => f.kind === kind)) || null
