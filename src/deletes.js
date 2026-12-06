// الحذف ناعم (soft delete): الصف بيفضل في السيرفر بـdeleted=1 عشان الحذف ينتشر لكل الأجهزة.
// كل حذف بيمسح كمان الصفوف اللي التطبيق أنشأها لوحده مع السجل (بنود الفاتورة وحركة الخزنة).
import { list } from './store.js'
import { commit } from './sync.js'

const linkedCash = (sourceType, sourceId) =>
  list('cash_transactions').filter((t) => t.source_type === sourceType && t.source_id === sourceId)

export async function deleteProduct(p) {
  const usedByInvoice = list('invoice_items').some((it) => it.product_id === p.id)
  if (usedByInvoice) return { refused: true }
  await commit([{ table: 'products', id: p.id, op: 'del' }])
  return { count: 1 }
}

export async function deleteParty(p) {
  const usedByInvoice = list('invoices').some((i) => i.party_id === p.id)
  const usedByPayment = list('payments').some((x) => x.party_id === p.id)
  if (usedByInvoice || usedByPayment) return { refused: true }
  await commit([{ table: 'parties', id: p.id, op: 'del' }])
  return { count: 1 }
}

export async function deleteInvoice(inv) {
  const items = list('invoice_items').filter((it) => it.invoice_id === inv.id)
  const txs = linkedCash('invoice', inv.id)
  const changes = [{ table: 'invoices', id: inv.id, op: 'del' }]
  items.forEach((it) => changes.push({ table: 'invoice_items', id: it.id, op: 'del' }))
  txs.forEach((t) => changes.push({ table: 'cash_transactions', id: t.id, op: 'del' }))
  await commit(changes)
  return { count: changes.length, items: items.length, cash: txs.length }
}

export async function deletePayment(p) {
  const txs = linkedCash('payment', p.id)
  const changes = [{ table: 'payments', id: p.id, op: 'del' }]
  txs.forEach((t) => changes.push({ table: 'cash_transactions', id: t.id, op: 'del' }))
  await commit(changes)
  return { count: changes.length }
}

export async function deleteExpense(e) {
  const txs = linkedCash('expense', e.id)
  const changes = [{ table: 'expenses', id: e.id, op: 'del' }]
  txs.forEach((t) => changes.push({ table: 'cash_transactions', id: t.id, op: 'del' }))
  await commit(changes)
  return { count: changes.length }
}

export async function deleteCashTx(t) {
  await commit([{ table: 'cash_transactions', id: t.id, op: 'del' }])
  return { count: 1 }
}
