// ينشئ حزمة OTA من مجلد dist ويحدّث manifest.json
// Usage: npm run ota:pack -- 1.0.0-ui.1
// Env: OTA_BASE_URL (default https://raw.githubusercontent.com/altawreed/tawreed/main/ota)
import JSZip from 'jszip'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const version = process.argv[2]
if (!version) {
  console.error('usage: npm run ota:pack -- <version>   e.g.  npm run ota:pack -- 1.0.0-ui.1')
  process.exit(1)
}

const DIST = 'dist'
const OUT = 'ota'
const BASE = (process.env.OTA_BASE_URL || 'https://raw.githubusercontent.com/altawreed/tawreed/main/ota').replace(/\/+$/, '')

if (!fs.existsSync(DIST)) {
  console.error('dist/ غير موجود — شغّل npm run build أولاً')
  process.exit(1)
}

const zip = new JSZip()

function walk(dir, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) walk(full, rel)
    else zip.file(rel, fs.readFileSync(full))
  }
}
walk(DIST)

const buffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 9 },
})

fs.mkdirSync(OUT, { recursive: true })
const fileName = `tawreed-${version}.zip`
fs.writeFileSync(path.join(OUT, fileName), buffer)

const checksum = crypto.createHash('sha256').update(buffer).digest('hex')
const manifest = {
  version,
  url: `${BASE}/${fileName}`,
  checksum,
  size: buffer.length,
  builtAt: new Date().toISOString(),
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

console.log(`ota/${fileName}  ${(buffer.length / 1024).toFixed(1)} KB`)
console.log(`sha256 ${checksum}`)
console.log(`manifest -> ${BASE}/manifest.json`)
