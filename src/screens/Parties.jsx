import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc, list } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, partyBalance, balanceLabel } from '../calc.js'
import { partyChanges } from '../writes.js'
import DeleteButton from '../components/DeleteButton.jsx'
import EditButton from '../components/EditButton.jsx'
import { deleteParty } from '../deletes.js'

const EMPTY = { name: '', party_type: 'customer', phone: '', address: '', opening_balance: '', balance_type: 'debit' }

export default function Parties({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [filter, setFilter] = useState('all')
  const [msg, setMsg] = useState({ text: '', type: '' })
  const all = sortedDesc('parties')
  const rows = filter === 'all' ? all : all.filter((p) => p.party_type === filter)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // الرصيد = الافتتاحي + الفواتير − الدفعات
  const invoices = list('invoices')
  const payments = list('payments')
  const balOf = (p) => partyBalance(p, invoices, payments)

  function startEdit(p) {
    setEditing(p)
    setF({
      name: p.name || '',
      party_type: p.party_type || 'customer',
      phone: p.phone || '',
      address: p.address || '',
      opening_balance: String(p.opening_balance === null || p.opening_balance === undefined ? '' : p.opening_balance),
      balance_type: p.balance_type || 'debit',
    })
    setMsg({ text: '', type: '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancel() {
    setEditing(null)
    setF(EMPTY)
    setMsg({ text: '', type: '' })
  }

  async function save() {
    const name = f.name.trim()
    if (!name) return setMsg({ text: 'اكتب اسم الجهة', type: 'error' })
    const { changes } = partyChanges(f, editing)
    await commit(changes)
    setMsg({ text: editing ? 'تم حفظ التعديل' : 'تم حفظ الجهة بنجاح', type: 'success' })
    setEditing(null)
    setF(EMPTY)
  }

  async function remove(p) {
    const r = await deleteParty(p)
    if (editing && editing.id === p.id) cancel()
    setMsg(
      r && r.refused
        ? { text: 'مش ممكن تحذف جهة عليها فواتير أو دفعات', type: 'error' }
        : { text: 'تم حذف الجهة', type: 'success' }
    )
  }

  return (
    <section id="parties" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>المصانع والعملاء</h2>
      </div>

      <div className="form-card">
        <h3>{editing ? 'تعديل الجهة' : 'إضافة جهة جديدة'}</h3>
        {editing ? (
          <div className="edit-bar">
            <span>بتعدّل: {editing.name}</span>
            <button className="btn btn-sm btn-secondary" onClick={cancel} type="button">
              إلغاء التعديل
            </button>
          </div>
        ) : null}
        <div className="form-grid">
          <div className="form-group">
            <label>اسم الجهة *</label>
            <input type="text" placeholder="اسم المصنع أو العميل" value={f.name} onChange={set('name')} />
          </div>
          <div className="form-group">
            <label>النوع</label>
            <select value={f.party_type} onChange={set('party_type')}>
              <option value="customer">عميل</option>
              <option value="factory">مصنع</option>
            </select>
          </div>
          <div className="form-group">
            <label>رقم الهاتف</label>
            <input type="text" placeholder="01xxxxxxxxx" value={f.phone} onChange={set('phone')} />
          </div>
          <div className="form-group">
            <label>العنوان</label>
            <input type="text" placeholder="العنوان" value={f.address} onChange={set('address')} />
          </div>
          <div className="form-group">
            <label>الرصيد الافتتاحي</label>
            <input type="number" step="0.01" min="0" placeholder="0.00" value={f.opening_balance} onChange={set('opening_balance')} />
          </div>
          <div className="form-group">
            <label>نوع الرصيد</label>
            <select value={f.balance_type} onChange={set('balance_type')}>
              <option value="debit">مدين (عليه)</option>
              <option value="credit">دائن (له)</option>
            </select>
          </div>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          {editing ? 'حفظ التعديل' : 'حفظ الجهة'}
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <div className="filter-tabs">
          {[
            ['all', 'الكل'],
            ['customer', 'عملاء'],
            ['factory', 'مصانع'],
          ].map(([v, label]) => (
            <button key={v} className={'filter-btn' + (filter === v ? ' active' : '')} onClick={() => setFilter(v)} type="button">
              {label}
            </button>
          ))}
        </div>
        <div className="list-container">
          {rows.length === 0 && <p className="empty-msg">لا توجد جهات بعد</p>}
          {rows.map((p) => {
            const bal = balOf(p)
            const label = balanceLabel(bal)
            return (
              <div className="item" key={p.id}>
                <div className="item-row">
                  <strong>{p.name}</strong>
                  <span className={'badge ' + (p.party_type === 'factory' ? 'badge-factory' : 'badge-customer')}>
                    {p.party_type === 'factory' ? 'مصنع' : 'عميل'}
                  </span>
                  <div className="item-actions">
                    <EditButton onEdit={() => startEdit(p)} />
                    <DeleteButton onDelete={() => remove(p)} />
                  </div>
                </div>
                <small>{(p.phone || 'لا يوجد هاتف') + (p.address ? ' | ' + p.address : '')}</small>
                <small className={bal > 0 ? 'bal-debit' : bal < 0 ? 'bal-credit' : ''}>
                  {'الرصيد: ' + formatMoney(Math.abs(bal)) + ' (' + label + ')'}
                </small>
                <small>
                  {'رصيد افتتاحي: ' + formatMoney(p.opening_balance) + ' (' + (p.balance_type === 'debit' ? 'مدين' : 'دائن') + ')'}
                </small>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
