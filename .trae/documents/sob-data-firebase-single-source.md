# Plan: সব data Firestore-এ, code-এ কোনো (demo/fake) data নয়

## Summary

লক্ষ্য — **Firestore-ই একমাত্র সোর্স**: code-এর ভিতরে থাকা সব demo/seed/fake/default ডেটা এবং hardcoded business-data list (class, section, subject, teacher, fee head, route, hostel, demo নাম/সংখ্যা) সরিয়ে ফেলা, আর UI যেন db `empty` হলে **খালি empty-state** দেখায় (বানানো সংখ্যা/নাম নয়)।

App: [amarschool-erp](file:///d:/Projects/sspointedu/amarschool-erp)। Data ইতিমধ্যেই Firestore থেকে hydrate হয় ([DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L20-L33) `buildEmpty()` + `CLOUD_KEYS`), কিন্তু অনেক page-এ hardcoded fallback/ডেমো ডেটা রয়ে গেছে।

---

## Current State Analysis

- **Store ইতিমধ্যে Firestore-first**: [DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L74-L128) mount-এ সব slice `fetchCollection` করে, local cache শুধু column merge করে। `buildEmpty()` কোনো demo row নেই।
- **কিন্তু**:
  1. **Critical bug** — `seed` variable কোথাও define করা নেই, তবু meal handler-এ `seed.mealPlan` ব্যবহার হয়েছে → meal save করলেই `ReferenceError`। ([L531-L553](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L531-L553))
  2. অনেক page-এ **ডেমো নাম/সংখ্যা/সোশ্যাল fabricated stats** আছে (যেমন `Rafiul Islam`, `STD-1001`, `২,১৪০`, gate `*84`/`*61`, meal `/300`, expense head+amount)।
  3. **Business-data dropdown** code-এ hardcoded (`'Class 6'`, `'Class 9 (A)'`, subject list, transport route, hostel block) — Firestore slice থাকা সত্ত্বেও।
  4. Form default-এ fabricated value (`'Class 9 (A)'`, `'Rafiul Islam'`, `'Bangla'`, `'Rajshahi Model School'`, `'O+'`, `'R-01 · Bus A'`)।
  5. `logAction`-এ fabricated IP `'103.108.44.12'`।
- **Firestore rules**: read শুধু `isAdmin()` বা `isApprovedMember()` → ([firestore.rules](file:///d:/Projects/sspointedu/amarschool-erp/firestore.rules#L51-L55))। তাই Login-এর আগে Firestore পড়া যায় না।

---

## Decisions & Assumptions

1. **Static UI enum কোডেই থাকবে** (এগুলো "data" নয়, UI enumeration): মাস/বার-এর নাম, gender, attendance status, fee status, payment method, subject type, accent preset, density/font option, notification channel/language, PERIODS/DAYS, grade threshold ([DataContext.jsx L898-L917](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx#L898-L917)), chart color, icon path, Firebase config, `nav.js`, `roleLabel`, `ALLOWED_ADMIN_EMAILS` (policy)।
2. **Business data সব Firestore slice থেকে derive হবে**:
   - class option ← `db.classes` (`${name} (${section})`)
   - subject option ← `db.subjects` (`name`)
   - teacher option ← `db.teachers` (`name`)
   - fee head ← `db.feeHeads`
   - transport route ← `db.transport`
   - hostel block ← `db.hostel`
   - student list ← `db.students`
   - school profile (name/eiin/address/session) ← `db.settings`
3. **Empty হলে**: কোনো fabricated মান নয় — existing `.empty` class ([ui.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/ui.jsx#L98)) ব্যবহার করে "কোনো ডেটা নেই" দেখাবে। Form selector-এ option না থাকলে `—`/disabled।
4. **Login brand**: unauthenticated অবস্থায় Firestore পড়া বন্ধ (rules)। তাই Login-এ `db.settings.name` থাকলে সেটা, নাহলে একটি app-level brand constant (`APP_NAME = 'SSPoint ERP'`) fallback — এটা fabricated school data নয়, app identity। Login-এর ডেমো পোর্টাল লেবেল/etc অপরিবর্তিত।
5. **Scope**: `nav.js`/role/permission **Firestore-এ যাবে না** (user "শুধু business data" বেছেছেন)। Deployment এই plan-এর বাইরে (user-এর নিজের terminal লাগবে)।
6. **Form default** (নতুন record তৈরি করার সময়): fabricated value নয় — প্রাসঙ্গিক slice-এর প্রথম entry ব্যবহার করা হবে, নাহলে খালি। যেমন new student-এর default class = `db.classes[0]`।

---

## Proposed Changes

### Phase A — Critical fix + core store defaults

**A1. [src/context/DataContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/DataContext.jsx) — `seed` bug fix**
- `setMealMenu` (L529-L536): `const base = (Array.isArray(m)?m[0]:m) || {}`; `menu = base.menu || []`; matching day update, না থাকলে push `{ day, item }`। `seed.mealPlan` সব সরান।
- `setMealSummary` (L538-L547): একইভাবে `summary = base.summary || []`; `rate = Number(base.rate) || 0`।
- `setMealRate` (L549-L556): `base.summary || []`; `base.rate` থেকে।
- কোনো `seed` référence থাকবে না।

**A2. core defaults পরিষ্কার**
- `logAction` L231: fabricated `ip: '103.108.44.12'` → `ip: '—'`।
- `addStudent` L241-L252: fabricated default বাদ — `cls: s.cls || ''`, `sec: s.sec || ''`, `roll: Number(s.roll) || ''`, `gender: s.gender || ''`, `guardian: s.guardian || ''`, `mobile: s.mobile || ''`, `fee: s.fee || 'Due'`, `attend: 0`, `status: 'Active'` ('Unnamed' বাদ, `''`)।
- `addTeacher` L276-L286: `subject: t.subject || ''`, `cls: t.cls || ''`, `mobile: t.mobile || ''`, `salary: Number(t.salary) || 0`।
- `resetDemo` L676-L689: comment থেকে "local seed" শব্দ বাদ (আচরণ অপরিবর্তিত — buildEmpty করে Firestore overwrite)।

### Phase B — Business-data option list Firestore থেকে

**B1. [src/pages/Classes.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Classes.jsx)**
- L32/L34 hardcoded `50` capacity ও L37-L38 badge `'5 subjects'`/`'1 monitor'`: progress-এর denominator config-এ না রেখে সব class-এর avg/section-data থেকে হিসাব, নাহলে badge বাদ। (section `A/B/C` enum অপরিবর্তিত, subject `type` enum অপরিবর্তিত।)

**B2. [src/pages/Students.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Students.jsx)**
- L233-L236 new-student default `'Class 6'` → `db.classes[0]?.name || ''`; `sec` → first section; `transport`/`hostel` → `''`।
- L277 transport options → `['No', ...db.transport.map(r => r.route || r.name)]`।
- L282 hostel block options → `['No', ...db.hostel.map(h => h.block || h.name)]`।
- L308-L309 promotion `from 'Class 6'`/`to 'Class 7'` → `db.classes` থেকে প্রথম দুটি (বা খালি)।
- L168 `'R-01 · Bus A'`, L170 `'B+'` fallback → `student.transport || '—'`, `student.blood || '—'`।
- L359 `'2026-12-31'` TC date → `new Date().toISOString().slice(0,10)`।
- fee filter / section / gender / TC reason enum অপরিবর্তিত।

**B3. [src/pages/Academic.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Academic.jsx)**
- L34-L38 subject list fallback → শুধু `db.subjects.map(x=>x.name)` + structural `'Free'` (হলুদ hardcoded subject নাম বাদ)।
- L271 assignment subject options → `db.subjects`; L272 class options → `db.classes` (হলুদ hardcoded বাদ)।
- L17 `'Class 9 (A)'`, L19 `'Bangla'`, L147 form default, L451 `'Class 9'` → `db.classes[0]`/`db.subjects[0]` বা খালি।
- L291 `copies: 5` → `1` (neutral form default)।
- L377-L378 library category enum অপরিবর্তিত। PERIODS/DAYS/blankGrid অপরিবর্তিত।

**B4. [src/pages/Modules.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Modules.jsx)**
- L134 class options → শুধু `db.classes.map(c=>c.name)` (hardcoded `'Class 6','Class 9','Class 11 (Science)'` বাদ)।
- online-class default (L577) `cls 'Class 9 (A)'` → `db.classes[0]`, subject → `db.subjects[0]?.name || ''`, teacher → `db.teachers[0]?.name || ''`, time → `''`।
- scholarship default (L272) studentId → `db.students[0]?.id`।
- certificate default (L163) student → `db.students[0]?.name || ''`; preview `'Rafiul Islam'` (L164) বাদ।
- admission form `cls 'Class 6'` (L56) → `db.classes[0]?.name || ''`।

**B5. [src/pages/Fees.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Fees.jsx)**
- L48 fee-gen default → `head: db.feeHeads[0]?.name || ''`, `amount: db.feeHeads[0]?.amount || 0`, `month: <current month>` (`'January 2027'` বাদ)।
- L212 `'Rafiul Islam · Class 9 (A) · Session 2026'` → invoice + `db.settings.session` থেকে।
- L219 next installment `'2027-01-10'` → invoice/`db.settings` থেকে বা `'—'`।
- payment method enum ([L189/L299](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Fees.jsx#L189)) ও color map অপরিবর্তিত।

**B6. [src/pages/Exam.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Exam.jsx)**
- L26/L250-L251 `cls 'Class 9'`, `subject 'Mathematics'` → `db.classes[0]`, `db.subjects[0]` বা খালি; `date/time/venue` fabricated → খালি/আজ।
- L106 `'Class 9'` fallback → `db.classes[0]?.name || ''`।
- L165 `'STD-1001 · Class 9 (A) · Roll 05 · Section A'` → `db.students` / `myStudent` থেকে।

**B7. [src/pages/Attendance.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Attendance.jsx)**
- L11/L131 `'Class 9 (A)'`/`'Class 9'` → `db.classes[0]`।
- L130 `'December 2026'` ও L168 month option `['December 2026','November 2026','October 2026']` → current month + `db.attendance`-এর distinct date থেকে generate।
- L133 hardcoded `24` school-days → calendar হিসাব বা সরান।
- MONTHS enum ও status enum অপরিবর্তিত।

**B8. [src/pages/Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx)**
- L370 message recipient chips `['Class 9 (A)','Class 10 (A)']` → `['All Guardians', ...db.classes.map(...), 'Teachers','Defaulters']`।
- Users permission matrix (L612-L620 hardcoded 7x4) → `db.rolesMatrix` থেকে render (empty হলে খালি)।
- session options (`['2026','2025','2027']`) → `db.settings.session` centric।
- leave type/role, notice tag, expense "by" list, user role, SMS provider/gateway, SMS template, top-up amount → enum, অপরিবর্তিত।
- transport default `capacity:52` (L20) / hostel `beds:4` (L144) → form default হিসেবে থাকবে (data হিসেবে দেখানো হয় না)।

**B9. [src/pages/CalendarPage.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/CalendarPage.jsx)**
- L18-L20 default `month:11, year:2026, selected:7` → `new Date()` থেকে; L57 hardcoded "today" → real today।
- L134 `'Class 9 (A)'` routine lookup → `db.classes[0]`।
- MONTHS/WEEKDAYS/TYPE_COLOR অপরিবর্তিত।

### Phase C — Fabricated demo content ও fake stats সরানো

**C1. [src/pages/Dashboard.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Dashboard.jsx)**
- Teacher view (L316-L332, L361): hardcoded stat `6 classes/142 students/91%` ও routine table + `[{Bangla:100,...}]` progress → `db` থেকে compute (students count, attendance rate, routine, results); data না থাকলে empty-state।
- Student view (L396-L399) ও Parent view (L450-L477): fabricated `96% / 4.75 GPA / ৳2,500 / Rafiul Islam / Momena Begum / Nusrat Jahan / Roll 05 / STD-1001 / R-01 · Bus A` ও timeline → `myStudent`/`myResults`/`myInvoices`/`db` থেকে; না থাকলে empty-state।
- L26/L28/L136-L137/L385 `'Class 9 (A)'` fallback → `db.classes[0]`।
- L62 `'12 এই সপ্তাহে'`, L318 `'2.4% vs yesterday'` → computed বা বাদ।
- Quick-actions (L106-L111), COLORS (L205), PERIODS/DOW (L23-L24) অপরিবর্তিত।

**C2. [src/pages/Modules.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Modules.jsx)**
- L109 `'Rajshahi Model School'`, L110 `'O+'` → doc field / `'—'`।
- L679/L681/L682 alumni `"২,১৪০"/"২০১৯"/"৳4,12,000"` → `db.alumni` থেকে compute।
- L889/L890 gate `*84`/`*61` → সরান (আসল `db.gate` count); L892 `'4 online'` → config/db।
- L998 meal `(s.served/300)*100` → `db.meals.rate`/served ভিত্তিক বা denominator বাদ।
- L976 `'Week of 07 Dec 2026'` → current week।
- L791/L812-L814 backup labels `'Daily 02:00'/'Cloud (Dhaka)'/'30 days'/'AES-256'` → `db`-stored config (singleton) বা neutral।
- L52 `'Session 2027'` → `db.settings.session`।
- enum list (document checklist, certificate/scholarship/inventory/gate/channel/lang/color) অপরিবর্তিত।

**C3. [src/pages/Operations.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Operations.jsx)**
- Transport stat (L25-L26 `3 buses/৳36,500`), Hostel `৳42,000` (L107), Leaves `'9 দিন'` (L191) → `db.transport`/`db.hostel`/`db.leaves` থেকে compute।
- Notices category counts (L308 array) → `db.notices` থেকে compute।
- Accounts expense heads+amount (L407-L413) ও `'৳4.86L avg'` (L404) → `db.expenses` থেকে compute।
- Reports list count `'৯টি লাইভ রিপোর্ট'` (L730) → static report definition list অপরিবর্তিত (navigation-ধর্মী), count compute।

**C4. [src/pages/Academic.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Academic.jsx)**
- L210-L223 submission summary `71%/62%/9%/27%` → `db.assignments` থেকে compute।
- L310 library overdue `4` → `db.library` থেকে compute।
- L417-L420 ID-card school info → `db.settings` (name/address/eiin/session)।
- L429 blood group deterministic fake → student field বা `'—'`।

**C5. [src/pages/Exam.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Exam.jsx)**
- L66-L73 marks-progress `[Bangla 100%, ...]` → `db.results` থেকে compute।
- L331-L340 publish step + SMS preview `'Rafiul Islam'`, GPA 4.75, rank 3 → `db`/`myResults` থেকে।

**C6. [src/pages/Teachers.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Teachers.jsx)**
- L31 `'২১ জন অন্যান্য কর্মচারী'` → `db.teachers` count থেকে; L35 default `subject 'Mathematics'`, `salary 30000` → `''`/`0`।
- status enum, routine modal PERIODS/DAYS অপরিবর্তিত।

### Phase D — Empty-state + Login brand

**D1. Empty-state** — সব list/table-এ db empty হলে existing `<div className="empty">কোনো ডেটা নেই</div>` প্যাটার্ন ব্যবহার (LineChart/Bars-এ আছে)। প্রতিটি page-এ top-level `if (!rows.length) return <Empty/>` শুধু যেখানে বর্তমানে fabricated fallback দেখানো হচ্ছিল সেখানে।

**D2. [src/pages/Login.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/pages/Login.jsx)**
- L100/L143 `'SSPoint School & College'` → `db.settings.name || APP_NAME` (এখানে `useData()` যোগ; DataProvider সবসময় mount থাকে — [main.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/main.jsx#L13-L20))। unauthenticated হলে Firestore read fail → `APP_NAME` fallback।
- `APP_NAME` constant Login ফাইলে define করা হবে (`'SSPoint ERP'`) — app identity, school data নয়।
- ROLES লেবেল (L13), Google branding অপরিবর্তিত।

**D3. [src/components/Shell.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/Shell.jsx)**
- school name header-এ `db.settings.name || APP_NAME` (hardcoded name থাকলে সরান)।
- push URL/audience option ও mobile tab — route/enum, অপরিবর্তিত।

### অপরিবর্তিত (ইচ্ছাকৃত)
- [nav.js](file:///d:/Projects/sspointedu/amarschool-erp/src/nav.js), [firebase.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/firebase.js) config/allow-list/`SCHOOL_ID`, [sync.js](file:///d:/Projects/sspointedu/amarschool-erp/src/lib/sync.js) mappings, [AppContext.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/context/AppContext.jsx) theme default, [ui.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/ui.jsx) status-tone/color map, [icons.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/components/icons.jsx)।

---

## Verification

1. **Build**: `amarschool-erp` folder-এ `npm run build` — Vite error ছাড়া শেষ হবে।
2. **No fake data grep** (শেষে কোনো match না):
   - `seed.mealPlan`, `seed\\.`
   - `Rafiul Islam`, `STD-1001`, `Momena Begum`, `Nusrat Jahan`, `Rajshahi Model School`
   - `103.108.44.12`, `২,১৪০`, `\\* 84`, `\\* 61`, `/ 300`, `'December 2026'`
3. **Empty DB test**: Firestore slice খালি (বা `localStorage` clear) অবস্থায় প্রতিটি page খুলে দেখতে হবে — কোনো demo নাম/সংখ্যা নেই, "কোনো ডেটা নেই" empty-state আসছে; meal save করতে `ReferenceError` হয় না।
4. **Populated test**: admin দিয়ে login করে data থাকা অবস্থায় সংখ্যা/লিস্ট db থেকে আসছে।
5. **Dark/light + mobile**: [App.jsx](file:///d:/Projects/sspointedu/amarschool-erp/src/App.jsx#L85-L155) dark-mode recolor ও `tableLabels` স্বাভাবিক আছে।

---

## Notes

- Deployment (`firebase deploy` / Vercel) এই plan-এর বাইরে — user-এর নিজের terminal-এ করতে হবে ([FIREBASE-PLAN.md](file:///d:/Projects/sspointedu/FIREBASE-PLAN.md#L72-L92))।
- Firestore rules অপরিবর্তিত (Login-এর prefetch-এর জন্য rule শিথিল করা হবে না)।
