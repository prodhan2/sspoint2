export const ALL = ['admin', 'teacher', 'student', 'parent']

export const nav = [
  {
    caption: 'Main',
    items: [
      { label: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: 'dashboard', path: '/dashboard', roles: ALL },
      { label: 'Calendar', labelBn: 'ক্যালেন্ডার', icon: 'event', path: '/calendar', roles: ALL },
    ],
  },
  {
    caption: 'Admission & Students',
    items: [
      {
        label: 'Admissions', labelBn: 'ভর্তি', icon: 'admission', roles: ['admin'],
        children: [
          { label: 'Online Applications', path: '/admissions' },
          { label: 'New Student Form', path: '/students/new' },
          { label: 'Promotion / Transfer', path: '/students/promotion' },
        ],
      },
      {
        label: 'Students', labelBn: 'শিক্ষার্থী', icon: 'students', roles: ['admin', 'teacher'],
        children: [
          { label: 'Student List', path: '/students' },
          { label: 'Certificates', path: '/certificates' },
          { label: 'Scholarships & Waiver', path: '/scholarships' },
          { label: 'ID Cards', path: '/id-cards', roles: ['admin'] },
        ],
      },
      {
        label: 'Teachers & Staff', labelBn: 'শিক্ষক ও কর্মচারী', icon: 'teacher', roles: ['admin'],
        children: [
          { label: 'Teacher List', path: '/teachers' },
          { label: 'Payroll Sheet', path: '/accounts/payroll' },
        ],
      },
    ],
  },
  {
    caption: 'Academic',
    items: [
      {
        label: 'Classes & Section', labelBn: 'শ্রেণি ও শাখা', icon: 'classes', roles: ['admin', 'teacher'],
        children: [
          { label: 'Class List', path: '/classes' },
          { label: 'Subject Setup', path: '/classes/subjects' },
          { label: 'Syllabus Tracker', path: '/syllabus' },
        ],
      },
      {
        label: 'Attendance', labelBn: 'উপস্থিতি', icon: 'check', roles: ALL,
        children: [
          { label: 'Take Attendance', path: '/attendance' },
          { label: 'Attendance Report', path: '/attendance/report' },
        ],
      },
      { label: 'Class Routine', labelBn: 'ক্লাস রুটিন', icon: 'calendar', path: '/routine', roles: ALL },
      { label: 'Assignments', labelBn: 'অ্যাসাইনমেন্ট', icon: 'doc', path: '/assignments', roles: ALL },
      {
        label: 'Examination', labelBn: 'পরীক্ষা', icon: 'exam', roles: ALL,
        children: [
          { label: 'Exam Schedule', path: '/exam' },
          { label: 'Result / Marksheet', path: '/exam/results' },
          { label: 'Marks Entry', path: '/exam/marks', roles: ['admin', 'teacher'] },
          { label: 'Online Exam', path: '/online-exam', roles: ['admin', 'teacher'] },
          { label: 'Publish Result', path: '/exam/publish', roles: ['admin'] },
        ],
      },
      { label: 'Online Classes', labelBn: 'অনলাইন ক্লাস', icon: 'video', path: '/online-classes', roles: ALL },
      { label: 'Library', labelBn: 'লাইব্রেরি', icon: 'library', path: '/library', roles: ALL },
    ],
  },
  {
    caption: 'Finance',
    items: [
      {
        label: 'Fees & Collection', labelBn: 'বেতন ও ফি', icon: 'money', roles: ALL,
        children: [
          { label: 'Fee Collection', path: '/fees', roles: ['admin'] },
          { label: 'Invoice List', path: '/fees/invoices', roles: ALL },
          { label: 'My Payments', path: '/fees', roles: ['student', 'parent'] },
        ],
      },
      { label: 'Accounts', labelBn: 'হিসাব', icon: 'wallet', path: '/accounts', roles: ['admin'] },
    ],
  },
  {
    caption: 'Operations',
    items: [
      { label: 'Transport', labelBn: 'পরিবহন', icon: 'bus', path: '/transport', roles: ['admin', 'student', 'parent'] },
      { label: 'Hostel', labelBn: 'হোস্টেল', icon: 'hostel', path: '/hostel', roles: ['admin'] },
      { label: 'Meal / Canteen', labelBn: 'খাবার', icon: 'meal', path: '/meal', roles: ['admin'] },
      { label: 'Gate & Visitor', labelBn: 'গেট ও ভিজিটর', icon: 'gate', path: '/gate', roles: ['admin'] },
      { label: 'Inventory / Assets', labelBn: 'সম্পদ', icon: 'inventory', path: '/inventory', roles: ['admin'] },
      { label: 'Leave Management', labelBn: 'ছুটি', icon: 'clock', path: '/leaves', roles: ['admin', 'teacher'] },
      { label: 'Events', labelBn: 'ইভেন্ট', icon: 'event', path: '/events', roles: ALL },
      { label: 'Notice Board', labelBn: 'নোটিশ বোর্ড', icon: 'notice', path: '/notices', roles: ALL },
      { label: 'SMS / Message', labelBn: 'এসএমএস', icon: 'message', path: '/messages', roles: ['admin', 'teacher', 'parent'] },
      { label: 'Feedback', labelBn: 'মতামত', icon: 'feedback', path: '/feedback', roles: ALL },
      { label: 'Reports', labelBn: 'রিপোর্ট', icon: 'report', path: '/reports', roles: ['admin'] },
    ],
  },
  {
    caption: 'Administration',
    items: [
      { label: 'User & Roles', labelBn: 'ইউজার ও রোল', icon: 'users', path: '/users', roles: ['admin'] },
      { label: 'Form Builder', labelBn: 'ফরম বিল্ডার', icon: 'doc', path: '/forms', roles: ['admin'] },
      { label: 'Alumni', labelBn: 'প্রাক্তন', icon: 'alumni', path: '/alumni', roles: ['admin'] },
      { label: 'Branches', labelBn: 'শাখা', icon: 'branch', path: '/branches', roles: ['admin'] },
      { label: 'Audit Log', labelBn: 'লগ', icon: 'audit', path: '/audit', roles: ['admin'] },
      { label: 'Backup', labelBn: 'ব্যাকআপ', icon: 'backup', path: '/backup', roles: ['admin'] },
      { label: 'Notification Prefs', labelBn: 'নোটিফিকেশন', icon: 'bell', path: '/notification-settings', roles: ALL },
      { label: 'Appearance', labelBn: 'থিম', icon: 'palette', path: '/appearance', roles: ALL },
      { label: 'Settings', labelBn: 'সেটিংস', icon: 'settings', path: '/settings', roles: ['admin'] },
    ],
  },
]

