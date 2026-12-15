#!/usr/bin/env python3
"""Makes the SD card files for the Room Locator console (v5) from the website's item list.

    python3 make_card.py                      reads the website files two folders up, writes "SD card files" here
    python3 make_card.py  site_folder         reads data.json, room.json and codes.json from that folder
    python3 make_card.py  site_folder  out    ... and writes the card files into the folder "out"
    python3 make_card.py  https://olivedevs.github.io/room-locator      reads the live website instead

Nothing to install: plain Python 3.

What it writes (the console's own notes at the top of RoomLocatorV5.ino describe the same files):
    UNITS.TSV   code, name, first light, how many lights, then its box on the map (x0 y0 x1 y1)
    BOARDS.TSV  unit code, the grooves that have a board (like 1,2,3,5)
    KINDS.TSV   category, type, name, unit, shelf, copies, good for, what it is
    TYPES.TSV   category, type, how many kinds, where its first kind starts in KINDS.TSV
    CODES.TSV   barcode, where its kind starts in KINDS.TSV

Then send them to the console with push_card.py (the card stays in the console):
    python3 push_card.py "SD card files"
and, for one-by-one files the console normally looks after itself:
    python3 push_card.py "SD card files/BOARDS.TSV"

IMPORTANT, read before loading these onto a console that is already in use:
  - This is for a NEW console or a clean reload. The files hold the website's list as it is now, so the console's own
    list of changes (MOVES.TSV) must be empty, or its old changes are played back a second time over the new list.
    After sending the files type @CLEARMOVES in the Arduino Serial Monitor (115200 baud).
  - It never writes STAFF.TSV. A console with no STAFF.TSV uses the starting PIN from the manual; change it at the console.
  - Anything still "waiting for the console" on the staff page is already in these files. After a clean reload, mark
    those as done on the staff page so they are not sent again.

Made with help from Claude (Anthropic).
"""
import json, os, sys, urllib.request

CATS = ['Photo & Video', 'Audio', 'Lighting', 'Computing', 'Virtual Reality', 'Soft Tech', 'Shop & Tools', 'Cables & More']
NAME_MAX, TEXT_MAX, LINE_MAX = 58, 90, 199      # the console's limits: its line buffer is 200 letters
UNIT_CODE_MAX, UNIT_NAME_MAX, TYPE_MAX, CODE_MAX = 4, 14, 27, 39

here = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..')
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, 'SD card files')

def load(name):
    if src.startswith('http'):
        with urllib.request.urlopen(src.rstrip('/') + '/' + name, timeout=60) as r: return json.load(r)
    with open(os.path.join(src, name), encoding='utf-8') as f: return json.load(f)

def name_code(s):                               # the same short code the console and the website make from a name
    h = 2166136261
    for b in s.encode('latin-1', 'replace'): h ^= b; h = (h * 16777619) & 0xFFFFFFFF
    return format(h & 0xFFFFFF, '06x')

def clean(s, most=None):                        # one line, no tabs, plain letters only (the screen has no accents)
    s = ' '.join(str(s if s is not None else '').replace('\t', ' ').split())
    s = s.encode('ascii', 'replace').decode('ascii')
    return s[:most].rstrip() if most else s

data, room, codes = load('data.json'), load('room.json'), load('codes.json')
notes, stop = [], []

# ---- units and boards
units = room['units']
unit_by = {u['code']: u for u in units}
unit_lines, board_lines = [], []
for u in units:
    code, name = clean(u['code']), clean(u['name'])
    if len(code) > UNIT_CODE_MAX: stop.append(f'unit code "{code}" is longer than {UNIT_CODE_MAX} letters')
    if len(name) > UNIT_NAME_MAX: stop.append(f'unit name "{name}" is longer than {UNIT_NAME_MAX} letters')
    shelves = int(u.get('shelves') or 0)
    if shelves > 16: stop.append(f'{code} has {shelves} lights; the console handles 16 a unit')
    f = [code, name, str(int(u.get('first') or 0)), str(shelves)]
    if u.get('rect') and shelves: f += [str(int(v)) for v in u['rect']]
    unit_lines.append('\t'.join(f))
    if shelves: board_lines.append(code + '\t' + ','.join(str(b) for b in sorted(u.get('boards') or range(1, shelves + 1))))
if len(units) > 20: stop.append(f'{len(units)} units; the console holds 20')

# ---- kinds, in the order of the type list (the website's "add an item" codes name a type by its place in that list)
types = [[int(c), clean(t)] for c, t in room['types']]
for c, t in types:
    if len(t) > TYPE_MAX: stop.append(f'type "{t}" is longer than {TYPE_MAX} letters')
