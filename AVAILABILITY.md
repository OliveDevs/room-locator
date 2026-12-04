# Live availability

Item pages show how many copies are in right now, straight from the CMU library catalog, for example **3 of 5 available for checkout**. Search results show the same in a short line on each card, and **Only what's in right now** filters to items with a copy in. When every copy of something is out, its page lists similar things that are in.

The numbers are only ever the catalog's, and only for copies on the Lending desk shelves (Alma library `IDeATe`, location `BASEMENT`, shown as "Lending Desk - Hunt A29"). A copy the catalog files somewhere else, such as IDeATe's DAMAGED location, is listed in the data but not counted. If the catalog can't be reached, or gives no count, the page says so and links to the catalog. It never turns a missing number into zero.

| Colour | Means |
|---|---|
| Green | In. More than one copy, or the only copy |
| Amber | One copy left of several, or under a third of the copies |
| Red | All copies checked out or unavailable |
| Gray | Unknown: the catalog didn't answer, gave no count (Alma's `check_holdings`), has no copies at the Lending desk, or doesn't list the item |

The words always say the same thing as the colour.

## Where the numbers come from

We tested every route on Dec 4, 2026, with a handful of requests each.

| Source | Works without a key? | What it gives | Used? |
|---|---|---|---|
| **Alma SRU** (`cmu.alma.exlibrisgroup.com/view/sru/01CMU_INST`) | Yes. CMU has it switched on, with availability | For each record and shelf location: copies (`AVA $f`), copies not available (`$g`), status (`$e`). Up to 50 records per request (about 3 seconds). Sends `Access-Control-Allow-Origin: *`, so browsers may call it. Allowed by the catalog's robots.txt | **Yes** |
| Alma REST API (`api-na.hosted.exlibrisgroup.com/almaws/v1/bibs/…/items`) | No: `UNAUTHORIZED`, needs an API key | Every copy: in place or not, on loan or in repair | Ready in the Worker, waiting for a key |
| Primo Search API (`/primo/v1/search`) | No: `UNAUTHORIZED`, needs an API key | Search results, same summary as SRU | No |
| The catalog page itself (`/discovery/fulldisplay`) | The page loads, but it is an app shell; the copy list comes from `/primaws/rest/priv/ILSServices/…` | Copy list | **No.** robots.txt disallows `/primaws` for all automated use, and it is an internal, undocumented interface |
| Discovery Showcase | A Primo widget library staff configure in Alma | Carousels of records, no counts | No |

What SRU cannot tell us:

- **Which copies are checked out.** `$g` counts every copy that isn't available: on loan, in repair, in transit, missing. So the site says "checked out or unavailable", never just "checked out".
- **Copy by copy.** SRU has no item-level records. That needs the Alma REST API.

Usage notes from Ex Libris: each institution chooses whether SRU returns availability (CMU does), SRU is not supported for bulk export of records, and one SRU answer holds at most 50 records. The site asks only about the 313 records it links to, 50 at a time, a few requests at once, and reuses answers for 5 minutes.

## How the site gets them

`avail-core.js` reads an SRU answer into counts. `avail.js` puts them on the page. Both the site and the Worker use the same `avail-core.js`.

1. **Through the Worker** (when `api` is set at the top of `avail.js`): one shared, cached lookup for everyone. See `availability-worker/README.md`.
2. **Straight from the browser** (while `api` is empty): the browser asks SRU itself. Each visitor's answers are kept for 5 minutes in that browser tab.

Item pages ask for one record. Cards ask only when they scroll into view, gathered into one request. The filter asks about every match at once, 50 to a request; for the whole list that is 7 requests, about 5 seconds the first time, then nothing for 5 minutes however much someone types. A record whose lookup failed isn't asked about again for 60 seconds, so a catalog outage can't turn typing into a stream of retries.

On Dec 4, 2026 the 313 linked records read: 275 in, 13 limited, 20 all out, 5 unknown (4 with no physical copies, 1 with no count). Two records also list a copy in DAMAGED, which is left out.

## Demo numbers

Add `?avail=demo` to any link (for example `https://olivedevs.github.io/room-locator/?avail=demo#iace16f`). Every number is made up, steady per item, and labelled **Demo numbers, not live** on item pages and in the filter's count. It shows all four colours and the copy-by-copy list, which live data can't show until there is an API key. Remove `?avail=demo` for the real catalog.

## Turning it off

- One visit: add `?avail=off`.
- For everyone: set `enabled: false` at the top of `avail.js`. Pages go back to exactly how they were: the "See if it's in right now" catalog link in the shelf box, no counts, no filter.
- Undo the whole change: `git revert` the commit that added it. Nothing else depends on it.

## What CMU Libraries could add

Only needed for copy-by-copy status and a true checked-out count. Everything else works now.

- **An Alma API key** with **Bibs: read-only** permission, for the production environment, from CMU Libraries' Alma administrators (they create it in the Ex Libris Developer Network). It goes into the Worker as a secret (`npx wrangler secret put ALMA_API_KEY`), never into the website. With it, item pages list each copy as in, checked out, or the reason it's unavailable. Usage: one call per item page view at most every 5 minutes per item, far under Alma's daily limit.
- A word from the Libraries that SRU lookups at this level are fine with them. Nothing we found restricts it, but it is their server.

## Files

- `avail-core.js`: reads the catalog's answer. Shared with the Worker.
- `avail.js`: the item page block, card lines, the filter, demo mode, the on/off switch.
- `avail.css`: colours (light and dark) and layout.
- `availability-worker/`: the Cloudflare Worker, its tests and the real catalog answers they use.
