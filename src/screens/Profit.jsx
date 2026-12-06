import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { list } from '../store.js'
import { formatMoney, formatQty, profitReport, PERIODS } from '../calc.js'

export default function Profit({ hidden }) {
  useStore()
  const [period, setPeriod] = useState('month')
  const r = profitReport({ invoices: list('invoices'), expenses: list('expenses') }, period)
  const periodLabel = (PERIODS.find((p) => p[0] === period) || PERIODS[2])[1]

  return (
    <section id="profit" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>الأرباح</h2>
      </div>

      <div className="filter-tabs period-tabs">
        {PERIODS.map(([v, label]) => (
          <button key={v} className={'filter-btn' + (period === v ? ' active' : '')} onClick={() => setPeriod(v)} type="button">
            {label}
          </button>
        ))}
      </div>

      <div className="cards-grid">
        <div className="stat-card">
          <div className="stat-icon">🧾</div>
          <div className="stat-info">
            <span className="stat-label">المبيعات</span>
            <strong className="stat-value">{formatMoney(r.netSales)}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📦</div>
          <div className="stat-info">
            <span className="stat-label">المشتريات</span>
            <strong className="stat-value">{formatMoney(r.netPurchases)}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📉</div>
          <div className="stat-info">
            <span className="stat-label">المصروفات</span>
            <strong className="stat-value">{formatMoney(r.expenses)}</strong>
          </div>
        </div>
        <div className={'stat-card accent' + (r.net < 0 ? ' loss' : '')}>
          <div className="stat-icon">{r.net < 0 ? '🔻' : '📈'}</div>
          <div className="stat-info">
            <span className="stat-label">صافي الربح</span>
            <strong className="stat-value">{formatMoney(r.net)}</strong>
          </div>
        </div>
        <div className="stat-card accent">
          <div className="stat-icon">％</div>
          <div className="stat-info">
            <span className="stat-label">الهامش</span>
            <strong className="stat-value">{formatMoney(r.margin) + '٪'}</strong>
          </div>
        </div>
      </div>

      <div className="section-box">
        <h3>تفاصيل الفترة: {periodLabel}</h3>
        <div className="profit-rows">
          <div className="profit-row">
            <span>فواتير البيع</span>
            <strong>{formatMoney(r.sales)}</strong>
          </div>
          <div className="profit-row">
            <span>مرتجع بيع (−)</span>
            <strong>{formatMoney(r.saleReturns)}</strong>
          </div>
          <div className="profit-row">
            <span>صافي المبيعات</span>
            <strong>{formatMoney(r.netSales)}</strong>
          </div>
          <div className="profit-row">
            <span>فواتير الشراء</span>
            <strong>{formatMoney(r.purchases)}</strong>
          </div>
          <div className="profit-row">
            <span>مرتجع شراء (−)</span>
            <strong>{formatMoney(r.purchaseReturns)}</strong>
          </div>
          <div className="profit-row">
            <span>صافي المشتريات</span>
            <strong>{formatMoney(r.netPurchases)}</strong>
          </div>
          <div className="profit-row">
            <span>المصروفات</span>
            <strong>{formatMoney(r.expenses)}</strong>
          </div>
          <div className="profit-row">
            <span>صافي الربح</span>
            <strong className={r.net < 0 ? 'stock-neg' : 'stock-line'}>{formatMoney(r.net)}</strong>
          </div>
          <div className="profit-row">
            <span>الهامش من المبيعات</span>
            <strong>{formatMoney(r.margin) + '٪'}</strong>
          </div>
          <div className="profit-row">
            <span>عدد فواتير البيع</span>
            <strong>{formatQty(r.invoices)}</strong>
          </div>
          <div className="profit-row">
            <span>الفترة من</span>
            <strong>{r.from || 'البداية'}</strong>
          </div>
        </div>
      </div>
    </section>
  )
}
