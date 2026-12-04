# Availability Worker

A small Cloudflare Worker that looks up CMU library catalog records for the Room Locator and answers with counts. It runs on Cloudflare's free plan.

```
GET /v1/availability?id=991020226786304436
GET /v1/availability?ids=991020226777004436,991020479090704436   (up to 50)
GET /health
```

One record:

```json
{
  "id": "991020226786304436",
  "found": true,
  "title": "Mini Clamp Arm",
  "total": 5,
  "available": 5,
  "unavailable": 0,
  "checkedOut": null,
  "copies": null,
  "locations": [{ "library": "IDeATe", "location": "Lending Desk - Hunt A29", "total": 5, "unavailable": 0, "available": 5 }],
  "source": "alma-sru",
  "retrievedAt": "2026-12-04T06:38:28.898Z",
  "catalogUrl": "https://cmu.primo.exlibrisgroup.com/discovery/fulldisplay?vid=01CMU_INST:01CMU&docid=alma991020226786304436",
  "level": "available"
}
```

- `checkedOut` and `copies` are filled in only with an Alma API key. Without one they are `null`, never a guess.
- Counts cover only the Lending desk (`IDeATe` / `BASEMENT`). Copies elsewhere are in `locations` with `"counted": false`.
- No count from the catalog gives `"reason": "counts-missing"` and `null` numbers, never 0.
- `stale: true` means the catalog didn't answer just now; the numbers are the last good ones, from `retrievedAt`.
- A failed lookup with nothing saved returns HTTP 502 and `"error": "catalog_unavailable"`, with no counts.
- A record the catalog doesn't have returns `"found": false`.

## What it protects

- Only CMU record IDs (`99…4436`), and only ones listed in the site's `photos.json` (`ALLOWLIST_URL`). Anything else gets 400 or 404. It only ever calls the catalog's SRU address, so it can't be used as a proxy.
- Answers are reused for 5 minutes. At most 40 catalog calls a minute per Worker instance, a 30-second pause after a catalog failure, and 60 lookups a minute per visitor.
- Browsers may call it only from the pages in `ALLOWED_ORIGINS`.
- An Alma key, if added, stays a Worker secret and never appears in an answer.

## Test

```sh
cd availability-worker
npm install
npm test                 # 29 tests, using real catalog answers saved in test/fixtures
npm run dev              # runs it at http://localhost:8787 against the live catalog
```

To try the site against it: in the repository folder run `python3 -m http.server 8000`, open `http://localhost:8000/`, and in the browser console run `sessionStorage.clear()`, then set `api: 'http://localhost:8787'` at the top of `avail.js` (or load a page after `window.AVAIL_CONFIG = { api: 'http://localhost:8787' }`).

## Deploy

1. Make a free Cloudflare account. Use a Lending shared email if there is one, so it doesn't belong to one student.
2. `cd availability-worker && npm install && npx wrangler login`
3. Optional, for the "may be out of date" fallback after a restart: `npx wrangler kv namespace create AVAIL_KV`, then paste the id into `wrangler.toml` and uncomment those lines.
4. `npx wrangler deploy`. It prints the address, like `https://room-locator-availability.<account>.workers.dev`.
5. Check it: open `<address>/v1/availability?id=991020226786304436`.
6. In `avail.js`, set `api: '<address>'`, bump `avail.js?v=` in `index.html`, and push. The site now uses the Worker.

If the deploy complains about `[cache]` or `[[ratelimits]]`, delete that block from `wrangler.toml` and deploy again. The Worker works without either.

## Caching, and how to check it after deploying

Four layers, each optional except the first:

| Layer | Where | Tested |
|---|---|---|
| Memory | One Worker instance, while it stays warm | Unit tests, `wrangler dev` |
| Cache API (`caches.default`) | One Cloudflare data center, survives restarts | Unit tests; `wrangler dev` restart answered from it |
| Workers Caching (`[cache] enabled = true`) | In front of the Worker: repeat requests are answered without running it, for 60 s (`Cache-Control`) | Config accepted by Wrangler 4.171 `--dry-run`; can't run locally |
| KV (`AVAIL_KV`) | Everywhere, one entry written at most every 10 minutes | Unit tests |

Cloudflare's documentation used to say the Cache API did nothing on `*.workers.dev`; the current page no longer lists workers.dev among the places it doesn't work, and Workers Caching is documented as working there. Neither could be tried here without an account, so check after deploying:

```sh
U='<address>/v1/availability?id=991020226786304436'
curl -sI "$U" | grep -i -E 'x-avail-source|cf-cache-status'   # first: catalog
curl -sI "$U" | grep -i -E 'x-avail-source|cf-cache-status'   # again: cf-cache-status: HIT means Workers Caching works
```

`X-Avail-Source` says what answered when the Worker ran: `memory`, `cache-api`, `catalog`, `stale` or `error`. After a new deploy, a first request showing `cache-api` (not `catalog`) means the Cache API works on that address. Each deploy starts Workers Caching empty.

## Roll back

- The site: set `api: ''` in `avail.js` (back to asking the catalog from the browser) or `enabled: false` (off), and push.
- The Worker: `npx wrangler rollback` returns to the previous version. `npx wrangler deployments list` shows them.

## Copy-by-copy status

Ask CMU Libraries' Alma administrators for an API key with **Bibs: read-only** permission. Then:

```sh
npx wrangler secret put ALMA_API_KEY
```

Single-item lookups then call `GET /almaws/v1/bibs/{id}/holdings/ALL/items` and return each copy as `available`, `checked_out` (Alma process type `LOAN`) or `unavailable` with Alma's reason. This part is tested against the response shape in Alma's documentation (`test/fixtures/items-api-shape.json`), not against CMU's live API, because there was no key to test with. Check one item by hand after adding the key.
