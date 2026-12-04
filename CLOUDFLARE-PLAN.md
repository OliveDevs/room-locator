# What Cloudflare could do next

An evaluation, not a migration plan. GitHub stays the source of truth and the place the console, the printed QR codes and the manuals point to. Each idea below is judged on whether it fixes a real weakness of the current setup, fits the free plan, and can be handed to Lending without a student maintaining it.

## Where things stand

- The public site is static files on GitHub Pages.
- Staff save by writing to the repository with one shared GitHub fine-grained token. The token sits in `key.json`, locked with a passcode (PBKDF2, AES-GCM). Roles (student staff, manager) are checked in the browser, so anyone with a working passcode has the same write access underneath (STAFF-GUIDE.md says so).
- A save shows on the site about a minute later.
- `meaning.json` (smart search) is rebuilt by hand with `node tools/build-meaning.mjs`.
- History: `pending.json`, `history/`, daily `editions/`, and GitHub's own history of every file.

## Recommendations

| Idea | Fixes | Verdict |
|---|---|---|
| Staff sign-in with Cloudflare Access, in front of a staff Worker | Shared passcodes; roles only enforced in the browser | **Do first**, together with the next row |
| GitHub credentials only inside that Worker | A write token handed to every staff device | **Do first** |
| Change log with who made each change, and one-click restore | History doesn't say which person saved | **Do with the two above**: it comes almost free |
| Instant inventory updates | About a minute before a save shows | **Later, maybe never**: the staff page already covers the gap |
| Automatic rebuild of the smart search index | Someone has to remember to run the script | **Yes, but with GitHub Actions**, not Cloudflare |
| Long-term ownership | Accounts tied to students | **Needed whatever else happens** |

### Staff sign-in and server-side GitHub credentials

A Worker (say `staff-api`) takes save requests from `staff.html`, checks them, and commits to GitHub itself. Cloudflare Access sits in front of it and signs people in; the free plan covers up to 50 users, enough for Lending staff.

- **Sign-in**: Access can send a one-time code to an `@andrew.cmu.edu` address with no setup from CMU. Signing in with CMU's own login (Shibboleth/SAML) is possible too, but CMU Computing Services would have to register the app.
- **Roles on the server**: the Worker reads the signed-in email from Access and looks it up in a staff list (`access.json` already holds roles). A student staff member can't make a manager change by editing the page.
- **The GitHub credential**: a GitHub App installed only on this repository, its private key stored as a Worker secret. App tokens last an hour and belong to the App, not to a student. `key.json` and the shared passcodes can then be retired.
- **Checks before saving**: the Worker can refuse a `data.json` that drops most items or breaks the console's format, which the browser can't enforce today.
- **What changes for staff**: they sign in with their Andrew ID email instead of typing a passcode. The console's staff codes would need a new way in (a device token per console, also held by the Worker). That firmware change is the biggest cost here.

### Change history and rollback

Once the Worker knows who is saving, every commit can carry that name and the reason typed on the staff page. "Restore this edition" on the staff page becomes one Worker call that commits the old `editions/<day>.json` back as `data.json`. GitHub's history remains the full record; nothing new needs storing.

### Instant updates

The Worker could keep the newest `data.json` in KV and the public site could read from it first, with the GitHub Pages copy as the fallback. It removes the one-minute delay, but adds a second copy of the inventory that can drift from the one the console reads. Not worth it unless staff find the delay a real problem.

### Smart search index

The site's search embeds a visitor's words with all-MiniLM-L6-v2 in the browser, so the item vectors must come from the same model, which `tools/build-meaning.mjs` already uses. A GitHub Actions workflow can run that script whenever `data.json` or `kits.json` changes and commit `meaning.json`. Free for a public repository, no new platform, and no model to re-host. A Cloudflare Worker would need a different embedding model, which would break the match with the browser.

### Ownership

- Move the repository to an IDeATe GitHub organization (STAFF-GUIDE.md already asks for this before the owner leaves).
- Create the Cloudflare account under a Lending shared address, with at least two managers as members.
- Keep everything Cloudflare runs in this repository (`availability-worker/`, later `staff-api/`), deployed by `wrangler deploy` or a GitHub Action, so the code and its history stay with the site.
- Everything here fits the free plans: Workers (100,000 requests a day), KV, Access (50 users), GitHub Actions. Nothing needs a card on file.

## Order

1. Deploy the availability Worker (`availability-worker/README.md`). It is independent and already tested.
2. GitHub Actions rebuild of `meaning.json`. Small, no risk.
3. Move the repository to an IDeATe organization; set up the shared Cloudflare account.
4. `staff-api` Worker with Access sign-in, a GitHub App, server-side roles and the change log. Staff page first, console last.
