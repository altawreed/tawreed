// التصدير: xlsx و CSV و JSON — كلهم بيمرقوا من saveBlob عشان يشتغلوا جوّه WebView الأندرويد.
import { TABLES, list, sortedDesc, getRow } from './store.js'
import { INVOICE_TYPES, today } from './calc.js'

// جسر الأندرويد: الاستدعاء متزامن وبيرجّع true بعد ما البايتات تتكتب فعلًا،
// فقيمته هي التأكيد. مفيش object URL ولا مؤقت في المسار ده.
function toBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function saveBlob(name, blob) {
  const bridge = typeof window !== 'undefined' ? window.AndroidDownload : null
  if (bridge && typeof bridge.saveBase64 === 'function') {
    blob
      .arrayBuffer()
      .then((buf) => {
        const ok = bridge.saveBase64(name, blob.type || 'application/octet-stream', toBase64(buf))
        if (!ok && typeof bridge.notify === 'function') bridge.notify('تعذّر حفظ الملف')
      })
      .catch(() => {
        if (typeof bridge.notify === 'function') bridge.notify('تعذّر حفظ الملف')
      })
    return
  }
  // متصفح عادي: رابط blob + anchor، والرابط بيفضل عايش 10 ثواني لحد ما التحميل يمسك الملف
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url)
    } catch (e) {}
    a.remove()
  }, 10000)
}

const partyName = (id) => getRow('parties', id)?.name || '—'
const productName = (id) => getRow('products', id)?.name || '—'

function sheets() {
  const products = sortedDesc('products').map((p) => ({
    'اسم المنتج': p.name,
    'الكود': p.code || '',
    'سعر الكرتونة': Number(p.carton_price || 0),
    'سعر الوحدة': Number(p.unit_price || 0),
    'وحدات/كرتونة': Number(p.units_per_carton || 0),
    'الرصيد الافتتاحي': Number(p.opening_quantity || 0),
  }))
  const parties = sortedDesc('parties').map((p) => ({
    'اسم الجهة': p.name,
    'النوع': p.party_type === 'factory' ? 'مصنع' : 'عميل',
    'الهاتف': p.phone || '',
    'العنوان': p.address || '',
    'الرصيد الافتتاحي': Number(p.opening_balance || 0),
    'نوع الرصيد': p.balance_type === 'debit' ? 'مدين' : 'دائن',
  }))
  const invoices = sortedDesc('invoices').map((inv) => ({
    'رقم الفاتورة': inv.invoice_number,
    'النوع': INVOICE_TYPES[inv.invoice_type] || inv.invoice_type,
    'الجهة': partyName(inv.party_id),
    'التاريخ': inv.invoice_date,
    'الإجمالي الفرعي': Number(inv.subtotal || 0),
    'الخصم': Number(inv.discount || 0),
    'الإجمالي': Number(inv.total || 0),
    'المدفوع': Number(inv.paid || 0),
    'المتبقي': Number(inv.total || 0) - Number(inv.paid || 0),
    'ملاحظات': inv.notes || '',
  }))
  const items = list('invoice_items').map((it) => ({
    'رقم الفاتورة': getRow('invoices', it.invoice_id)?.invoice_number || '',
    'المنتج': productName(it.product_id),
    'الكمية': Number(it.quantity || 0),
    'الوحدة': it.unit_type === 'carton' ? 'كرتونة' : 'قطعة',
    'السعر': Number(it.unit_price || 0),
    'مكافئ الكرتونة': Number(it.carton_equivalent || 0),
    'الإجمالي': Number(it.total || 0),
  }))
  const payments = sortedDesc('payments').map((p) => ({
    'الجهة': partyName(p.party_id),
    'النوع': p.payment_type === 'receipt' ? 'تحصيل' : 'دفع',
    'المبلغ': Number(p.amount || 0),
    'الطريقة': p.payment_method === 'cash' ? 'نقدي' : 'محفظة',
    'التاريخ': p.payment_date,
    'ملاحظات': p.notes || '',
  }))
  const expenses = sortedDesc('expenses').map((e) => ({
    'المصروف': e.expense_name,
    'المبلغ': Number(e.amount || 0),
    'الطريقة': e.payment_method === 'cash' ? 'نقدي' : 'محفظة',
    'التاريخ': e.expense_date,
    'ملاحظات': e.notes || '',
  }))
  const txs = sortedDesc('cash_transactions').map((t) => ({
    'الوصف': t.description || '',
    'النوع': t.transaction_type === 'income' ? 'وارد' : 'صادر',
    'الحساب': t.account_type === 'cash' ? 'خزنة' : 'محفظة',
    'المبلغ': Number(t.amount || 0),
    'التاريخ': t.transaction_date,
  }))
  return { products, parties, invoices, items, payments, expenses, txs }
}

export async function exportXlsx() {
  const XLSX = await import('xlsx')
  const d = sheets()
  const wb = XLSX.utils.book_new()
  const add = (rows, name) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}])
    ws['!views'] = [{ RTL: true }]
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  add(d.products, 'المنتجات')
  add(d.parties, 'الجهات')
  add(d.invoices, 'الفواتير')
  add(d.items, 'بنود الفواتير')
  add(d.payments, 'المدفوعات')
  add(d.expenses, 'المصروفات')
  add(d.txs, 'الخزنة')
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  saveBlob('Tawreed-' + today() + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  return d.invoices.length
}

const csvCell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'

export function exportCsv() {
  const rows = sheets().invoices
  const head = Object.keys(rows[0] || { 'رقم الفاتورة': '', 'النوع': '', 'الجهة': '', 'التاريخ': '', 'الإجمالي': '' })
  const lines = [head.map(csvCell).join(',')]
  for (const r of rows) lines.push(head.map((h) => csvCell(r[h])).join(','))
  // BOM عشان إكسل يقرأ العربي صح
  saveBlob('Tawreed-' + today() + '.csv', new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  return rows.length
}

export function exportJson() {
  const dump = { app: 'tawreed', exportedAt: new Date().toISOString(), tables: {} }
  for (const t of TABLES) dump.tables[t] = list(t)
  saveBlob('Tawreed-' + today() + '.json', new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' }))
  return Object.values(dump.tables).reduce((n, r) => n + r.length, 0)
}
