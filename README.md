# IDeATe Lending item guides

A student-made, unofficial guide to 382 entries in the IDeATe Lending inventory. Names were checked against the October 2026 Lending Office inventory and the current Room Locator v5.3 SD snapshot. The public CMU catalog was checked for model details; some records still do not identify a precise version. Locations are a snapshot; item pages show live availability from the library catalog. Ask staff for the current shelf, kit contents, and checkout due date.

Each guide has what to gather, first steps, and a link to the maker's manual or a video walkthrough where we could find one that really matches the model. Photos are shown only when they are the right kind of thing (an exact model photo or a clearly labeled representative one); otherwise the page says "No photo yet" instead of showing the wrong item.

[Read the Room Locator project documentation](https://olivedevs.github.io/room-locator/documentation/) for the quick-start guide, build instructions and 60-223 project write-up.

## AI use

This project was built with generative AI: Claude (Anthropic), Claude Opus 5.5 from Oct 27 to Nov 15, 2026, then Claude Fable 5.2 through Dec 3, 2026.

Gauri wrote the starting console code, a lookup test on the LCD. We gave that to Claude and built the rest back and forth: we decided what the console, website and staff pages should do and how each feature should work, Claude wrote the code for each change, and we tested every version on the real console in Lending, found what broke and brought it back to fix.

What we did: designed the system (an address for every spot in the real Lending office, which item lives on which shelf, QR codes for moving things, the lights, and the console with its scanner, keyboard and buttons), redesigned it after the Nov 9 critique, built and wired the hardware, modelled the room in Fusion 360, laser-cut the units and console, installed the console in Lending and tested it there, and decided every feature and change.

Loki, the dog on the console and the site, is Diana's dog. His pictures were made with ChatGPT's image tool.

The full disclosure, with example prompts, is at the top of `firmware/RoomLocatorV5/RoomLocatorV5.ino`.

## Room Locator manuals

| Audience | Read on screen | Print as a booklet |
| --- | --- | --- |
| Staff | [Staff manual](manuals/room-locator-staff-manual-v2.pdf) | [Staff booklet](manuals/room-locator-staff-manual-v2-print.pdf) |
| Students | [Student guide](manuals/room-locator-guide-v2.pdf) | [Student booklet](manuals/room-locator-guide-v2-print.pdf) |
| Lending managers | [Features guide](manuals/room-locator-features-guide.pdf) | [Features booklet](manuals/room-locator-features-guide-print.pdf) |

[Staff tools and printing instructions](https://olivedevs.github.io/room-locator/staff.html#manuals)

## Files

- `index.html`, `styles.css`, `app.js`: public site.
- `avail-core.js`, `avail.js`, `avail.css`: live availability from the CMU library catalog on item pages and in search. How it works, what was tested and how to switch it off: [AVAILABILITY.md](AVAILABILITY.md).
- `availability-worker/`: the optional Cloudflare Worker that caches those lookups for everyone. Deploy and rollback: [its README](availability-worker/README.md).
- `CLOUDFLARE-PLAN.md`: what else Cloudflare could help with (staff sign-in, keeping the GitHub key off staff devices, change history) and what it shouldn't.
- `data.json`: inventory, stable `h` QR identifiers, and item locations.
- `photos.json`: image mapping with source/license links. Original SVG illustrations are in the repository root.
- `meaning.json`: the smart project search's index. A small free language model (all-MiniLM-L6-v2) turns every item and kit into numbers; the browser loads the same model when someone uses "By project or use" and finds the closest items. Items added on the staff page are embedded in the browser on the fly, so the smart search finds them without a rebuild. Rebuilding only bakes them into the file so that work is not repeated each visit: `cd tools && npm install`, then `node tools/build-meaning.mjs`.
- `room.json`: geometry, board positions and the console's type list from the Room Locator SD snapshot.
- `staff.html`, `staff.js`: staff tools. Make QR codes the Room Locator console reads (move a thing, move a shelf, add a new item) and download a `data.json` update for a new item's guide.
- `room3d.js`: the 3D model of the room on the staff page. Click a shelf to pick where something goes.
- `firmware/RoomLocatorV5/RoomLocatorV5.ino`: the Arduino Mega code for the console.
- `diagrams/`: the block diagram and schematic (draw.io sources and PNG exports).
- `docs-photos/`: photos used in the class documentation.
- `STAFF-GUIDE.md`: transfer, publishing, maintenance, and photo instructions.
- `SHELF-MOVES.md`: the phone codes, the shelf rules, and the staff PIN.

Preview locally with `python3 -m http.server` in this directory. Opening `index.html` as a file will not load the JSON.

Printed `?i=<code>` QR links remain stable when the list is edited. Hash links of the form `#kN` depend on list order, so use QR codes for permanent item labels.

The official policy source is https://ideate.cmu.edu/resources/lending/index.html. This site is not an official policy or checkout service.
