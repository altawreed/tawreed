import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { list, sortedDesc, getRow } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, accountBalance } from '../calc.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deleteCashTx } from '../deletes.js'

const opening = (acc) => Number(getRow('opening_balances', acc)?.amount || 0)

export default function Cash({ hidden }) {
  useStore()
  const txs = list('cash_transactions')
  const cash = accountBalance(opening('cash'), txs, 'cash')
  const wallet = accountBalance(opening('wallet'), txs, 'wallet')
  const recent = sortedDesc('cash_transactions').slice(0, 50)

  // القيم بتتقرا من المخزن وقت العرض، عشان لو الشاشة اترسمت قبل ما البيانات توصل
  // ما نكتبش صفر فوق الرصيد المحفوظ.
  const cashStored = String(opening('cash') || '')
  const walletStored = String(opening('wallet') || '')
  const [edit, setEdit] = useState(null)
  const cashVal = edit ? edit.cash : cashStored
  const walletVal = edit ? edit.wallet : walletStored
  const [msg, setMsg] = useState({ text: '', type: '' })

  const setField = (k) => (e) =>
    setEdit((prev) => ({ cash: cashStored, wallet: walletStored, ...(prev || {}), [k]: e.target.value }))

  async function save() {
    const now = new Date().toISOString()
    await commit([
      { table: 'opening_balances', id: 'cash', op: 'put', data: { id: 'cash', account_type: 'cash', amount: Number(cashVal || 0), created_at: now } },
      { table: 'opening_balances', id: 'wallet', op: 'put', data: { id: 'wallet', account_type: 'wallet', amount: Number(walletVal || 0), created_at: now } },
    ])
    setEdit(null)
    setMsg({ text: 'تم حفظ الأرصدة الافتتاحية', type: 'success' })
  }

  async function removeTx(t) {
    await deleteCashTx(t)
    setMsg({ text: 'تم حذف الحركة', type: 'success' })
  }

  return (
    <section id="cash" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>الخزنة والمحفظة</h2>
      </div>

      <div className="cards-grid">
        <div className="stat-card accent large">
          <div className="stat-icon">💵</div>
          <div className="stat-info">
            <span className="stat-label">رصيد الخزنة (نقدي)</span>
            <strong className="stat-value">{formatMoney(cash)}</strong>
          </div>
        </div>
        <div className="stat-card accent large">
          <div className="stat-icon">📱</div>
          <div className="stat-info">
            <span className="stat-label">رصيد المحفظة</span>
            <strong className="stat-value">{formatMoney(wallet)}</strong>
          </div>
        </div>
      </div>

      <div className="form-card">
        <h3>تعيين الرصيد الافتتاحي</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>رصيد الخزنة الافتتاحي</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={cashVal} onChange={setField('cash')} />
          </div>
          <div className="form-group">
            <label>رصيد المحفظة الافتتاحي</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={walletVal} onChange={setField('wallet')} />
          </div>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          حفظ الأرصدة الافتتاحية
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>حركة الخزنة والمحفظة</h3>
        <div className="list-container">
          {recent.length === 0 && <p className="empty-msg">لا توجد حركات بعد</p>}
          {recent.map((t) => (
            <div className="item" key={t.id}>
              <div className="item-row">
                <strong>{t.description || '—'}</strong>
                <span className={'badge ' + (t.transaction_type === 'income' ? 'badge-receipt' : 'badge-payment')}>
                  {t.transaction_type === 'income' ? 'وارد' : 'صادر'}
                </span>
                <DeleteButton onDelete={() => removeTx(t)} />
              </div>
              <small>
                {(t.account_type === 'cash' ? 'خزنة' : 'محفظة') + ' | ' + formatMoney(t.amount) + ' | ' + t.transaction_date}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
