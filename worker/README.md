# توريد — Worker API

Cloudflare Worker فوق D1، والشغل كله على مستوى الصف:

- `GET /api/sync/:id?since=N` — كل الصفوف اللي اتغيّرت بعد `N` (لحد 500 لكل جدول).
- `POST /api/sync/:id` — دفعة تغييرات `{deviceId, since, changes:[{table,id,op,updatedAt,data}]}`،
  بترجّع `{seq, applied, rejected, changes}`. آخر كتابة بتغلب (LWW) على `updated_at`.
- `GET /api/health` — فحص سريع للجداول.
- كل الطلبات لازم `x-app-key`.

## النشر

```bash
export CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=...
npx wrangler d1 execute tawreed-db --remote --file schema.sql
npx wrangler deploy
```
