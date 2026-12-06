import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, today } from '../calc.js'
import { expenseChanges } from '../writes.js'
import DeleteButton from '../components/DeleteButton.jsx'
import EditButton from '../components/EditButton.jsx'
import { deleteExpense } from '../deletes.js'

const EMPTY = () => ({ expense_name: '', amount: '', payment_method: 'cash', expense_date: today(), notes: '' })

export default function Expenses({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const rows = sortedDesc('expenses')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  function startEdit(e0) {
    setEditing(e0)
    setF({
      expense_name: e0.expense_name || '',
      amount: String(e0.amount === null || e0.amount === undefined ? '' : e0.amount),
      payment_method: e0.payment_method || 'cash',
      expense_date: e0.expense_date || today(),
      notes: e0.notes || '',
    })
    setMsg({ text: '', type: '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancel() {
    setEditing(null)
    setF(EMPTY())
    setMsg({ text: '', type: '' })
  }

  async function save() {
    const name = f.expense_name.trim()
    if (!name) return setMsg({ text: 'اكتب اسم المصروف', type: 'error' })
    if (Number(f.amount || 0) <= 0) return setMsg({ text: 'أدخل مبلغ صحيح', type: 'error' })
    const { changes } = expenseChanges(f, editing)
    await commit(changes)
    setMsg({ text: editing ? 'تم حفظ التعديل' : 'تم حفظ المصروف بنجاح', type: 'success' })
    setEditing(null)
    setF(EMPTY())
  }

  async function remove(e0) {
    await deleteExpense(e0)
    if (editing && editing.id === e0.id) cancel()
    setMsg({ text: 'تم حذف المصروف وحركة الخزنة', type: 'success' })
  }

  return (
    <section id="expenses" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>المصروفات</h2>
      </div>

      <div className="form-card">
        <h3>{editing ? 'تعديل المصروف' : 'تسجيل مصروف'}</h3>
        {editing ? (
          <div className="edit-bar">
            <span>بتعدّل: {editing.expense_name}</span>
            <button className="btn btn-sm btn-secondary" onClick={cancel} type="button">
              إلغاء التعديل
            </button>
          </div>
        ) : null}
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
          {editing ? 'حفظ التعديل' : 'حفظ المصروف'}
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
                <div className="item-actions">
                  <EditButton onEdit={() => startEdit(e)} />
                  <DeleteButton onDelete={() => remove(e)} />
                </div>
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
