// Tab-by-tab probe: opens each nav screen at two widths and measures overflow.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const DIST = '/tmp/tawreed/dist'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }

const server = http.createServer((req, res) => {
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
await new Promise((r) => server.listen(8098, r))

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars'],
})

for (const vp of [{ w: 320, h: 568, dpr: 1, tag: '320' }, { w: 480, h: 854, dpr: 1.5, tag: '480' }]) {
  const page = await browser.newPage()
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: vp.dpr, isMobile: true, hasTouch: true })
  await page.goto('http://127.0.0.1:8098/', { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {})
  await new Promise((r) => setTimeout(r, 1500))
  const labels = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.nav-btn')).map((b) => (b.innerText || '').trim().replace(/\s+/g, ' ')))
  for (let i = 0; i < labels.length; i++) {
    const res = await page.evaluate((idx) => {
      const btns = document.querySelectorAll('.nav-btn')
      const b = btns[idx]
      if (!b) return null
      b.scrollIntoView({ block: 'nearest', inline: 'center' })
      b.click()
      return true
    }, i)
    if (!res) continue
    await new Promise((r) => setTimeout(r, 500))
    const m = await page.evaluate(() => {
      const de = document.documentElement
      const vw = window.innerWidth
      let wide = 0
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 && r.height === 0) continue
        if (el.closest && el.closest('.navigation')) continue
        if (r.right > vw + 1 || r.left < -1) wide++
      }
      return { vw, scrollW: de.scrollWidth, wide, text: (document.querySelector('.page-title, h1, h2')?.innerText || '').slice(0, 30) }
    })
    const name = `${vp.tag}-tab${i}`
    await page.screenshot({ path: `/downloads/tab-${name}.png` })
    console.log(`${name}  ${labels[i].slice(0, 22).padEnd(22)} vw=${m.vw} scrollW=${m.scrollW} wide=${m.wide}`)
  }
  await page.close()
}
await browser.close()
server.close()
