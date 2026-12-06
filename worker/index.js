// توريد — Worker API فوق D1. القراءة والكتابة كلها على مستوى الصف (/api/sync).
import { applyChanges, readSince, TABLES } from './sync.js'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'content-type,x-app-key',
  'Access-Control-Max-Age': '86400',
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  })

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })

    if (url.pathname === '/api/health') {
      let tables = 0
      let ok = false
      try {
        const t = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf%'").first()
        tables = t ? t.n : 0
        ok = tables >= Object.keys(TABLES).length + 1
      } catch (e) {}
      return json({ ok, tables, version: '1' })
    }

    if (request.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'unauthorized' }, 401)

    const m = url.pathname.match(/^\/api\/sync\/([A-Za-z0-9_-]{1,64})$/)
    if (!m) return json({ error: 'not_found' }, 404)
    const id = m[1]

    if (request.method === 'GET') {
      const since = Number(url.searchParams.get('since')) || 0
      const page = await readSince(env, id, since)
      return json({ seq: page.max, changes: page.changes })
    }

    if (request.method === 'POST') {
      let body
      try {
        body = await request.json()
      } catch (e) {
        return json({ error: 'bad_json' }, 400)
      }
      if (!body || !Array.isArray(body.changes)) return json({ error: 'bad_changes' }, 400)
      const res = await applyChanges(env, id, body)
      const page = await readSince(env, id, Number(body.since) || 0)
      return json({ ...res, seq: page.max, changes: page.changes })
    }

    return json({ error: 'method_not_allowed' }, 405)
  },
}
