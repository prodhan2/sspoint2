import logoUrl from '../assets/logo.png'

import React from 'react'

const paths = {
  dashboard: 'M3 10.5 12 3l9 7.5V21H3z M9 21v-7h6v7',
  students: 'M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  teacher: 'M3 7h18v13H3z M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M3 13h18',
  classes: 'M4 4h16v16H4z M4 9h16 M9 9v11',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  money: 'M2 7h20v11H2z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M5 11h.01 M19 14h.01',
  wallet: 'M3 7h16v12H3z M3 7l2-3h12l2 3 M16 12h3',
  chart: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
  exam: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h4',
  notice: 'M4 4h16v12H8l-4 4z M8 9h8 M8 12h5',
  library: 'M4 4h4v16H4z M10 4h4v16h-4z M17 5l3 15-3 .6',
  bus: 'M3 6h18v10H3z M3 16h18 M7 20v-2 M17 20v-2 M7 10h10',
  message: 'M21 12a8 8 0 1 1-3.5-6.6L21 4l-1 4.5A8 8 0 0 1 21 12 M3 21l1.5-3',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M22 11h-6',
  report: 'M9 3h6v4H9z M5 7h14v14H5z M9 12h6 M9 16h6',
  home: 'M3 10.5 12 3l9 7.5V21H3z',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8 M10 21a2 2 0 0 0 4 0',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16 M21 21l-4.3-4.3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12 M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  eyeOff: 'M3 3l18 18 M10.6 10.6a3 3 0 0 0 4.2 4.2 M9.9 5.2A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1 M6.2 6.6A17 17 0 0 0 2 12s3.5 7 10 7c1.2 0 2.3-.2 3.3-.6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  logout: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4 M10 17l5-5-5-5 M15 12H3',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  plus: 'M12 5v14 M5 12h14',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 21h16',
  chevron: 'M9 6l6 6-6 6',
  check: 'M4 12l6 6L20 6',
  x: 'M6 6l12 12 M18 6L6 18',
  alert: 'M12 3 2 21h20z M12 10v5 M12 18h.01',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14',
  edit: 'M4 20h4l10-10-4-4L4 16z M14 6l4 4',
  print: 'M6 9V3h12v6 M6 18H4v-7h16v7h-2 M8 14h8v7H8z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 7v5l3 2',
  star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.4 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z',
  book: 'M4 4h7v17H4z M13 4h7v17h-7z',
  id: 'M3 5h18v14H3z M8 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5 M14 10h5 M14 14h5',
  arrowUp: 'M12 19V5 M6 11l6-6 6 6',
  arrowDown: 'M12 5v14 M6 13l6 6 6-6',
  table: 'M3 4h18v16H3z M3 9h18 M3 15h18 M9 4v16',
  doc: 'M6 3h9l4 4v14H6z M14 3v5h5',
  save: 'M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6',
  send: 'M21 3 3 10l7 3 3 7z',
  grip: 'M9 5h.01 M9 12h.01 M9 19h.01 M15 5h.01 M15 12h.01 M15 19h.01',
  // new
  admission: 'M12 3 3 8l9 5 9-5z M6 10v5c0 2 2.7 4 6 4s6-2 6-4v-5 M20 9v6',
  certificate: 'M6 3h12v11H6z M9 6h6 M9 9h6 M12 17l-2 4 2-2 2 2z',
  scholarship: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.4 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z M8 21h8',
  syllabus: 'M5 4h9l5 5v11H5z M14 4v5h5 M8 13h8 M8 16h5',
  inventory: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  event: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M9 14h2 M14 14h1 M9 18h2',
  feedback: 'M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z M8 10h.01 M12 10h.01 M16 10h.01',
  video: 'M3 7h12v10H3z M15 10l6-3v10l-6-3',
  alumni: 'M12 3 3 8l9 5 9-5z M6 11v5c0 2 3 4 6 4s6-2 6-4v-5 M21 9v5',
  audit: 'M9 3h9v18H6V6z M9 3v3H6 M9 11h6 M9 15h4',
  backup: 'M12 3v9 M9 9l3 3 3-3 M4 15v4h16v-4 M7 19v-4 M17 19v-4',
  branch: 'M12 21v-6 M12 15 5 8 M12 15l7-7 M3 5h4v4H3z M17 5h4v4h-4z M10 19h4v3h-4z',
  palette: 'M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2 2 0 0 0-2 2c0 1.5 1 2 1 3 0 1-1.5 1-3 1z M7 11h.01 M10 7h.01 M15 8h.01',
  command: 'M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z',
  route: 'M6 3v12a3 3 0 0 0 3 3h9 M6 3a2 2 0 1 0 0 .01 M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M4 9h4',
  hostel: 'M3 21V8l9-5 9 5v13 M9 21v-6h6v6 M3 21h18',
  gate: 'M4 21V4h9v17 M13 21V4h7v17 M4 21h16 M9 12h.01',
  meal: 'M4 3v8a2 2 0 0 0 4 0V3 M6 11v10 M15 3c-1.5 2-2 3.5-2 6s.5 3 2 3 2-.5 2-3-.5-4-2-6z M15 12v9',
}

export default function Icon({ name, size = 18, color, style, strokeWidth = 1.7 }) {
  const d = paths[name] || paths.dashboard
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color || 'currentColor'} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

export function Logo({ size = 40 }) {
  /* the school crest — bundled as an asset so it works offline and inside the sandboxed preview */
  return (
    <img
      src={logoUrl}
      width={size}
      height={size}
      className="logo"
      alt="Students' Study Point"
      style={{ borderRadius: '50%', objectFit: 'cover', display: 'block' }}
    />
  )
}
