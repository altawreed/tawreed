import test from 'node:test'
import assert from 'node:assert/strict'
import {
  invoiceTotals,
  cartonEquivalent,
  invoiceCashType,
  paymentCashType,
  accountBalance,
  formatMoney,
  partyBalance,
  balanceLabel,
  productStock,
  profitReport,
  periodStart,
  ymd,
} from './calc.js'

test('invoice totals: subtotal minus discount, never below zero', () => {
  const items = [
    { quantity: 3, unit_price: 100 },
    { quantity: 2, unit_price: 50.5 },
  ]
  assert.deepEqual(invoiceTotals(items, 0), { subtotal: 401, total: 401 })
  assert.deepEqual(invoiceTotals(items, 1), { subtotal: 401, total: 400 })
  assert.deepEqual(invoiceTotals(items, 500), { subtotal: 401, total: 0 })
  assert.deepEqual(invoiceTotals([], 0), { subtotal: 0, total: 0 })
})

test('carton equivalent matches the original conversion', () => {
  assert.equal(cartonEquivalent(5, 'carton', 12), 5)
  assert.equal(cartonEquivalent(24, 'piece', 12), 2)
  assert.equal(cartonEquivalent(6, 'piece', 0), 0.5) // مفيش عدد وحدات → الافتراضي 12
  assert.equal(cartonEquivalent(6, 'piece', null), 0.5)
})

test('invoice direction and payment direction pick the right cash side', () => {
  assert.equal(invoiceCashType('sale'), 'income')
  assert.equal(invoiceCashType('purchase_return'), 'income')
  assert.equal(invoiceCashType('purchase'), 'expense')
  assert.equal(invoiceCashType('sale_return'), 'expense')
  assert.equal(paymentCashType('receipt'), 'income')
  assert.equal(paymentCashType('payment'), 'expense')
})

test('account balance adds income and subtracts expense per account', () => {
  const txs = [
    { account_type: 'cash', transaction_type: 'income', amount: 1000 },
    { account_type: 'cash', transaction_type: 'expense', amount: 250.5 },
    { account_type: 'wallet', transaction_type: 'income', amount: 500 },
    { account_type: 'wallet', transaction_type: 'expense', amount: 100 },
  ]
  assert.equal(accountBalance(0, txs, 'cash'), 749.5)
  assert.equal(accountBalance(200, txs, 'wallet'), 600)
  assert.equal(accountBalance(0, [], 'cash'), 0)
  assert.equal(accountBalance(0, txs), 1149.5) // بدون تصفية حساب
})

