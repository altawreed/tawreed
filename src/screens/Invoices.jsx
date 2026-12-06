import React, { useState } from 'react'
import { useStore } from '../useStore.js'
import { sortedDesc, list, getRow } from '../store.js'
import { commit } from '../sync.js'
import { formatMoney, invoiceTotals, cartonEquivalent, invoiceCashType, today, INVOICE_TYPES } from '../calc.js'
import { uuid } from '../ids.js'
import DeleteButton from '../components/DeleteButton.jsx'
import { deleteInvoice } from '../deletes.js'

const blankItem = () => ({ key: uuid(), product_id: '', quantity: '1', unit_type: 'carton', unit_price: '' })
const EMPTY_HEAD = () => ({
  invoice_number: '',
  invoice_type: 'purchase',
  party_id: '',
  invoice_date: today(),
  discount: '0',
  paid: '0',
  notes: '',
})

export default function Invoices({ hidden }) {
  useStore()
  const [head, setHead] = useState(EMPTY_HEAD)
  const [items, setItems] = useState([blankItem()])
  const [msg, setMsg] = useState({ text: '', type: '' })

  const products = sortedDesc('products')
  const parties = sortedDesc('parties')
  const invoices = sortedDesc('invoices')
  const set = (k) => (e) => setHead({ ...head, [k]: e.target.value })

  const totals = invoiceTotals(items, head.discount)

  function setItem(key, patch) {
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function pickProduct(key, productId) {
    const p = products.find((x) => x.id === productId)
    setItems((rows) =>
      rows.map((r) => {
        if (r.key !== key) return r
        const unit = r.unit_type
        const price = p ? (unit === 'carton' ? p.carton_price : p.unit_price) : ''
        return { ...r, product_id: productId, unit_price: price === undefined || price === null ? '' : String(price) }
      })
    )
  }

  function pickUnit(key, unit) {
    const row = items.find((r) => r.key === key)
    const p = row ? products.find((x) => x.id === row.product_id) : null
    const price = p ? (unit === 'carton' ? p.carton_price : p.unit_price) : null
    setItem(key, { unit_type: unit, ...(price === null || price === undefined ? {} : { unit_price: String(price) }) })
  }

  async function save() {
    const number = head.invoice_number.trim()
    if (!number) return setMsg({ text: 'اكتب رقم الفاتورة', type: 'error' })
    if (items.length === 0) return setMsg({ text: 'أضف بند واحد على الأقل', type: 'error' })

    const built = []
    for (const row of items) {
      const qty = Number(row.quantity || 0)
      const price = Number(row.unit_price || 0)
      if (!row.product_id || qty <= 0) return setMsg({ text: 'تأكد من اختيار المنتج والكمية في كل بند', type: 'error' })
      const p = products.find((x) => x.id === row.product_id)
      built.push({
        id: uuid(),
        product_id: row.product_id,
        quantity: qty,
        unit_type: row.unit_type,
        unit_price: price,
        carton_equivalent: cartonEquivalent(qty, row.unit_type, p ? p.units_per_carton : 12),
        total: qty * price,
        cost_price: 0,
      })
    }

    const invoiceDate = head.invoice_date || today()
    const discount = Number(head.discount || 0)
    const paid = Number(head.paid || 0)
    const inv = {
      id: uuid(),
      invoice_number: number,
      invoice_type: head.invoice_type,
      party_id: head.party_id || null,
      invoice_date: invoiceDate,
      subtotal: totals.subtotal,
      discount,
      total: totals.total,
      paid,
      notes: head.notes.trim() || null,
      created_at: new Date().toISOString(),
    }

    const changes = [{ table: 'invoices', id: inv.id, op: 'put', data: inv }]
    for (const it of built) changes.push({ table: 'invoice_items', id: it.id, op: 'put', data: { ...it, invoice_id: inv.id } })
    // حركة خزنة لو فيه مبلغ مدفوع (زي الأصل: الحساب النقدي دايمًا)
    if (paid > 0) {
      const tx = {
        id: uuid(),
        transaction_type: invoiceCashType(inv.invoice_type),
        account_type: 'cash',
        amount: paid,
        transaction_date: invoiceDate,
        source_type: 'invoice',
        source_id: inv.id,
        description: 'دفعة على فاتورة ' + number,
        created_at: new Date().toISOString(),
      }
      changes.push({ table: 'cash_transactions', id: tx.id, op: 'put', data: tx })
    }

    await commit(changes)
    setMsg({ text: 'تم حفظ الفاتورة بنجاح', type: 'success' })
    setHead(EMPTY_HEAD())
    setItems([blankItem()])
  }

  async function remove(inv) {
    const r = await deleteInvoice(inv)
    setMsg({ text: 'تم حذف الفاتورة وبنودها' + (r.cash ? ' وحركة الخزنة' : ''), type: 'success' })
  }

  return (
    <section id="invoices" className={'page' + (hidden ? ' hidden' : '')}>
      <div className="page-header">
        <h2>الفواتير</h2>
      </div>

      <div className="form-card">
        <h3>إنشاء فاتورة جديدة</h3>
        <div className="form-grid">
          <div className="form-group">
            <label>رقم الفاتورة *</label>
            <input type="text" placeholder="INV-001" value={head.invoice_number} onChange={set('invoice_number')} />
          </div>
          <div className="form-group">
            <label>نوع الفاتورة</label>
            <select value={head.invoice_type} onChange={set('invoice_type')}>
              <option value="purchase">شراء</option>
              <option value="sale">بيع</option>
              <option value="purchase_return">مرتجع شراء</option>
              <option value="sale_return">مرتجع بيع</option>
            </select>
          </div>
          <div className="form-group">
            <label>الجهة</label>
            <select value={head.party_id} onChange={set('party_id')}>
              <option value="">اختر الجهة</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name + ' (' + (p.party_type === 'factory' ? 'مصنع' : 'عميل') + ')'}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>تاريخ الفاتورة</label>
            <input type="date" value={head.invoice_date} onChange={set('invoice_date')} />
          </div>
          <div className="form-group">
            <label>الخصم</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={head.discount} onChange={set('discount')} />
          </div>
          <div className="form-group">
            <label>المدفوع</label>
            <input type="number" min="0" step="0.01" placeholder="0.00" value={head.paid} onChange={set('paid')} />
          </div>
        </div>

        <div className="invoice-items-section">
          <h4>بنود الفاتورة</h4>
          <div>
            {items.map((row) => (
              <div className="invoice-item-row" key={row.key}>
                <select className="item-product" value={row.product_id} onChange={(e) => pickProduct(row.key, e.target.value)}>
                  <option value="">اختر منتج</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  className="item-qty"
                  min="0.001"
                  step="0.001"
                  placeholder="الكمية"
                  value={row.quantity}
                  onChange={(e) => setItem(row.key, { quantity: e.target.value })}
                />
                <select className="item-unit" value={row.unit_type} onChange={(e) => pickUnit(row.key, e.target.value)}>
                  <option value="carton">كرتونة</option>
                  <option value="piece">قطعة</option>
                </select>
                <input
                  type="number"
                  className="item-price"
                  min="0"
                  step="0.01"
                  placeholder="السعر"
                  value={row.unit_price}
                  onChange={(e) => setItem(row.key, { unit_price: e.target.value })}
                />
                <button
                  type="button"
                  className="btn-remove"
                  onClick={() => setItems((rows) => rows.filter((r) => r.key !== row.key))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button className="btn btn-sm btn-secondary" onClick={() => setItems((rows) => [...rows, blankItem()])} type="button">
            + إضافة بند
          </button>
        </div>

        <div className="invoice-totals">
          <div>
            الإجمالي الفرعي: <strong>{formatMoney(totals.subtotal)}</strong>
          </div>
          <div>
            الإجمالي النهائي: <strong>{formatMoney(totals.total)}</strong>
          </div>
        </div>

        <div className="form-group">
          <label>ملاحظات</label>
          <textarea rows="2" placeholder="ملاحظات اختيارية" value={head.notes} onChange={set('notes')} />
        </div>

        <button className="btn btn-primary" onClick={save} type="button">
          حفظ الفاتورة
        </button>
        <p className={'message ' + msg.type}>{msg.text}</p>
      </div>

      <div className="section-box">
        <h3>قائمة الفواتير</h3>
        <div className="list-container">
          {invoices.length === 0 && <p className="empty-msg">لا توجد فواتير بعد</p>}
          {invoices.map((inv) => (
            <div className="item" key={inv.id}>
              <div className="item-row">
                <strong>{inv.invoice_number}</strong>
                <span className={'badge ' + (String(inv.invoice_type).includes('sale') ? 'badge-sale' : 'badge-purchase')}>
                  {INVOICE_TYPES[inv.invoice_type] || inv.invoice_type}
                </span>
                <DeleteButton onDelete={() => remove(inv)} />
              </div>
              <small>
                {'الجهة: ' + (getRow('parties', inv.party_id)?.name || '—') + ' | التاريخ: ' + inv.invoice_date}
              </small>
              <small>
                {'الإجمالي: ' +
                  formatMoney(inv.total) +
                  ' | المدفوع: ' +
                  formatMoney(inv.paid) +
                  ' | المتبقي: ' +
                  formatMoney(Number(inv.total || 0) - Number(inv.paid || 0))}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
