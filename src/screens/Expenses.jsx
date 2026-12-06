import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, today } from '../calc.js'
import { uuid } from '../ids.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deleteExpense } from '../deletes.js'

const EMPTY = () => ({ expense_name: '', amount: '', payment_method: 'cash', expense_date: today(), notes: '' })

export default function Expenses({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const rows = sortedDesc('expenses')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save() {
    const name = f.expense_name.trim()
    if (!name) return setMsg({ text: 'اكتب اسم المصروف', type: 'error' })
    const amount = Number(f.amount || 0)
    if (amount <= 0) return setMsg({ text: 'أدخل مبلغ صحيح', type: 'error' })
    const date = f.expense_date || today()
    const exp = {
      id: uuid(),
      expense_name: name,
      amount,
      payment_method: f.payment_method,
      expense_date: date,
      notes: f.notes.trim() || null,
      created_at: new Date().toISOString(),
    }
    const tx = {
      id: uuid(),
      transaction_type: 'expense',
      account_type: exp.payment_method,
      amount,
      transaction_date: date,
      source_type: 'expense',
      source_id: exp.id,
      description: name,
      created_at: new Date().toISOString(),
    }
    await commit([
      { table: 'expenses', id: exp.id, op: 'put', data: exp },
      { table: 'cash_transactions', id: tx.id, op: 'put', data: tx },
    ])
    setMsg({ text: 'تم حفظ المصروف بنجاح', type: 'success' })
    setF(EMPTY())
  }

  async function remove(e) {
    await deleteExpense(e)
    setMsg({ text: 'تم حذف المصروف وحركة الخزنة', type: 'success' })
  }

  return (
    <section id="expenses" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>المصروفات</h2>
      </div>

      <div className="form-card">
        <h3>تسجيل مصروف</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>اسم المصروف *</label>
            <input type="text" placeholder="مثال: إيجار / نقل / كهرباء" value={f.expense_name} onChange={set('expense_name')} />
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
            <input type="date" value={f.expense_date} onChange={set('expense_date')} />
          </div>
          <div className="form-group full-width">
            <label>ملاحظات</label>
            <input type="text" placeholder="ملاحظات اختيارية" value={f.notes} onChange={set('notes')} />
          </div>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          حفظ المصروف
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>سجل المصروفات</h3>
        <div className="list-container">
          {rows.length === 0 && <p className="empty-msg">لا توجد مصروفات بعد</p>}
          {rows.map((e) => (
            <div className="item" key={e.id}>
              <div className="item-row">
                <strong>{e.expense_name}</strong>
                <strong style={{ color: 'var(--danger)' }}>{formatMoney(e.amount)}</strong>
                <DeleteButton onDelete={() => remove(e)} />
              </div>
              <small>{(e.payment_method === 'cash' ? 'نقدي' : 'محفظة') + ' | ' + e.expense_date}</small>
              {e.notes ? <small>{e.notes}</small> : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
