// طبقة المزامنة: IndexedDB هو المصدر، والـoutbox بيتفضّى للسحابة لما النت يرجع.
// كل تغيير بيتسجل بصف مستقل (table, id) مع updatedAt — آخر كتابة بتغلب (LWW) على السيرفر.
import { allOut, putOut, dropOut, outCount, metaGet, metaPut, clearRecs, commitTx } from './db.js'
import { applyServerRows, applyLocalRows, loadAll, notify, liveCount } from './store.js'
import { base, syncUrl, APP_KEY, WORKSPACE } from './api.js'

const now = () => new Date().toISOString()
const key = (t, id) => t + ':' + id

let deviceId = null
async function dev() {
  if (deviceId) return deviceId
  const m = await metaGet('deviceId')
  if (m && m.v) return (deviceId = m.v)
  const id = crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now() + Math.random().toString(16).slice(2)
  await metaPut('deviceId', id)
  return (deviceId = id)
}

/* ---------- حالة المزامنة ---------- */
export const state = {
  downloading: 0,
  pending: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  busy: false,
  lastAt: '',
  error: '',
  conflicts: 0,
}
const subs = new Set()
export function subscribe(fn) {
  subs.add(fn)
  fn({ ...state })
  return () => subs.delete(fn)
}
function emit(patch) {
  Object.assign(state, patch)
  subs.forEach((f) => f({ ...state }))
}
export async function refreshPending() {
  const n = await outCount()
  emit({ pending: n })
  return n
}
export async function refreshConflicts() {
  const kept = (await metaGet('conflicts'))?.v || []
  const dropped = (await metaGet('conflictsDropped'))?.v || 0
  emit({ conflicts: kept.length + dropped })
}

/* ---------- كتابة محلية: سجل + outbox في معاملة واحدة ---------- */
export async function commit(changes) {
  if (!changes || !changes.length) return 0
  const t = now()
  const recRows = []
  const outRows = []
  const entries = []
  for (const c of changes) {
    const updatedAt = c.updatedAt || t
    const id = String(c.id)
    if (c.op === 'del') {
      recRows.push({ k: key(c.table, id), table: c.table, id, data: null, updatedAt, deleted: 1 })
      outRows.push({ table: c.table, id, op: 'del', data: null, updatedAt, tries: 0, nextAt: 0 })
      entries.push({ table: c.table, id, op: 'del', updatedAt })
    } else {
      recRows.push({ k: key(c.table, id), table: c.table, id, data: c.data, updatedAt, deleted: 0 })
      outRows.push({ table: c.table, id, op: 'put', data: c.data, updatedAt, tries: 0, nextAt: 0 })
      entries.push({ table: c.table, id, op: 'put', data: c.data, updatedAt })
    }
  }
  // نفس المعاملة: السجل والـoutbox مع بعض، قبل أي اتصال بالشبكة
  await commitTx(recRows, outRows)
  applyLocalRows(entries)
  await refreshPending()
  if (state.online) flushOutbox().catch(() => {})
  return entries.length
}

