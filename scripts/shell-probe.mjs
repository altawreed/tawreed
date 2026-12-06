// Shell probe: serves the built UI from https://localhost (the Capacitor WebView origin),
// opens every screen, checks overflow, and proves the API read + write path.
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const DIST = '/tmp/tawreed/dist'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
  '.apk': 'application/vnd.android.package-archive' }
const K = '9c1e7a4b2d8f6035a7c2e9b4d1f80735'
const API = 'https://tawreed-api.bodda7449.workers.dev'

const server = https.createServer(
  { key: fs.readFileSync('/tmp/lk.pem'), cert: fs.readFileSync('/tmp/lc.pem') },
  (req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0])
    if (p === '/') p = '/index.html'
    const file = path.join(DIST, p)
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(fs.readFileSync(path.join(DIST, 'index.html')))
      return
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
    res.end(fs.readFileSync(file))
  })
await new Promise((r) => server.listen(8443, r))

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 393, height: 851, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true })

const errs = []
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errs.push('[console] ' + m.text().slice(0, 160)) })
page.on('requestfailed', (r) => errs.push('[failed] ' + r.url().slice(0, 90) + ' :: ' + r.failure()?.errorText))

await page.goto('https://localhost:8443/', { waitUntil: 'networkidle2', timeout: 40000 }).catch((e) => errs.push('[goto] ' + e.message))
await new Promise((r) => setTimeout(r, 4000))

const state0 = await page.evaluate(() => ({
  chip: document.querySelector('.sync-badge')?.innerText || '',
  idb: null,
}))
const idb = await page.evaluate(() => new Promise((res) => {
  const rq = indexedDB.open('tawreed')
  rq.onsuccess = () => { const c = rq.result.transaction('rec').objectStore('rec').count(); c.onsuccess = () => res(c.result); c.onerror = () => res(-1) }
  rq.onerror = () => res(-2)
}))
console.log('origin https://localhost | chip:', state0.chip, '| idb rows:', idb)

const labels = await page.evaluate(() => Array.from(document.querySelectorAll('.nav-btn')).map((b) => b.innerText.trim().replace(/\s+/g, ' ')))
console.log('tabs:', labels.length, labels.join(' | '))

for (let i = 0; i < labels.length; i++) {
  await page.evaluate((idx) => {
    const b = document.querySelectorAll('.nav-btn')[idx]
    if (!b) return
    b.scrollIntoView({ block: 'nearest', inline: 'center' })
    b.click()
  }, i)
  await new Promise((r) => setTimeout(r, 450))
  const m = await page.evaluate(() => {
    const vw = window.innerWidth
    let wide = 0
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (el.closest && el.closest('.navigation')) continue
      if (r.right > vw + 1 || r.left < -1) wide++
    }
    return { scrollW: document.documentElement.scrollWidth, wide, h: document.body.innerText.slice(0, 60).replace(/\s+/g, ' ') }
  })
  await page.screenshot({ path: `/downloads/shell-tab${i}.png` })
  console.log(`tab${i} ${labels[i].padEnd(14)} scrollW=${m.scrollW} wide=${m.wide}`)
}

// edit dialog on the products screen
await page.evaluate(() => document.querySelectorAll('.nav-btn')[1]?.click())
await new Promise((r) => setTimeout(r, 400))
const editOpened = await page.evaluate(() => {
  const btn = document.querySelector('.btn-edit, [data-edit], .edit-btn, button[title*="تعديل"]')
  if (!btn) return 'no edit button found'
  btn.click()
  return 'clicked'
})
await new Promise((r) => setTimeout(r, 600))
const dialog = await page.evaluate(() => {
  const d = document.querySelector('dialog[open], .modal, .sheet, [role=dialog]')
  return d ? (d.innerText || '').slice(0, 80).replace(/\s+/g, ' ') : null
})
await page.screenshot({ path: '/downloads/shell-edit-dialog.png' })
console.log('edit:', editOpened, '| dialog:', dialog)

// API write + read round trip from this origin, isolated workspace
const api = await page.evaluate(async ({ API, K }) => {
  const w = 'diag-' + Date.now()
  const post = await fetch(`${API}/api/sync/${w}`, {
    method: 'POST',
    headers: { 'x-app-key': K, 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId: 'probe', since: 0, changes: [{ table: 'products', id: 'p1', op: 'put', updatedAt: new Date().toISOString(), data: { name: 'probe' } }] }),
  })
  const pj = await post.json()
  const get = await fetch(`${API}/api/sync/${w}?since=0`, { headers: { 'x-app-key': K }, cache: 'no-store' })
  const gj = await get.json()
  return { postStatus: post.status, applied: (pj.applied || []).length, getStatus: get.status, readBack: (gj.changes || []).length }
}, { API, K })
console.log('api:', JSON.stringify(api))
console.log('errors:', errs.length ? errs.slice(0, 6).join(' || ') : 'none')

await browser.close()
server.close()
