// IndexedDB — المصدر الحقيقي للواجهة. كل الشاشات بتقرأ من هنا، والشبكة مسؤولية sync.js بس.
const NAME = 'tawreed'
const VER = 1
let dbp = null

export function openDb() {
  if (dbp) return dbp
  dbp = new Promise((res, rej) => {
    let r
    try {
      r = indexedDB.open(NAME, VER)
    } catch (e) {
      rej(e)
      return
    }
    r.onupgradeneeded = () => {
      const db = r.result
      if (!db.objectStoreNames.contains('rec')) {
        const s = db.createObjectStore('rec', { keyPath: 'k' })
        s.createIndex('table', 'table')
      }
      if (!db.objectStoreNames.contains('out')) db.createObjectStore('out', { keyPath: 'seq', autoIncrement: true })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' })
    }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
  return dbp
}

function run(store, mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((res, rej) => {
        const t = db.transaction(store, mode)
        const s = t.objectStore(store)
        let out
        try {
          out = fn(s)
        } catch (e) {
          rej(e)
          return
        }
        t.oncomplete = () => res(out)
        t.onerror = () => rej(t.error)
        t.onabort = () => rej(t.error)
      })
  )
}

export const allRecs = () => run('rec', 'readonly', (s) => req(s.getAll()))
export const putRecs = (rows) => run('rec', 'readwrite', (s) => rows.forEach((r) => s.put(r)))
export const delRec = (k) => run('rec', 'readwrite', (s) => s.delete(k))
export const clearRecs = () => run('rec', 'readwrite', (s) => s.clear())

export const allOut = () => run('out', 'readonly', (s) => req(s.getAll()))
export const putOut = (row) => run('out', 'readwrite', (s) => s.put(row))
export const dropOut = (seq) => run('out', 'readwrite', (s) => s.delete(seq))
export const outCount = () => run('out', 'readonly', (s) => req(s.count()))

// معاملة واحدة على rec + out: صف السجل وصف الـoutbox بيتكتبوا مع بعض أو ولا حاجة
export function commitTx(recRows, outRows) {
  return openDb().then(
    (db) =>
      new Promise((res, rej) => {
        const t = db.transaction(['rec', 'out'], 'readwrite')
        const rec = t.objectStore('rec')
        const out = t.objectStore('out')
        recRows.forEach((r) => rec.put(r))
        outRows.forEach((o) => out.add(o))
        t.oncomplete = () => res(true)
        t.onerror = () => rej(t.error)
        t.onabort = () => rej(t.error)
      })
  )
}

export const metaGet = (k) => run('meta', 'readonly', (s) => req(s.get(k)))
export const metaPut = (k, v) => run('meta', 'readwrite', (s) => s.put({ k, v }))

function req(r) {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
