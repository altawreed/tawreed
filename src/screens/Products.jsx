import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc, list } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, formatQty, productStock } from '../calc.js'
import { productChanges } from '../writes.js'
import DeleteButton from '../components/DeleteButton.jsx'
import EditButton from '../components/EditButton.jsx'
import { deleteProduct } from '../deletes.js'

const EMPTY = { name: '', code: '', carton_price: '', unit_price: '', units_per_carton: '12', opening_quantity: '' }

export default function Products({ hidden }) {
  useStore()
  const [f, setF] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const rows = sortedDesc('products')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // المخزون: الافتتاحي + المشتريات − المبيعات (بالكرتونة)
  const items = list('invoice_items')
  const typeOf = {}
  list('invoices').forEach((i) => (typeOf[i.id] = i.invoice_type))
  const stockOf = (p) => productStock(p, items, (id) => typeOf[id])

  function startEdit(p) {
    setEditing(p)
    setF({
      name: p.name || '',
      code: p.code || '',
      carton_price: String(p.carton_price === null || p.carton_price === undefined ? '' : p.carton_price),
      unit_price: String(p.unit_price === null || p.unit_price === undefined ? '' : p.unit_price),
      units_per_carton: String(p.units_per_carton || 12),
      opening_quantity: String(p.opening_quantity === null || p.opening_quantity === undefined ? '' : p.opening_quantity),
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
    if (!name) return setMsg({ text: 'اكتب اسم المنتج', type: 'error' })
    const { changes } = productChanges(f, editing)
    await commit(changes)
    setMsg({ text: editing ? 'تم حفظ التعديل' : 'تم حفظ المنتج بنجاح', type: 'success' })
    setEditing(null)
    setF(EMPTY)
  }

  async function remove(p) {
    const r = await deleteProduct(p)
    if (editing && editing.id === p.id) cancel()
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
        <h3>{editing ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h3>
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
          {editing ? 'حفظ التعديل' : 'حفظ المنتج'}
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>قائمة المنتجات</h3>
        <div className="list-container">
          {rows.length === 0 && <p className="empty-msg">لا توجد منتجات بعد</p>}
          {rows.map((p) => {
            const stock = stockOf(p)
            const upc = Number(p.units_per_carton || 12) || 12
            return (
              <div className="item" key={p.id}>
                <div className="item-row">
                  <strong>{p.name}</strong>
                  {p.code ? <small>كود: {p.code}</small> : null}
                  <div className="item-actions">
                    <EditButton onEdit={() => startEdit(p)} />
                    <DeleteButton onDelete={() => remove(p)} />
                  </div>
                </div>
                <small>
                  {'سعر الكرتونة: ' + formatMoney(p.carton_price) + ' | سعر الوحدة: ' + formatMoney(p.unit_price)}
                </small>
                <small>
                  {'وحدات/كرتونة: ' + upc + ' | رصيد افتتاحي: ' + formatQty(p.opening_quantity)}
                </small>
                <small className={stock < 0 ? 'stock-neg' : 'stock-line'}>
                  {'المخزون الحالي: ' +
                    formatQty(stock) +
                    ' كرتونة = ' +
                    formatQty(stock * upc) +
                    ' قطعة' +
                    (stock < 0 ? ' (أقل من صفر)' : '')}
                </small>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
