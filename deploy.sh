#!/bin/bash
# نشر توريد: D1 + Worker + Pages. يحتاج CLOUDFLARE_API_TOKEN فيه D1:Edit و Workers Scripts:Edit و Pages:Edit.
set -euo pipefail
export CLOUDFLARE_ACCOUNT_ID=b777410453465a9f6436839f77697662
: "${CLOUDFLARE_API_TOKEN:?put the token in CLOUDFLARE_API_TOKEN}"
DB=tawreed-db

id=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/d1/database" \
  | jq -r --arg n "$DB" '.result[]? | select(.name==$n) | .uuid' | head -1)

if [ -z "$id" ]; then
  echo "== create $DB"
  id=$(curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
    "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/d1/database" -d "{\"name\":\"$DB\"}" \
    | jq -r '.result.uuid')
fi
echo "d1 id: $id"

sed -i "s/database_id = \".*\"/database_id = \"$id\"/" worker/wrangler.toml
grep database_id worker/wrangler.toml

cd worker
npx wrangler@3 d1 execute "$DB" --remote --file schema.sql -y
npx wrangler@3 deploy
cd ..

npm run build
npx wrangler@3 pages deploy dist --project-name tawreed --branch main --commit-dirty=true
