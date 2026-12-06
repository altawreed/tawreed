// كل كتابة سجل (إضافة أو تعديل) بتتبني هنا: بنرجّع تغييرات كاملة للسجل
// + الصفوف المرتبطة بيه (بنود الفاتورة وحركة الخزنة) عشان الحسابات تتظبط لوحدها.
import { list } from './store.js'
import { uuid } from './ids.js'
import { cartonEquivalent, invoiceTotals, invoiceCashType, paymentCashType, today } from './calc.js'

const nowISO = () => new Date().toISOString()

const linkedCash = (sourceType, sourceId) =>
  list('cash_transactions').filter((t) => t.source_type === sourceType && t.source_id === sourceId)

// حركة خزنة واحدة لكل سجل. التعديل بيحدّث نفس الصف (بنفس الـid) عشان ميتكررش،
// ولو المبلغ بقى صفر بنشيل الحركة، وبنشيل أي حركة زيادة قديمة.
function reconcileCash(changes, c) {
  const existing = linkedCash(c.sourceType, c.sourceId)
  if (Number(c.amount) > 0) {
    const keep = existing[0]
    const tx = {
      id: keep ? keep.id : uuid(),
      transaction_type: c.type,
      account_type: c.account,
      amount: Number(c.amount),
      transaction_date: c.date,
      source_type: c.sourceType,
      source_id: c.sourceId,
      description: c.description,
      created_at: keep ? keep.created_at : c.createdAt,
    }
    changes.push({ table: 'cash_transactions', id: tx.id, op: 'put', data: tx })
    existing.slice(1).forEach((t) => changes.push({ table: 'cash_transactions', id: t.id, op: 'del' }))
  } else {
    existing.forEach((t) => changes.push({ table: 'cash_transactions', id: t.id, op: 'del' }))
  }
}

export function productChanges(f, editing) {
  const row = {
    id: editing ? editing.id : uuid(),
    name: String(f.name || '').trim(),
    code: String(f.code || '').trim() || null,
    carton_price: Number(f.carton_price || 0),
    unit_price: Number(f.unit_price || 0),
    units_per_carton: Number(f.units_per_carton || 12),
    opening_quantity: Number(f.opening_quantity || 0),
    created_at: editing && editing.created_at ? editing.created_at : nowISO(),
  }
  return { changes: [{ table: 'products', id: row.id, op: 'put', data: row }], row }
}

export function partyChanges(f, editing) {
  const row = {
    id: editing ? editing.id : uuid(),
    name: String(f.name || '').trim(),
    party_type: f.party_type,
    phone: String(f.phone || '').trim() || null,
    address: String(f.address || '').trim() || null,
    opening_balance: Number(f.opening_balance || 0),
    balance_type: f.balance_type,
    created_at: editing && editing.created_at ? editing.created_at : nowISO(),
  }
  return { changes: [{ table: 'parties', id: row.id, op: 'put', data: row }], row }
}

export function invoiceChanges(head, rows, products, editing) {
  const createdAt = editing && editing.created_at ? editing.created_at : nowISO()
  const invId = editing ? editing.id : uuid()
  const number = String(head.invoice_number || '').trim()

  const items = (rows || []).map((r) => {
    const p = (products || []).find((x) => x.id === r.product_id)
    const qty = Number(r.quantity || 0)
    const price = Number(r.unit_price || 0)
    return {
      id: r.id || uuid(),
      invoice_id: invId,
      product_id: r.product_id,
      quantity: qty,
      unit_type: r.unit_type,
      unit_price: price,
      carton_equivalent: cartonEquivalent(qty, r.unit_type, p ? p.units_per_carton : 12),
      total: qty * price,
      cost_price: Number(r.cost_price || 0),
    }
  })

  const totals = invoiceTotals(items, head.discount)
  const inv = {
    id: invId,
    invoice_number: number,
    invoice_type: head.invoice_type,
    party_id: head.party_id || null,
    invoice_date: head.invoice_date || today(),
    subtotal: totals.subtotal,
    discount: Number(head.discount || 0),
    total: totals.total,
    paid: Number(head.paid || 0),
    notes: String(head.notes || '').trim() || null,
    created_at: createdAt,
  }

  const changes = [{ table: 'invoices', id: invId, op: 'put', data: inv }]

  // البنود اللي اتشالت من الفورم وقت التعديل بتتحذف من نفس الفاتورة بس
  const keep = new Set(items.map((it) => it.id))
  if (editing) {
    list('invoice_items')
      .filter((it) => it.invoice_id === invId && !keep.has(it.id))
      .forEach((it) => changes.push({ table: 'invoice_items', id: it.id, op: 'del' }))
  }
  items.forEach((it) => changes.push({ table: 'invoice_items', id: it.id, op: 'put', data: it }))

  reconcileCash(changes, {
    sourceType: 'invoice',
    sourceId: invId,
    type: invoiceCashType(inv.invoice_type),
    account: 'cash',
    amount: inv.paid,
    date: inv.invoice_date,
    description: 'دفعة على فاتورة ' + number,
    createdAt,
  })

  return { changes, row: inv }
}

export function paymentChanges(f, editing) {
  const createdAt = editing && editing.created_at ? editing.created_at : nowISO()
  const id = editing ? editing.id : uuid()
  const pay = {
    id,
    party_id: f.party_id,
    payment_type: f.payment_type,
    amount: Number(f.amount || 0),
    payment_method: f.payment_method,
    payment_date: f.payment_date || today(),
    notes: String(f.notes || '').trim() || null,
    created_at: createdAt,
  }
  const changes = [{ table: 'payments', id, op: 'put', data: pay }]
  reconcileCash(changes, {
    sourceType: 'payment',
    sourceId: id,
    type: paymentCashType(pay.payment_type),
    account: pay.payment_method,
    amount: pay.amount,
    date: pay.payment_date,
    description: pay.payment_type === 'receipt' ? 'تحصيل من جهة' : 'دفع لجهة',
    createdAt,
  })
  return { changes, row: pay }
}

export function expenseChanges(f, editing) {
  const createdAt = editing && editing.created_at ? editing.created_at : nowISO()
  const id = editing ? editing.id : uuid()
  const name = String(f.expense_name || '').trim()
  const exp = {
    id,
    expense_name: name,
    amount: Number(f.amount || 0),
    payment_method: f.payment_method,
    expense_date: f.expense_date || today(),
    notes: String(f.notes || '').trim() || null,
    created_at: createdAt,
  }
  const changes = [{ table: 'expenses', id, op: 'put', data: exp }]
  reconcileCash(changes, {
    sourceType: 'expense',
    sourceId: id,
    type: 'expense',
    account: exp.payment_method,
    amount: exp.amount,
    date: exp.expense_date,
    description: name,
    createdAt,
  })
  return { changes, row: exp }
}
