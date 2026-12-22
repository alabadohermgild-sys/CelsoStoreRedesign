# Celso Store

Online ordering for a neighborhood store: shop, pickup or delivery, GCash cash-in and cash-out, order tracking and an admin panel.

## Deploy on Vercel Herm ya

**1. Retire the old secrets first.** The previous version shipped the JSONBin key and admin password inside the website, so treat both as public.

**2. Add a database.** In your Vercel project: Storage → add **Upstash Redis** and connect it to the project. This sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.

**3. Add environment variables** (Project → Settings → Environment Variables):

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | A new, long password. Required. |
| `SESSION_SECRET` | Any long random text. Recommended. |

**4. Copy your old data** (once, before customers use the new site). Run on your computer with the old JSONBin ID and key and the new Redis values:

```
JSONBIN_ID=... JSONBIN_KEY=... KV_REST_API_URL=... KV_REST_API_TOKEN=... node scripts/migrate-jsonbin.js
```

**5. Deploy.** Then change the JSONBin master key, or delete the old bin, so the leaked key stops working.

## Run on your computer

```
npm install
ADMIN_PASSWORD=choose-one npm run local
```

Open http://localhost:3001. Without Redis variables, data is kept in memory and cleared when the server stops.
On Windows PowerShell: `$env:ADMIN_PASSWORD="choose-one"; npm run local`

## Where things live

| What | Where |
|---|---|
| Store name, GCash number, fees, delivery zones | `src/data/store.json` |
| Starter products (used only for an empty database) | `src/data/catalog.json` |
| Server: orders, GCash, products, sign-in | `api/` |
| Screens | `src/components/` |
| Colors, type and layout | `src/styles.css` (tokens at the top) |

Terms of Service and Privacy Policy text is in `src/components/Footer.js`.
