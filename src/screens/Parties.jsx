import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney } from '../calc.js'
import { uuid } from '../ids.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deleteParty } from '../deletes.js'

const EMPTY = { name: '', party_type: 'customer', phone: '', address: '', opening_balance: '', balance_type: 'debit' }

export default function Parties({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [filter, setFilter] = useState('all')
  const [msg, setMsg] = useState({ text: '', type: '' })
  const all = sortedDesc('parties')
  const rows = filter === 'all' ? all : all.filter((p) => p.party_type === filter)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save() {
    const name = f.name.trim()
    if (!name) return setMsg({ text: 'اكتب اسم الجهة', type: 'error' })
    const row = {
      id: uuid(),
      name,
      party_type: f.party_type,
      phone: f.phone.trim() || null,
      address: f.address.trim() || null,
      opening_balance: Number(f.opening_balance || 0),
      balance_type: f.balance_type,
      created_at: new Date().toISOString(),
    }
    await commit([{ table: 'parties', id: row.id, op: 'put', data: row }])
    setMsg({ text: 'تم حفظ الجهة بنجاح', type: 'success' })
    setF(EMPTY)
  }

  async function remove(p) {
    const r = await deleteParty(p)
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
        <h3>إضافة جهة جديدة</h3>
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
          حفظ الجهة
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
          {rows.map((p) => (
            <div className="item" key={p.id}>
              <div className="item-row">
                <strong>{p.name}</strong>
                <span className={'badge ' + (p.party_type === 'factory' ? 'badge-factory' : 'badge-customer')}>
                  {p.party_type === 'factory' ? 'مصنع' : 'عميل'}
                </span>
                <DeleteButton onDelete={() => remove(p)} />
              </div>
              <small>
                {(p.phone || 'لا يوجد هاتف') + (p.address ? ' | ' + p.address : '')}
              </small>
              <small>
                {'رصيد افتتاحي: ' + formatMoney(p.opening_balance) + ' (' + (p.balance_type === 'debit' ? 'مدين' : 'دائن') + ')'}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
