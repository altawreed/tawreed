import React, { useEffect, useRef, useState } from 'react'
import { exportXlsx, exportCsv, exportJson } from '../export.js'

export default function TopBar({ sync }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [open])

  const status = sync.busy
    ? 'مزامنة…'
    : !sync.online
      ? 'أوفلاين'
      : sync.pending > 0
        ? 'معلّق ' + sync.pending
        : sync.lastAt
          ? 'متزامن ' + sync.lastAt
          : 'جاهز'

  const run = async (fn, label) => {
    setOpen(false)
    try {
      await fn()
      setNote(label)
      setTimeout(() => setNote(''), 2500)
    } catch (e) {
      setNote('تعذّر التصدير')
      setTimeout(() => setNote(''), 2500)
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-info">
        <h2>توريد</h2>
        <small>الإدارة والحسابات</small>
      </div>
      <div className="topbar-actions" ref={box}>
        <span className="sync-badge" title={sync.error || ''}>
          {status}
          {sync.conflicts > 0 ? ' • تعارض ' + sync.conflicts : ''}
        </span>
        <button className="btn-download" onClick={() => setOpen((v) => !v)} type="button">
          تحميل
        </button>
        {open && (
          <div className="export-menu">
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => run(exportXlsx, 'تم حفظ الإكسل')}>
              تصدير Excel
            </button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => run(exportCsv, 'تم حفظ CSV')}>
              تصدير CSV
            </button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => run(exportJson, 'تم حفظ النسخة')}>
              نسخة احتياطية JSON
            </button>
          </div>
        )}
        {note && <span className="sync-badge">{note}</span>}
      </div>
    </header>
  )
}