/* ---------- دفعات مع إعادة محاولة وbackoff ---------- */
export async function flushOutbox(force) {
  if (state.busy && !force) return
  const pending = await allOut()
  if (!pending.length) return refreshPending()
  emit({ busy: true })
  const due = pending.filter((p) => force || !p.nextAt || p.nextAt <= Date.now()).slice(0, 200)
  if (!due.length) {
    emit({ busy: false })
    return refreshPending()
  }
  const cursor = (await metaGet('cursor'))?.v || 0
  let res
  try {
    const r = await fetch(syncUrl(), {
      method: 'POST',
      headers: { 'x-app-key': APP_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: await dev(),
        since: cursor,
        changes: due.map((c) => ({ table: c.table, id: c.id, op: c.op, updatedAt: c.updatedAt, data: c.data })),
      }),
    })
    if (!r.ok) throw new Error('http ' + r.status)
    res = await r.json()
  } catch (e) {
    // فشل شبكة: نفس الصفوف تفضل، وكل واحد ياخد backoff تصاعدي محفوظ على الجهاز
    for (const c of due) {
      const tries = (c.tries || 0) + 1
      const wait = Math.min(60000, 1000 * Math.pow(2, tries)) * (0.75 + Math.random() * 0.5)
      await putOut({ ...c, tries, nextAt: Date.now() + wait })
    }
    emit({ busy: false, online: false, error: 'شبكة' })
    return refreshPending()
  }
  // بنمسح بس الصفوف اللي السيرفر أكّدها (مقبولة أو مرفوضة)؛ الباقي يفضل للـretry
  const acked = new Set([...(res.applied || []), ...(res.rejected || [])].map((x) => x.table + ':' + x.id))
  for (const c of due) {
    if (acked.has(c.table + ':' + c.id)) await dropOut(c.seq)
    else {
      const tries = (c.tries || 0) + 1
      await putOut({ ...c, tries, nextAt: Date.now() + Math.min(60000, 1000 * Math.pow(2, tries)) })
    }
  }
  // التعارضات: بنحتفظ بأحدث 50 ونعدّ الباقي، عشان الذاكرة على جهاز صغير
  if ((res.rejected || []).length) {
    const prev = (await metaGet('conflicts'))?.v || []
    const all = [...prev, ...(res.rejected || []).map((x) => ({ ...x, at: now() }))]
    const dropped = Math.max(0, all.length - 50)
    const total = ((await metaGet('conflictsDropped'))?.v || 0) + dropped
    await metaPut('conflicts', all.slice(-50))
    await metaPut('conflictsDropped', total)
    await refreshConflicts()
  }
  if (typeof res.seq === 'number') await metaPut('cursor', res.seq)
  await applyServer(res.changes || [])
  emit({ busy: false, online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
  return refreshPending()
}

/* ---------- سحب تغييرات السيرفر ---------- */
async function applyServer(changes) {
  if (!changes || !changes.length) return
  const pending = await allOut()
  const locked = new Set(pending.map((p) => p.table + ':' + p.id))
  const rows = []
  for (const c of changes) {
    if (locked.has(c.table + ':' + c.id)) continue
    rows.push({ k: key(c.table, c.id), table: c.table, id: String(c.id), data: c.data, updatedAt: c.updatedAt, deleted: c.op === 'del' ? 1 : 0 })
  }
  if (rows.length) await applyServerRows(rows)
}

export async function pullAll(progress) {
  // سحب مُصفَّح: كل نداء بيجيب لحد 500 صف لكل جدول، وبنلف لحد ما مفيش جديد.
  let total = 0
  let cursor = (await metaGet('cursor'))?.v || 0
  for (let page = 0; page < 200; page++) {
    const r = await fetch(syncUrl() + '?since=' + cursor, { headers: { 'x-app-key': APP_KEY }, cache: 'no-store' })
    if (!r.ok) throw new Error('http ' + r.status)
    const j = await r.json()
    const changes = j.changes || []
    if (changes.length) {
      await applyServer(changes)
      total += changes.length
      if (progress) progress(total)
    }
    // الـWorker بيرجّع seq=0 لما مفيش تغييرات، فمينفعش ناخد الرقم ده على إنه المؤشر
    // وإلا المؤشر يرجع صفر كل مرة ونسحب كل حاجة من الأول. بنحرّك المؤشر لفوق بس.
    if (!changes.length) break
    const next = typeof j.seq === 'number' && j.seq > cursor ? j.seq : cursor
    if (next <= cursor) break
    cursor = next
    await metaPut('cursor', cursor)
  }
  await metaPut('cursor', cursor)
  // السحب الناجح كمان بيعتبر مزامنة: المؤشر بيقول متزامن بدل جاهز
  emit({ online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
  return total
}

/* ---------- مزامنة كاملة: ادفع الأول وبعدين اسحب ---------- */
export async function syncNow() {
  if (state.busy) return
  emit({ busy: true })
  try {
    await flushOutbox(true)
    await pullAll()
    emit({ busy: false, online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
  } catch (e) {
    emit({ busy: false, online: false, error: 'شبكة' })
  }
  await refreshPending()
}

/* ---------- أول تشغيل على جهاز جديد: تنزيل مُصفَّح مع تقدم ---------- */
export async function bootstrap() {
  // بنحمّل المحلي الأول (عشان الشاشة تفتح فورًا)، وبعدين بنسحب من السيرفر كل مرة —
  // مش بس أول مرة — عشان أي جهاز يشوف اللي اتسجل من جهاز تاني.
  await loadAll()
  try {
    emit({ downloading: 0 })
    let got = await pullAll((n) => emit({ downloading: n }))
    // تصحيح ذاتي: لو مفيش ولا سجل ظاهر والمؤشر مش صفر، يبقى المؤشر سابق للبيانات
    // (مساحة متصفح اتمسحت أو جهاز جديد بنفس المؤشر) — نرجّعه للصفر ونسحب تاني.
    if (!got && liveCount() === 0) {
      const cur = (await metaGet('cursor'))?.v || 0
      if (cur > 0) {
        await metaPut('cursor', 0)
        got = await pullAll((n) => emit({ downloading: n }))
      }
    }
    emit({ downloading: 0 })
  } catch (e) {
    // فشل السحب الأول: بنسجّل الخطأ عشان الواجهة تعرض «إعادة المحاولة» بدل شاشة فاضية
    emit({ downloading: 0, error: 'شبكة' })
  }
  return liveCount()
}

export async function hardReset() {
  await clearRecs()
  const outs = await allOut()
  for (const o of outs) await dropOut(o.seq)
  await metaPut('cursor', 0)
  await loadAll()
  notify()
  return refreshPending()
}

/* ---------- المؤشرات التلقائية ---------- */
let started = false
export function startAutoSync() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('online', () => {
    emit({ online: true, error: '' })
    syncNow().catch(() => {})
  })
  // رجوع للتطبيق بعد ما كان في الخلفية: نسحب الجديد
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    syncNow().catch(() => {})
  })
  window.addEventListener('offline', () => emit({ online: false }))
  // كل ٣٠ ثانية: ندفع المعلّق ونسحب الجديد — عشان جهاز تاني يشوف التغييرات
  // من غير ما يقفل التطبيق أو يعمل reload.
  setInterval(() => {
    if (navigator.onLine === false || state.busy) return
    syncNow().catch(() => {})
  }, 30000)
}

export { WORKSPACE, base }
