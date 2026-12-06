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

/* ---------- رصيد الجهة ---------- */

export const formatQty = (n) =>
  Number(n || 0).toLocaleString('ar-EG', { maximumFractionDigits: 3 })

// إشارة الفاتورة على رصيد الجهة: موجب = بتزوّد اللي عليه (مدين لنا)
export const PARTY_SIGN = { sale: 1, purchase: -1, sale_return: -1, purchase_return: 1 }

// رصيد الجهة = الافتتاحي + الفواتير − الدفعات.
// موجب = عليه (مدين لنا)، سالب = له (دائن).
export function partyBalance(party, invoices, payments) {
  if (!party) return 0
  const opening = Number(party.opening_balance || 0)
  let b = party.balance_type === 'credit' ? -opening : opening
  for (const inv of invoices || []) {
    if (String(inv.party_id) !== String(party.id)) continue
    const sign = PARTY_SIGN[inv.invoice_type] || 0
    // المدفوع على الفاتورة نفسها بيقلّل اللي عليها، مش بيتحسب مرتين
    b += sign * (Number(inv.total || 0) - Number(inv.paid || 0))
  }
  for (const p of payments || []) {
    if (String(p.party_id) !== String(party.id)) continue
    b += p.payment_type === 'receipt' ? -Number(p.amount || 0) : Number(p.amount || 0)
  }
  return b
}

// وصف الرصيد بكلمة واحدة زي ما بيقولها صاحب الحساب
export const balanceLabel = (b) => (b > 0.004 ? 'عليه' : b < -0.004 ? 'له' : 'مظبوط')

/* ---------- المخزون ---------- */

// إشارة الفاتورة على المخزون: موجب = بتزوّد المخزون
export const STOCK_SIGN = { purchase: 1, sale: -1, purchase_return: -1, sale_return: 1 }

// المخزون بالكرتونة = الافتتاحي + المشتريات − المبيعات (± المرتجعات)
export function productStock(product, items, typeOf) {
  let cartons = Number(product && product.opening_quantity ? product.opening_quantity : 0)
  for (const it of items || []) {
    if (String(it.product_id) !== String(product && product.id)) continue
    const sign = STOCK_SIGN[typeOf ? typeOf(it.invoice_id) : null]
    if (!sign) continue
    cartons += sign * Number(it.carton_equivalent || 0)
  }
  return cartons
}

/* ---------- تقرير الأرباح ---------- */

export const PERIODS = [
  ['today', 'اليوم'],
  ['week', 'الأسبوع'],
  ['month', 'الشهر'],
  ['year', 'السنة'],
  ['all', 'الكل'],
]

export const ymd = (d) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')

// بداية الفترة (الأسبوع يبدأ السبت)
export function periodStart(period, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (period === 'today') return d
  if (period === 'week') {
    d.setDate(d.getDate() - ((d.getDay() + 1) % 7))
    return d
  }
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1)
  if (period === 'year') return new Date(d.getFullYear(), 0, 1)
  return null
}

// الأرباح = (مبيعات − مرتجعات بيع) − (مشتريات − مرتجعات شراء) − المصروفات
// والهامش = الصافي ÷ صافي المبيعات × ١٠٠
export function profitReport({ invoices, expenses }, period, now = new Date()) {
  const start = periodStart(period, now)
  const from = start ? ymd(start) : ''
  const inRange = (date) => !from || String(date || '') >= from
  let sales = 0
  let saleReturns = 0
  let purchases = 0
  let purchaseReturns = 0
  let spent = 0
  let count = 0
  for (const inv of invoices || []) {
    if (!inRange(inv.invoice_date)) continue
    const t = Number(inv.total || 0)
    if (inv.invoice_type === 'sale') {
      sales += t
      count += 1
    } else if (inv.invoice_type === 'sale_return') saleReturns += t
    else if (inv.invoice_type === 'purchase') purchases += t
    else if (inv.invoice_type === 'purchase_return') purchaseReturns += t
  }
  for (const e of expenses || []) if (inRange(e.expense_date)) spent += Number(e.amount || 0)
  const netSales = sales - saleReturns
  const netPurchases = purchases - purchaseReturns
  const net = netSales - netPurchases - spent
  return {
    from,
    invoices: count,
    sales,
    saleReturns,
    netSales,
    purchases,
    purchaseReturns,
    netPurchases,
    expenses: spent,
    net,
    margin: netSales > 0 ? (net / netSales) * 100 : 0,
  }
}
