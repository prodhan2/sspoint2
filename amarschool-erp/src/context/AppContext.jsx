import React, { createContext, useContext, useMemo, useState, useCallback, useEffect } from 'react'
import { signOutGoogle } from '../lib/firebase'

const AppCtx = createContext(null)

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ams_user') || 'null') } catch { return null }
  })
  const [toasts, setToasts] = useState([])
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('ams_theme') || 'light' } catch { return 'light' }
  })
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('ams_theme', theme) } catch { /* ignore */ }
  }, [theme])

  /* the only way in: a Google account resolved by resolveUser() —
     an allow-listed admin, or an admin-approved `directory` entry (student/teacher). */
  const loginWithGoogle = useCallback((profile) => {
    if (!profile || profile.blocked) return { ok: false, error: 'এই অ্যাকাউন্ট দিয়ে লগইন করা যায়নি' }
    const safe = { ...profile }
    delete safe.pass
    setUser(safe)
    localStorage.setItem('ams_user', JSON.stringify(safe))
    return { ok: true, user: safe }
  }, [])

  /* keep the signed-in user in sync after a profile edit */
  const refreshUser = useCallback((patch) => {
    setUser((u) => {
      const next = { ...(u || {}), ...(patch || {}) }
      try { localStorage.setItem('ams_user', JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }, [])

  const logout = useCallback(async () => {
    setUser(null)
    localStorage.removeItem('ams_user')
    try { await signOutGoogle() } catch { /* ignore */ }
  }, [])

  const toast = useCallback((msg, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  // ⌘K / Ctrl+K opens command palette
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
      if (e.key === 'Escape') setPaletteOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const value = useMemo(
    () => ({
      user, loginWithGoogle, logout, refreshUser, toast, toasts,
      theme, setTheme, toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
      paletteOpen, setPaletteOpen,
    }),
    [user, loginWithGoogle, logout, refreshUser, toast, toasts, theme, paletteOpen]
  )
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export const useApp = () => useContext(AppCtx)
