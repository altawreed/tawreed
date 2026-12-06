import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney } from '../calc.js'
import { uuid } from '../ids.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deleteProduct } from '../deletes.js'

const EMPTY = { name: '', code: '', carton_price: '', unit_price: '', units_per_carton: '12', opening_quantity: '' }

export default function Products({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const rows = sortedDesc('products')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save() {
    const name = f.name.trim()
    if (!name) return setMsg({ text: 'اكتب اسم المنتج', type: 'error' })
    const row = {
      id: uuid(),
      name,
      code: f.code.trim() || null,
      carton_price: Number(f.carton_price || 0),
      unit_price: Number(f.unit_price || 0),
      units_per_carton: Number(f.units_per_carton || 12),
      opening_quantity: Number(f.opening_quantity || 0),
      created_at: new Date().toISOString(),
    }
    await commit([{ table: 'products', id: row.id, op: 'put', data: row }])
    setMsg({ text: 'تم حفظ المنتج بنجاح', type: 'success' })
    setF(EMPTY)
  }

  async function remove(p) {
    const r = await deleteProduct(p)
    setMsg(
      r && r.refused
        ? { text: 'مش ممكن تحذف صنف داخل في فاتورة', type: 'error' }
        : { text: 'تم حذف المنتج', type: 'success' }
    )
  }

  return (
    <section id="products" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>المنتجات</h2>
      </div>

      <div className="form-card">
        <h3>إضافة منتج جديد</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>اسم المنتج *</label>
            <input type="text" placeholder="مثال: مياه معدنية" value={f.name} onChange={set('name')} />
          </div>
          <div className="form-group">
            <label>كود المنتج</label>
            <input type="text" placeholder="مثال: PRD-001" value={f.code} onChange={set('code')} />
          </div>
          <div className="form-group">
            <label>سعر الكرتونة</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={f.carton_price} onChange={set('carton_price')} />
          </div>
          <div className="form-group">
            <label>سعر الوحدة</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={f.unit_price} onChange={set('unit_price')} />
          </div>
          <div className="form-group">
            <label>عدد الوحدات في الكرتونة</label>
            <input type="number" min="1" placeholder="12" value={f.units_per_carton} onChange={set('units_per_carton')} />
          </div>
          <div className="form-group">
            <label>الرصيد الافتتاحي (بالكرتونة)</label>
            <input type="number" min="0" step="0.001" placeholder="0" value={f.opening_quantity} onChange={set('opening_quantity')} />
          </div>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          حفظ المنتج
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>قائمة المنتجات</h3>
        <div className="list-container">
          {rows.length === 0 && <p className="empty-msg">لا توجد منتجات بعد</p>}
          {rows.map((p) => (
            <div className="item" key={p.id}>
              <div className="item-row">
                <strong>{p.name}</strong>
                {p.code ? <small>كود: {p.code}</small> : null}
                <DeleteButton onDelete={() => remove(p)} />
              </div>
              <small>
                {'سعر الكرتونة: ' + formatMoney(p.carton_price) + ' | سعر الوحدة: ' + formatMoney(p.unit_price)}
              </small>
              <small>
                {'وحدات/كرتونة: ' + (p.units_per_carton || 12) + ' | رصيد افتتاحي: ' + (p.opening_quantity || 0)}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
