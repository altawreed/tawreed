import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc, getRow } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, paymentCashType, today } from '../calc.js'
import { uuid } from '../ids.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deletePayment } from '../deletes.js'

const EMPTY = () => ({ party_id: '', payment_type: 'receipt', amount: '', payment_method: 'cash', payment_date: today(), notes: '' })

export default function Payments({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const parties = sortedDesc('parties')
  const rows = sortedDesc('payments')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save() {
    if (!f.party_id) return setMsg({ text: 'اختر الجهة', type: 'error' })
    const amount = Number(f.amount || 0)
    if (amount <= 0) return setMsg({ text: 'أدخل مبلغ صحيح', type: 'error' })
    const date = f.payment_date || today()
    const pay = {
      id: uuid(),
      party_id: f.party_id,
      payment_type: f.payment_type,
      amount,
      payment_method: f.payment_method,
      payment_date: date,
      notes: f.notes.trim() || null,
      created_at: new Date().toISOString(),
    }
    const tx = {
      id: uuid(),
      transaction_type: paymentCashType(pay.payment_type),
      account_type: pay.payment_method,
      amount,
      transaction_date: date,
      source_type: 'payment',
      source_id: pay.id,
      description: pay.payment_type === 'receipt' ? 'تحصيل من جهة' : 'دفع لجهة',
      created_at: new Date().toISOString(),
    }
    await commit([
      { table: 'payments', id: pay.id, op: 'put', data: pay },
      { table: 'cash_transactions', id: tx.id, op: 'put', data: tx },
    ])
    setMsg({ text: 'تم حفظ الدفعة بنجاح', type: 'success' })
    setF(EMPTY())
  }

  async function remove(p) {
    await deletePayment(p)
    setMsg({ text: 'تم حذف الدفعة وحركة الخزنة', type: 'success' })
  }

  return (
    <section id="payments" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>المدفوعات والتحصيلات</h2>
      </div>

      <div className="form-card">
        <h3>تسجيل دفعة</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>الجهة *</label>
            <select value={f.party_id} onChange={set('party_id')}>
              <option value="">اختر الجهة</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name + ' (' + (p.party_type === 'factory' ? 'مصنع' : 'عميل') + ')'}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>نوع العملية</label>
            <select value={f.payment_type} onChange={set('payment_type')}>
              <option value="receipt">تحصيل (من عميل)</option>
              <option value="payment">دفع (لمصنع)</option>
            </select>
          </div>
          <div className="form-group">
            <label>المبلغ *</label>
            <input type="number" min="0.01" step="0.01" placeholder="0.00" value={f.amount} onChange={set('amount')} />
          </div>
          <div className="form-group">
            <label>طريقة الدفع</label>
            <select value={f.payment_method} onChange={set('payment_method')}>
              <option value="cash">نقدي</option>
              <option value="wallet">محفظة</option>
            </select>
          </div>
          <div className="form-group">
            <label>التاريخ</label>
            <input type="date" value={f.payment_date} onChange={set('payment_date')} />
          </div>
          <div className="form-group">
            <label>ملاحظات</label>
            <input type="text" placeholder="ملاحظات اختيارية" value={f.notes} onChange={set('notes')} />
          </div>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          حفظ الدفعة
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>سجل المدفوعات</h3>
        <div className="list-container">
          {rows.length === 0 && <p className="empty-msg">لا توجد مدفوعات بعد</p>}
          {rows.map((p) => (
            <div className="item" key={p.id}>
              <div className="item-row">
                <strong>{formatMoney(p.amount)}</strong>
                <span className={'badge ' + (p.payment_type === 'receipt' ? 'badge-receipt' : 'badge-payment')}>
                  {p.payment_type === 'receipt' ? 'تحصيل' : 'دفع'}
                </span>
                <DeleteButton onDelete={() => remove(p)} />
              </div>
              <small>
                {'الجهة: ' +
                  (getRow('parties', p.party_id)?.name || '—') +
                  ' | ' +
                  (p.payment_method === 'cash' ? 'نقدي' : 'محفظة') +
                  ' | ' +
                  p.payment_date}
              </small>
              {p.notes ? <small>{p.notes}</small> : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
