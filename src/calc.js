// نفس حسابات الملف الأصلي، مستخرجة في دوال خالصة عشان تتختبر لوحدها.
export const today = () => new Date().toISOString().slice(0, 10)

export function formatMoney(n) {
  return Number(n || 0).toLocaleString('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export const lineTotal = (qty, price) => Number(qty || 0) * Number(price || 0)

// الإجمالي الفرعي = مجموع البنود، والنهائي = الفرعي - الخصم (مش أقل من صفر)
export function invoiceTotals(items, discount) {
  const subtotal = (items || []).reduce((s, it) => s + lineTotal(it.quantity, it.unit_price), 0)
  return { subtotal, total: Math.max(0, subtotal - Number(discount || 0)) }
}

// مكافئ الكرتونة: كرتونة = الكمية، قطعة = الكمية / عدد الوحدات في الكرتونة
export function cartonEquivalent(qty, unitType, unitsPerCarton) {
  const upc = Number(unitsPerCarton || 12) || 12
  const q = Number(qty || 0)
  return unitType === 'carton' ? q : q / upc
}

// الفاتورة بتزوّد الخزنة لو بيع أو مرتجع شراء، وبتخصم لو شراء أو مرتجع بيع
export const invoiceCashType = (invoiceType) =>
  invoiceType === 'sale' || invoiceType === 'purchase_return' ? 'income' : 'expense'

export const paymentCashType = (paymentType) => (paymentType === 'receipt' ? 'income' : 'expense')

// رصيد الحساب = الافتتاحي + الوارد - الصادر
export function accountBalance(opening, txs, accountType) {
  let balance = Number(opening || 0)
  for (const t of txs || []) {
    if (accountType && t.account_type !== accountType) continue
    if (t.transaction_type === 'income') balance += Number(t.amount || 0)
    else balance -= Number(t.amount || 0)
  }
  return balance
}

export const INVOICE_TYPES = {
  purchase: 'شراء',
  sale: 'بيع',
  purchase_return: 'مرتجع شراء',
  sale_return: 'مرتجع بيع',
}
