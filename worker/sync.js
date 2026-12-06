// مزامنة لكل صف: آخر كتابة بتغلب (LWW) على updated_at اللي جاي من الجهاز.
// كل تغيير مقبول بياخد srv_seq من عدّاد المساحة، والسحب بيتم على srv_seq > since.

export const TABLES = {
  products: {
    pk: 'id',
    cols: ['name', 'code', 'carton_price', 'unit_price', 'units_per_carton', 'opening_quantity', 'created_at'],
    nums: ['carton_price', 'unit_price', 'units_per_carton', 'opening_quantity'],
    nullable: ['code'],
    defaults: { units_per_carton: 12 },
  },
  parties: {
    pk: 'id',
    cols: ['name', 'party_type', 'phone', 'address', 'opening_balance', 'balance_type', 'created_at'],
    nums: ['opening_balance'],
    nullable: ['phone', 'address'],
    defaults: { party_type: 'customer', balance_type: 'debit' },
  },
  invoices: {
    pk: 'id',
    cols: ['invoice_number', 'invoice_type', 'party_id', 'invoice_date', 'subtotal', 'discount', 'total', 'paid', 'notes', 'created_at'],
    nums: ['subtotal', 'discount', 'total', 'paid'],
    nullable: ['party_id', 'notes'],
    defaults: { invoice_type: 'purchase' },
  },
  invoice_items: {
    pk: 'id',
    cols: ['invoice_id', 'product_id', 'quantity', 'unit_type', 'unit_price', 'carton_equivalent', 'total', 'cost_price'],
    nums: ['quantity', 'unit_price', 'carton_equivalent', 'total', 'cost_price'],
    nullable: [],
    defaults: { unit_type: 'carton' },
  },
  payments: {
    pk: 'id',
    cols: ['party_id', 'payment_type', 'amount', 'payment_method', 'payment_date', 'notes', 'created_at'],
    nums: ['amount'],
    nullable: ['notes'],
    defaults: { payment_type: 'receipt', payment_method: 'cash' },
  },
  expenses: {
    pk: 'id',
    cols: ['expense_name', 'amount', 'payment_method', 'expense_date', 'notes', 'created_at'],
    nums: ['amount'],
    nullable: ['notes'],
    defaults: { payment_method: 'cash' },
  },
  cash_transactions: {
    pk: 'id',
    cols: ['transaction_type', 'account_type', 'amount', 'transaction_date', 'source_type', 'source_id', 'description', 'created_at'],
    nums: ['amount'],
    nullable: ['source_id', 'description'],
    defaults: { account_type: 'cash', transaction_type: 'income' },
  },
  opening_balances: {
    pk: 'id',
    cols: ['account_type', 'amount', 'created_at'],
    nums: ['amount'],
    nullable: [],
    defaults: {},
  },
}

const num = (v) => (typeof v === 'number' ? v : Number(v) || 0)
const str = (v) => (v == null ? '' : String(v))

// صف الجهاز → أعمدة D1
export function rowToCols(table, d) {
  const meta = TABLES[table]
  if (!meta) return null
  const r = d || {}
  const out = {}
  for (const k of meta.cols) {
    if (meta.nums.includes(k)) {
      const v = r[k]
      out[k] = v == null || v === '' ? num(meta.defaults[k] || 0) : num(v)
    } else if (meta.nullable.includes(k)) {
      out[k] = r[k] == null || r[k] === '' ? null : str(r[k])
    } else {
      const v = r[k]
      out[k] = v == null || v === '' ? str(meta.defaults[k] || '') : str(v)
    }
  }
  return out
}

// أعمدة D1 → صف الجهاز
export function colsToRow(table, c) {
  const meta = TABLES[table]
  if (!meta) return null
  const out = {}
  for (const k of meta.cols) out[k] = meta.nums.includes(k) ? num(c[k]) : c[k] == null ? (meta.nullable.includes(k) ? null : '') : c[k]
  return out
}

