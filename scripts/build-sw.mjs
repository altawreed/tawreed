// يولّد dist/sw.js بعد البناء: precache لقوقعة التطبيق (HTML + الأصول + الأيقونات)
// عشان التطبيق يفتح من غير نت. الإصدار = بصمة محتوى الملفات، فأي نشر جديد بيعمل كاش جديد.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const DIST = path.resolve('dist')
const SKIP = new Set(['sw.js', '_headers', '_redirects'])

function walk(dir, base = '') {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const rel = base ? base + '/' + name : name
    const st = fs.statSync(full)
    if (st.isDirectory()) out.push(...walk(full, rel))
    // ملف الـAPK كبير ومش جزء من قوقعة التطبيق: مش بنحطه في الكاش
    else if (!SKIP.has(rel) && !rel.endsWith('.apk')) out.push(rel)
  }
  return out
}

const files = walk(DIST).sort()
const h = crypto.createHash('sha256')
for (const f of files) {
  h.update(f)
  h.update(fs.readFileSync(path.join(DIST, f)))
}
const version = h.digest('hex').slice(0, 12)

const urls = ['/', ...files.map((f) => '/' + f)]
const sw = `// مُولّد آليًا بواسطة scripts/build-sw.mjs — متعدّلش الملف ده بإيدك
const VERSION = '${version}'
const CACHE = 'tawreed-' + VERSION
const ASSETS = ${JSON.stringify(urls, null, 2)}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // أي حاجة بره الموقع (الـWorker بتاع المزامنة) بتعدي على الشبكة زي ما هي
  if (url.origin !== self.location.origin) return

  // تحميل الـAPK: شبكة على طول، من غير كاش
  if (url.pathname.endsWith('.apk')) return

  // الصفحة: الشبكة الأول (عشان النشر الجديد يوصل)، ولو مفيش نت نرجع النسخة المحفوظة
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const cp = r.clone()
          caches.open(CACHE).then((c) => c.put('/index.html', cp)).catch(() => {})
          return r
        })
        .catch(() => caches.match('/index.html').then((hit) => hit || caches.match('/')))
    )
    return
  }

  // الأصول: من الكاش الأول (أسماؤها فيها بصمة، فمفيش خطر نسخة قديمة)
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req).then((r) => {
        if (r && r.ok && r.type === 'basic') {
          const cp = r.clone()
          caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {})
        }
        return r
      })
    })
  )
})
`
fs.writeFileSync(path.join(DIST, 'sw.js'), sw)
console.log('sw.js written, version', version, 'files', urls.length)