test('money formatting keeps two decimals in the app locale', () => {
  const expected = (1234.5).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  assert.equal(formatMoney(1234.5), expected)
  assert.equal(formatMoney(null), (0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  assert.equal(formatMoney(''), formatMoney(0))
})

/* ---------- رصيد الجهة ---------- */
test('party balance = opening + invoices - payments', () => {
  const party = { id: 'p1', opening_balance: 100, balance_type: 'debit' }
  const invoices = [
    { party_id: 'p1', invoice_type: 'sale', total: 180 },
    { party_id: 'p1', invoice_type: 'sale_return', total: 30 },
    { party_id: 'p2', invoice_type: 'sale', total: 999 },
  ]
  const payments = [
    { party_id: 'p1', payment_type: 'receipt', amount: 50 },
    { party_id: 'p1', payment_type: 'payment', amount: 20 },
  ]
  assert.equal(partyBalance(party, invoices, payments), 100 + 180 - 30 - 50 + 20)
})

test('party balance: credit opening counts as owed by us', () => {
  const party = { id: 'f1', opening_balance: 500, balance_type: 'credit' }
  const invoices = [{ party_id: 'f1', invoice_type: 'purchase', total: 200 }]
  const payments = [{ party_id: 'f1', payment_type: 'payment', amount: 100 }]
  assert.equal(partyBalance(party, invoices, payments), -600)
  assert.equal(balanceLabel(-600), 'له')
  assert.equal(balanceLabel(0), 'مظبوط')
  assert.equal(balanceLabel(5), 'عليه')
})

/* ---------- المخزون ---------- */
test('stock = opening + purchases - sales, in cartons', () => {
  const p = { id: 'x', opening_quantity: 10, units_per_carton: 12 }
  const types = { i1: 'purchase', i2: 'sale', i3: 'sale_return', i4: 'purchase_return' }
  const items = [
    { product_id: 'x', invoice_id: 'i1', carton_equivalent: 5 },
    { product_id: 'x', invoice_id: 'i2', carton_equivalent: 2 },
    { product_id: 'x', invoice_id: 'i3', carton_equivalent: 0.5 },
    { product_id: 'x', invoice_id: 'i4', carton_equivalent: 1 },
    { product_id: 'other', invoice_id: 'i1', carton_equivalent: 99 },
  ]
  assert.equal(productStock(p, items, (id) => types[id]), 10 + 5 - 2 + 0.5 - 1)
})

test('stock ignores items of a deleted/unknown invoice', () => {
  const p = { id: 'x', opening_quantity: 0 }
  assert.equal(productStock(p, [{ product_id: 'x', invoice_id: 'gone', carton_equivalent: 4 }], () => undefined), 0)
})

/* ---------- الأرباح ---------- */
test('profit report: sales - purchases - expenses, with returns', () => {
  const now = new Date(2026, 11, 6)
  const invoices = [
    { invoice_type: 'sale', total: 1000, invoice_date: '2026-12-02' },
    { invoice_type: 'sale', total: 500, invoice_date: '2026-12-05' },
    { invoice_type: 'sale_return', total: 100, invoice_date: '2026-12-05' },
    { invoice_type: 'purchase', total: 400, invoice_date: '2026-12-03' },
    { invoice_type: 'purchase_return', total: 50, invoice_date: '2026-12-03' },
    { invoice_type: 'sale', total: 9999, invoice_date: '2026-11-01' },
  ]
  const expenses = [
    { amount: 150, expense_date: '2026-12-04' },
    { amount: 999, expense_date: '2025-01-01' },
  ]
  const m = profitReport({ invoices, expenses }, 'month', now)
  assert.equal(m.netSales, 1400)
  assert.equal(m.netPurchases, 350)
  assert.equal(m.expenses, 150)
  assert.equal(m.net, 900)
  assert.equal(Math.round(m.margin * 100) / 100, Math.round((900 / 1400) * 100 * 100) / 100)
  assert.equal(m.from, '2026-12-01')
  assert.equal(m.invoices, 2)

  const all = profitReport({ invoices, expenses }, 'all', now)
  assert.equal(all.netSales, 11399)
  assert.equal(all.from, '')
})

test('period start: week begins on Saturday', () => {
  assert.equal(ymd(periodStart('week', new Date(2026, 11, 6))), '2026-12-05')
  assert.equal(ymd(periodStart('week', new Date(2026, 11, 5))), '2026-12-05')
  assert.equal(ymd(periodStart('week', new Date(2026, 11, 11))), '2026-12-05')
  assert.equal(ymd(periodStart('month', new Date(2026, 11, 6))), '2026-12-01')
  assert.equal(ymd(periodStart('year', new Date(2026, 11, 6))), '2026-01-01')
  assert.equal(ymd(periodStart('today', new Date(2026, 11, 6))), '2026-12-06')
  assert.equal(periodStart('all'), null)
})

test('party balance subtracts what was already paid on the invoice itself', () => {
  const party = { id: 'c1', opening_balance: 0, balance_type: 'debit' }
  const invoices = [
    { party_id: 'c1', invoice_type: 'sale', total: 6000, paid: 2500 },
    { party_id: 'c1', invoice_type: 'sale', total: 14700, paid: 14700 },
  ]
  const payments = [{ party_id: 'c1', payment_type: 'receipt', amount: 2000 }]
  assert.equal(partyBalance(party, invoices, payments), 1500)
})
