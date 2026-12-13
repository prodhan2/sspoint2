/* Every data table in the app gets its column names copied onto each cell as `data-label`.
   Mobile CSS turns rows into stacked label/value pairs, so nothing scrolls sideways and
   no per-page markup has to change. */
let observer = null
let queued = false

const labelTables = () => {
  queued = false
  for (const table of document.querySelectorAll('table.tbl')) {
    const heads = [...table.querySelectorAll('thead th')].map((th) => (th.textContent || '').trim())
    if (!heads.length) continue
    table.dataset.labelled = '1'
    for (const row of table.querySelectorAll('tbody tr')) {
      [...row.children].forEach((cell, i) => {
        if (cell.tagName !== 'TD') return
        const label = heads[i] || ''
        if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label)
      })
    }
  }
}

const schedule = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(labelTables)
}

export const startTableLabels = () => {
  if (typeof document === 'undefined' || observer) return () => {}
  schedule()
  observer = new MutationObserver(schedule)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => { observer?.disconnect(); observer = null }
}
