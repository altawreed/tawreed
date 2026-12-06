// اختبار منطق المزامنة على SQLite حقيقي في الذاكرة (نفس SQL اللي بيتبعت لـD1).
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { applyChanges, readSince } from './sync.js'

const db = new DatabaseSync(':memory:')
db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))

class Stmt {
  constructor(sql, args = []) { this.sql = sql; this.args = args }
  bind(...a) { return new Stmt(this.sql, a) }
  first() { const s = db.prepare(this.sql); return s.get(...this.args) ?? null }
  all() { const s = db.prepare(this.sql); return { results: s.all(...this.args) } }
}
const env = {
  DB: {
    prepare: (sql) => new Stmt(sql),
    batch: async (stmts) => {
      const out = []
      for (const st of stmts) {
        const s = db.prepare(st.sql)
        if (/^\s*select/i.test(st.sql)) out.push({ results: s.all(...st.args) })
        else { s.run(...st.args); out.push({ results: [] }) }
      }
      return out
    },
  },
}

const now = () => new Date().toISOString()
const t1 = now()

// 1) إنشاء صفوف
let r = await applyChanges(env, 'main', {
  changes: [
    { table: 'products', id: 'p1', op: 'put', updatedAt: t1, data: { name: 'مياه', carton_price: 120, unit_price: 12, units_per_carton: 12, opening_quantity: 5, created_at: t1 } },
    { table: 'parties', id: 'c1', op: 'put', updatedAt: t1, data: { name: 'أحمد', party_type: 'customer', opening_balance: 1000, balance_type: 'debit', created_at: t1 } },
    { table: 'invoices', id: 'i1', op: 'put', updatedAt: t1, data: { invoice_number: 'INV-1', invoice_type: 'sale', party_id: 'c1', invoice_date: '2026-12-06', subtotal: 360, discount: 20, total: 340, paid: 200, created_at: t1 } },
    { table: 'invoice_items', id: 'ii1', op: 'put', updatedAt: t1, data: { invoice_id: 'i1', product_id: 'p1', quantity: 3, unit_type: 'carton', unit_price: 120, carton_equivalent: 3, total: 360, cost_price: 0 } },
    { table: 'cash_transactions', id: 'x1', op: 'put', updatedAt: t1, data: { transaction_type: 'income', account_type: 'cash', amount: 200, transaction_date: '2026-12-06', source_type: 'invoice', source_id: 'i1', description: 'دفعة على فاتورة INV-1', created_at: t1 } },
    { table: 'opening_balances', id: 'cash', op: 'put', updatedAt: t1, data: { account_type: 'cash', amount: 500, created_at: t1 } },
  ],
})
assert.equal(r.applied.length, 6, '6 صفوف اتقبلت')
assert.equal(r.rejected.length, 0)
const seqAfterInsert = r.seq
assert.equal(seqAfterInsert, 6)

// 2) عمود nullable وافتراضي
const prod = db.prepare('SELECT * FROM products WHERE id = ?').get('p1')
assert.equal(prod.code, null, 'code فاضي بيتخزن NULL')
assert.equal(prod.units_per_carton, 12)
assert.equal(prod.deleted, 0)

// 3) سحب من الأول
let page = await readSince(env, 'main', 0)
assert.equal(page.changes.length, 6)
assert.equal(page.max, 6)
const inv = page.changes.find((c) => c.table === 'invoices')
assert.equal(inv.data.total, 340)
assert.equal(inv.op, 'put')

// 4) كتابة أقدم من المخزّن بترفض وترجع نسخة السيرفر
r = await applyChanges(env, 'main', {
  changes: [{ table: 'products', id: 'p1', op: 'put', updatedAt: '2020-01-01T00:00:00.000Z', data: { name: 'قديم' } }],
})
assert.equal(r.applied.length, 0)
assert.equal(r.rejected[0].reason, 'stale')
assert.equal(r.rejected[0].server.data.name, 'مياه')

// 5) تعديل أحدث بيمشي، والمساوي بترفض
const t2 = new Date(Date.now() + 1000).toISOString()
r = await applyChanges(env, 'main', { changes: [{ table: 'products', id: 'p1', op: 'put', updatedAt: t2, data: { name: 'مياه معدنية', carton_price: 130 } }] })
assert.equal(r.applied.length, 1)
assert.equal(r.seq, 7)
r = await applyChanges(env, 'main', { changes: [{ table: 'products', id: 'p1', op: 'put', updatedAt: t2, data: { name: 'نفس الوقت' } }] })
assert.equal(r.rejected.length, 1, 'نفس updated_at بيترفض')

// 6) حذف ناعم
const t3 = new Date(Date.now() + 2000).toISOString()
r = await applyChanges(env, 'main', { changes: [{ table: 'parties', id: 'c1', op: 'del', updatedAt: t3 }] })
assert.equal(r.applied.length, 1)
const row = db.prepare('SELECT deleted, updated_at FROM parties WHERE id = ?').get('c1')
assert.equal(row.deleted, 1, 'الصف موجود ومعلَّم محذوف')
page = await readSince(env, 'main', 7)
assert.equal(page.changes.length, 1)
assert.equal(page.changes[0].op, 'del')
assert.equal(page.changes[0].data, null)

// 7) جدول غلط بيترفض من غير ما يوقف الدفعة
r = await applyChanges(env, 'main', { changes: [{ table: 'nope', id: 'x', op: 'put', updatedAt: t3, data: {} }] })
assert.equal(r.rejected[0].reason, 'bad_table')

// 8) الصفوف في D1
const counts = {}
for (const t of ['products', 'parties', 'invoices', 'invoice_items', 'cash_transactions', 'opening_balances']) {
  counts[t] = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n
}
console.log(JSON.stringify({ ok: true, seq: seqAfterInsert, counts, lastSeq: r.seq }))