// سحب كل الصفوف اللي اتغيّرت بعد since
export async function readSince(env, id, since) {
  const out = []
  const names = Object.keys(TABLES)
  const stmts = names.map((t) =>
    env.DB.prepare(`SELECT * FROM ${t} WHERE workspace_id = ? AND srv_seq > ? ORDER BY srv_seq LIMIT 500`).bind(id, since)
  )
  const res = await env.DB.batch(stmts)
  names.forEach((t, i) => {
    const rows = (res[i] && res[i].results) || []
    for (const c of rows) {
      out.push({
        table: t,
        id: String(c.id),
        op: c.deleted ? 'del' : 'put',
        updatedAt: c.updated_at || '',
        data: c.deleted ? null : colsToRow(t, c),
        srv: c.srv_seq,
      })
    }
  })
  out.sort((a, b) => (a.srv || 0) - (b.srv || 0))
  // المؤشر لازم يكون أقصى srv_seq اللي اتسلّم فعلًا، وإلا الصفحة اللي بعدها تقفز صفوف
  const max = out.reduce((m, c) => Math.max(m, c.srv || 0), 0)
  return { changes: out.map(({ srv, ...c }) => c), max }
}

// استقبال دفعة تغييرات
export async function applyChanges(env, id, body) {
  const now = new Date().toISOString()
  let head = await env.DB.prepare('SELECT id, rev, seq FROM workspaces WHERE id = ?').bind(id).first()
  const stmts = []
  if (!head) {
    stmts.push(env.DB.prepare('INSERT INTO workspaces (id, rev, seq, updated_at) VALUES (?, 0, 0, ?)').bind(id, now))
    head = { id, rev: 0, seq: 0 }
  }
  let seq = Number(head.seq) || 0
  const applied = []
  const rejected = []
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, 200) : []

  for (const c of changes) {
    const t = c && c.table
    const meta = TABLES[t]
    if (!meta) {
      rejected.push({ table: String(t), id: String(c && c.id), reason: 'bad_table' })
      continue
    }
    const rid = String(c.id)
    const cur = await env.DB.prepare(`SELECT * FROM ${t} WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(id, rid).first()
    const incoming = String(c.updatedAt || '')
    const stored = cur ? String(cur.updated_at || '') : ''
    // آخر كتابة بتغلب: المساوي أو الأقدم بيترفض ويرجع نسخة السيرفر للعميل
    if (cur && !(incoming > stored)) {
      rejected.push({ table: t, id: rid, reason: 'stale', server: { op: cur.deleted ? 'del' : 'put', updatedAt: stored, data: cur.deleted ? null : colsToRow(t, cur) } })
      continue
    }
    seq += 1
    if (c.op === 'del') {
      if (cur) stmts.push(env.DB.prepare(`UPDATE ${t} SET deleted = 1, updated_at = ?, srv_seq = ? WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(incoming, seq, id, rid))
    } else {
      const cols = rowToCols(t, c.data)
      if (!cols) {
        rejected.push({ table: t, id: rid, reason: 'bad_row' })
        seq -= 1
        continue
      }
      if (cur) {
        const sets = Object.keys(cols).map((k) => `${k} = ?`).join(', ')
        stmts.push(
          env.DB.prepare(`UPDATE ${t} SET ${sets}, deleted = 0, updated_at = ?, srv_seq = ? WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(
            ...Object.values(cols),
            incoming,
            seq,
            id,
            rid
          )
        )
      } else {
        const keys = Object.keys(cols)
        stmts.push(
          env.DB.prepare(`INSERT INTO ${t} (workspace_id, ${meta.pk}, ${keys.join(', ')}, deleted, updated_at, srv_seq) VALUES (?, ?, ${keys.map(() => '?').join(', ')}, 0, ?, ?)`).bind(
            id,
            rid,
            ...keys.map((k) => cols[k]),
            incoming,
            seq
          )
        )
      }
    }
    applied.push({ table: t, id: rid })
  }

  stmts.push(env.DB.prepare('UPDATE workspaces SET seq = ?, rev = rev + 1, updated_at = ? WHERE id = ?').bind(seq, now, id))
  await env.DB.batch(stmts)
  return { seq, applied, rejected }
}
