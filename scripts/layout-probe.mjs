// Layout probe: renders the built UI at several Android screen sizes/densities
// and reports horizontal overflow, tap-target sizes and text scaling.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const DIST = '/tmp/tawreed/dist'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
  '.json': 'application/json', '.woff2': 'font/woff2' }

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

const DEVICES = [
  { name: '320x568-mdpi-small', w: 320, h: 568, dpr: 1 },
  { name: '360x640-2x', w: 360, h: 640, dpr: 2 },
  { name: '393x851-2.75x', w: 393, h: 851, dpr: 2.75 },
  { name: '411x891-2.6x', w: 411, h: 891, dpr: 2.625 },
  { name: '480x854-jellystar', w: 480, h: 854, dpr: 1.5 },
  { name: '800x1280-tablet', w: 800, h: 1280, dpr: 2 },
]

await new Promise((r) => server.listen(8099, r))

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars'],
})

const results = []
for (const d of DEVICES) {
  const page = await browser.newPage()
  await page.setViewport({ width: d.w, height: d.h, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: true })
  await page.goto('http://127.0.0.1:8099/', { waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {})
  await new Promise((r) => setTimeout(r, 1800))
  const m = await page.evaluate(() => {
    const de = document.documentElement
    const vw = window.innerWidth
    const wide = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (r.right > vw + 1 || r.left < -1) {
        wide.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40),
          left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) })
      }
    }
    const taps = []
    for (const el of document.querySelectorAll('button, a, [role=button], input, select')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (r.height < 40 || r.width < 40) taps.push({ tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height) })
    }
    return {
      vw, vh: window.innerHeight,
      docScrollWidth: de.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      hOverflow: de.scrollWidth > vw + 1,
      overflowCount: wide.length,
      overflowSample: wide.slice(0, 6),
      smallTapCount: taps.length,
      smallTapSample: taps.slice(0, 6),
      rootChildren: document.getElementById('root')?.children.length ?? 0,
      bodyFont: getComputedStyle(document.body).fontSize,
      dir: de.getAttribute('dir'),
      lang: de.getAttribute('lang'),
    }
  })
  const shot = `/downloads/layout-${d.name}.png`
  await page.screenshot({ path: shot })
  results.push({ ...d, ...m, shot })
  await page.close()
}

await browser.close()
server.close()
fs.writeFileSync('/tmp/layout-report.json', JSON.stringify(results, null, 2))
for (const r of results) {
  console.log(`${r.name.padEnd(22)} vw=${r.vw} scrollW=${r.docScrollWidth} overflow=${r.hOverflow} wideEls=${r.overflowCount} smallTaps=${r.smallTapCount} font=${r.bodyFont} root=${r.rootChildren}`)
}
console.log('shots in /downloads/layout-*.png')
