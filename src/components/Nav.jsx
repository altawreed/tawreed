import React from 'react'

export const PAGES = [
  { id: 'dashboard', icon: '🏠', label: 'الرئيسية' },
  { id: 'products', icon: '📦', label: 'المنتجات' },
  { id: 'parties', icon: '👥', label: 'الجهات' },
  { id: 'invoices', icon: '🧾', label: 'الفواتير' },
  { id: 'payments', icon: '💰', label: 'المدفوعات' },
  { id: 'expenses', icon: '📉', label: 'المصروفات' },
  { id: 'profit', icon: '📈', label: 'الأرباح' },
  { id: 'cash', icon: '🏦', label: 'الخزنة' },
]

export default function Nav({ page, onPage }) {
  return (
    <nav className="navigation">
      {PAGES.map((p) => (
        <button key={p.id} className={'nav-btn' + (page === p.id ? ' active' : '')} data-page={p.id} onClick={() => onPage(p.id)} type="button">
          <span className="nav-icon">{p.icon}</span>
          <span>{p.label}</span>
        </button>
      ))}
    </nav>
  )
}
