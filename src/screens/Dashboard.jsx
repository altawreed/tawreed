import React from 'react'
import { useStore } from '../useStore.js'
import { list, sortedDesc, counts, getRow } from '../store.js'
import { accountBalance, formatMoney, INVOICE_TYPES } from '../calc.js'
import { syncNow } from '../sync.js'

const opening = (acc) => Number(getRow('opening_balances', acc)?.amount || 0)

export default function Dashboard({ hidden }) {
  useStore()
  const c = counts()
  const txs = list('cash_transactions')
  const cash = accountBalance(opening('cash'), txs, 'cash')
  const wallet = accountBalance(opening('wallet'), txs, 'wallet')
  const recent = sortedDesc('invoices').slice(0, 5)

  return (
    <section id="dashboard" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>لوحة التحكم</h2>
        <button className="btn btn-sm" onClick={() => syncNow()} type="button">
          🔄 تحديث
        </button>
      </div>

      <div className="cards-grid">
        <div className="stat-card">
          <div className="stat-icon">📦</div>
          <div className="stat-info">
            <span className="stat-label">المنتجات</span>
            <strong className="stat-value">{c.products}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">👤</div>
          <div className="stat-info">
            <span className="stat-label">العملاء</span>
            <strong className="stat-value">{c.customers}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🏭</div>
          <div className="stat-info">
            <span className="stat-label">المصانع</span>
            <strong className="stat-value">{c.factories}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🧾</div>
          <div className="stat-info">
            <span className="stat-label">الفواتير</span>
            <strong className="stat-value">{c.invoices}</strong>
          </div>
        </div>
        <div className="stat-card accent">
          <div className="stat-icon">💵</div>
          <div className="stat-info">
            <span className="stat-label">رصيد الخزنة</span>
            <strong className="stat-value">{formatMoney(cash)}</strong>
          </div>
        </div>
        <div className="stat-card accent">
          <div className="stat-icon">📱</div>
          <div className="stat-info">
            <span className="stat-label">رصيد المحفظة</span>
            <strong className="stat-value">{formatMoney(wallet)}</strong>
          </div>
        </div>
      </div>

      <div className="section-box">
        <h3>آخر الفواتير</h3>
        <div className="list-container">
          {recent.length === 0 && <p className="empty-msg">لا توجد فواتير بعد</p>}
          {recent.map((inv) => (
            <div className="item" key={inv.id}>
              <div className="item-row">
                <strong>{inv.invoice_number}</strong>
                <span>{formatMoney(inv.total)}</span>
              </div>
              <small>
                {(INVOICE_TYPES[inv.invoice_type] || inv.invoice_type) + ' | ' + (getRow('parties', inv.party_id)?.name || '—') + ' | ' + inv.invoice_date}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