place = {(c, t.lower()): i for i, (c, t) in enumerate(types) if t}
groups = [[] for _ in types]
seen = {}
for k in data['kinds']:
    if k['c'] not in CATS: stop.append(f'{k["n"]}: unknown category "{k["c"]}"'); continue
    c, t = CATS.index(k['c']), clean(k['t'])
    if (c, t.lower()) not in place:              # a type the room file does not list yet: it goes at the end
        place[(c, t.lower())] = len(types); types.append([c, t]); groups.append([])
        notes.append(f'type "{t}" ({k["c"]}) was not in room.json, so it was added at the end of TYPES.TSV')
    name = clean(k['n'], NAME_MAX)
    if name != clean(k['n']): notes.append(f'name shortened to {NAME_MAX} letters: {name}')
    h = name_code(name)
    if h in seen: stop.append(f'"{name}" and "{seen[h]}" make the same name code {h}: rename one on the website')
    seen[h] = name
    if k.get('h') and k['h'] != h: notes.append(f'{name}: the website calls it {k["h"]} but the console will make {h} (moves sent from the website would miss it)')
    u = unit_by.get(k['u'])
    shelf = int(k.get('s') or 0)
    if not u: stop.append(f'{name}: unit "{k["u"]}" is not in room.json'); continue
    lit = int(u.get('shelves') or 0)
    if lit and not 1 <= shelf <= lit: notes.append(f'{name}: shelf {shelf} is outside {u["code"]} (1 to {lit}); the console will say Ask at the desk')
    if not lit: shelf = 0
    groups[place[(c, t.lower())]].append((name.lower(), [str(c), t, name, u['code'], str(shelf), str(max(0, int(k.get('x') or 0))), clean(k.get('g'), TEXT_MAX), clean(k.get('d'), TEXT_MAX)], h))

kinds_bytes, type_lines, where, pos = [], [], {}, 0
for (c, t), g in zip(types, groups):
    type_lines.append(f'{c}\t{t}\t{len(g)}\t{pos}')
    for _, f, h in sorted(g, key=lambda x: x[0]):
        line = '\t'.join(f)
        if len(line) > LINE_MAX: stop.append(f'{f[2]}: its line is {len(line)} letters, more than the console reads ({LINE_MAX})')
        b = (line + '\n').encode('ascii')
        where[h] = pos; kinds_bytes.append(b); pos += len(b)

# ---- barcodes
code_lines, lost = [], 0
for code, h in sorted(codes['codes'].items()):
    code = str(code).replace('\t', ' ').strip('\r\n').upper()   # kept exactly as the sticker reads, double spaces and all
    if not code.isascii(): notes.append(f'barcode left out, it has letters the console cannot read: {code}'); continue
    if h not in where: lost += 1; continue
    if len(code) > CODE_MAX: notes.append(f'barcode left out, longer than {CODE_MAX} letters: {code}'); continue
    code_lines.append(f'{code}\t{where[h]}')
if lost: notes.append(f'{lost} barcodes left out: their item is not in the website\'s list any more')
no_code = [seen[h] for h in where if h not in set(codes['codes'].values())]

if stop:
    print('Stopped. Nothing was written. Fix these first:'); [print('  -', s) for s in stop]; sys.exit(1)

os.makedirs(out, exist_ok=True)
def write(name, body): open(os.path.join(out, name), 'wb').write(body)
write('UNITS.TSV', ('\r\n'.join(unit_lines) + '\r\n').encode('ascii'))
write('BOARDS.TSV', ('\r\n'.join(board_lines) + '\r\n').encode('ascii'))
write('KINDS.TSV', b''.join(kinds_bytes))                       # no \r in this one: the other two files point into it by byte
write('TYPES.TSV', ('\n'.join(type_lines) + '\n').encode('ascii'))
write('CODES.TSV', ('\n'.join(code_lines) + '\n').encode('ascii'))

gone = sum(1 for g in groups for _, f, _ in g if f[5] == '0')
print(f'Wrote 5 files to {out}')
print(f'  {len(kinds_bytes)} items ({gone} taken out of Lending, kept with 0 copies), {sum(1 for t in types if t[1])} types, {len(units)} units, {len(code_lines)} barcodes')
print(f'  KINDS.TSV is {pos} bytes; longest line {max(len(b) for b in kinds_bytes) - 1} letters')
if no_code: print(f'  {len(no_code)} items have no barcode, so they can be looked up but not scanned: ' + ', '.join(sorted(no_code)[:8]) + (' ...' if len(no_code) > 8 else ''))
for n in notes: print('  note:', n)
print('Next: python3 push_card.py "' + out + '"   then @CLEARMOVES if this console was already in use (see the top of this file).')
