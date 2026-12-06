import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceTotals, cartonEquivalent, invoiceCashType, paymentCashType, accountBalance, formatMoney } from './calc.js'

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
