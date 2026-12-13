import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'

/* ─────────────────────────────────────────────────────────────
   Shared print system — any page calls print(<Doc/>, 'title') to
   render ONE A4 letterhead document (not the whole dashboard) and
   open the browser dialog (default destination: "Save as PDF").
   The document is unmounted again right after printing.
   ───────────────────────────────────────────────────────────── */

const PrintCtx = createContext(() => {})

/* safe no-op when used outside the provider */
export const usePrint = () => useContext(PrintCtx)

export function PrintProvider({ children }) {
  const [doc, setDoc] = useState(null)
  const print = useCallback((node, title) => setDoc({ node, title }), [])

  useEffect(() => {
    if (!doc) return
    const prev = document.title
    if (doc.title) document.title = doc.title
    const t = setTimeout(() => {
      window.print()          /* blocking in most browsers */
      document.title = prev
      setDoc(null)
    }, 80)                     /* let the portal paint first */
    return () => { clearTimeout(t); document.title = prev }
  }, [doc])

  return (
    <PrintCtx.Provider value={print}>
      {children}
      {doc && createPortal(<div className="print-doc">{doc.node}</div>, document.body)}
    </PrintCtx.Provider>
  )
}
