// كاش في الذاكرة فوق IndexedDB: الشاشات بتقرأ من هنا، والكتابة بتروح لـsync.js.
import { allRecs, putRecs, metaGet } from './db.js'

export const TABLES = [
  'products',
  'parties',
  'invoices',
  'invoice_items',
  'payments',
  'expenses',
  'cash_transactions',
  'opening_balances',
]

const map = {}
TABLES.forEach((t) => (map[t] = new Map()))
let loaded = false
let version = 0
const subs = new Set()

export const getVersion = () => version
export function subscribe(fn) {
  subs.add(fn)
  return () => subs.delete(fn)
}
export function notify() {
  version++
  subs.forEach((f) => f(version))
}
export const isLoaded = () => loaded

export async function loadAll() {
  const recs = await allRecs()
  TABLES.forEach((t) => map[t].clear())
  for (const r of recs) {
    if (map[r.table]) map[r.table].set(String(r.id), { ...r.data, id: String(r.id), deleted: r.deleted ? 1 : 0, updated_at: r.updatedAt })
  }
  loaded = true
  notify()
  return recs.length
}

// صفوف مستبعد منها المحذوف (soft delete)
export function list(table) {
  const m = map[table]
  if (!m) return []
  const out = []
  for (const r of m.values()) if (!r.deleted) out.push(r)
  return out
}

export const byCreatedDesc = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))

export function sortedDesc(table) {
  return list(table).sort(byCreatedDesc)
}

export function getRow(table, id) {
  const r = map[table] && map[table].get(String(id))
  return r && !r.deleted ? r : null
}

// تطبيق تغييرات جاية من السيرفر (sync) على الكاش + الـIDB
export async function applyServerRows(rows) {
  if (!rows.length) return
  await putRecs(rows)
  for (const r of rows) {
    if (!map[r.table]) continue
    if (r.deleted) map[r.table].delete(String(r.id))
    else map[r.table].set(String(r.id), { ...r.data, id: String(r.id), deleted: 0, updated_at: r.updatedAt })
  }
  notify()
}

// كتابة محلية: تحديث الكاش فورًا (الشاشة بتتحدث قبل أي شبكة)
export function applyLocalRows(entries) {
  for (const e of entries) {
    if (!map[e.table]) continue
    if (e.op === 'del') map[e.table].delete(String(e.id))
    else map[e.table].set(String(e.id), { ...e.data, id: String(e.id), deleted: 0, updated_at: e.updatedAt })
  }
  notify()
}

export async function meta(k) {
  const m = await metaGet(k)
  return m ? m.v : null
}

// عدد السجلات الظاهرة (من غير المحذوف)
export function liveCount() {
  let n = 0
  for (const t of TABLES) n += list(t).length
  return n
}

export function counts() {
  const parties = list('parties')
  return {
    products: list('products').length,
    customers: parties.filter((p) => p.party_type === 'customer').length,
    factories: parties.filter((p) => p.party_type === 'factory').length,
    invoices: list('invoices').length,
  }
}