export const roleLabel = {
  admin: 'Admin / Principal',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Guardian',
}

export function navFor(role) {
  return nav
    .map((sec) => ({
      ...sec,
      items: sec.items
        .filter((it) => !it.roles || it.roles.includes(role))
        .map((it) => it.children && it.children.length
          ? { ...it, children: it.children.filter((c) => !c.roles || c.roles.includes(role)) }
          : it)
        .filter((it) => !it.children || it.children.length),
    }))
    .filter((sec) => sec.items.length)
}

// flat list of every route for the command palette / search
export function flatNav(role) {
  const out = []
  navFor(role).forEach((sec) => {
    sec.items.forEach((it) => {
      if (it.children) it.children.forEach((c) => out.push({ label: c.label, group: it.label, path: c.path, caption: sec.caption }))
      else out.push({ label: it.label, group: sec.caption, path: it.path, caption: sec.caption })
    })
  })
  return out
}

/* ── route-level access control ──────────────────────────────
   The sidebar already hides what a role may not see; this makes the URL obey the same rule
   (a student typing /users used to get the admin user manager). Admin-only unless the
   navigation itself grants the path to other roles. */
export function rolesForPath(path) {
  const found = []
  /* a child route inherits its group's roles unless it declares its own */
  const walk = (items, inherited = ALL) => items.forEach((it) => {
    const roles = it.roles || inherited
    if (it.children) walk(it.children, roles)
    else if (it.path === path) found.push(roles)
  })
  nav.forEach((sec) => walk(sec.items))
  if (!found.length) return ALL           /* unlisted page: no restriction */
  return [...new Set(found.flat())]
}

export const canAccess = (role, path) => rolesForPath(path).includes(role)
