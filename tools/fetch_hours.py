"""Copies IDeATe Lending's opening hours from IDeATe's own space calendar into hours.json, so the website's
open-or-closed line, rules page and return reminders follow whatever Lending staff put in that calendar.
Run by .github/workflows/hours.yml twice a day. Standard library only."""
import datetime, html, json, re, sys, time, urllib.request
from html.parser import HTMLParser

SOURCE = 'https://resources.ideate.cmu.edu/reservations-public/index.php?view=day&area=8&page_date={}'
DAYS = int(sys.argv[1]) if len(sys.argv) > 1 else 150

class Table(HTMLParser):
    def __init__(self):
        super().__init__(); self.head, self.rows, self.row, self.cell, self.in_head = [], [], None, None, False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'thead': self.in_head = True
        if tag == 'tbody': self.in_head = False
        if tag == 'tr': self.row = []
        if tag in ('td', 'th') and self.row is not None:
            self.cell = {'tag': tag, 'span': int(a.get('rowspan') or 1), 'text': ''}
    def handle_endtag(self, tag):
        if tag in ('td', 'th') and self.cell is not None and self.row is not None:
            self.cell['text'] = re.sub(r'\s+', ' ', self.cell['text']).strip(); self.row.append(self.cell); self.cell = None
        if tag == 'tr' and self.row is not None:
            (self.head if self.in_head else self.rows).append(self.row); self.row = None
    def handle_data(self, data):
        if self.cell is not None: self.cell['text'] += data

def clock(label):                     # "1:30 PM" -> minutes after midnight
    m = re.match(r'(\d+):(\d\d)\s*([AP]M)', label, re.I)
    if not m: return None
    h = int(m[1]) % 12 + (12 if m[3].upper() == 'PM' else 0)
    return h * 60 + int(m[2])

def hhmm(n): return '%02d:%02d' % (min(n, 1440) // 60, min(n, 1440) % 60)

def lending_day(date):
    for attempt in range(3):
        try:
            page = urllib.request.urlopen(SOURCE.format(date), timeout=30).read().decode('utf-8', 'replace'); break
        except Exception:
            if attempt == 2: raise
            time.sleep(5)
    t = Table(); t.feed(page)
    heads = [c['text'] for c in (t.head[0] if t.head else [])]
    col = next((i for i, h in enumerate(heads) if 'Lending' in h), None)
    if col is None: raise RuntimeError('no Lending column on ' + date)
    grid, starts = {}, []
    for r, row in enumerate(t.rows):
        c = 0
        for cell in row:
            while (r, c) in grid: c += 1
            for k in range(cell['span']): grid[(r + k, c)] = (r, cell)
            c += 1
        starts.append(clock(row[0]['text']) if row and row[0]['tag'] == 'th' else None)
    seen, blocks = set(), []
    for r in range(len(t.rows)):
        hit = grid.get((r, col))
        if not hit: continue
        r0, cell = hit
        if id(cell) in seen or not cell['text'] or starts[r0] is None: continue
        seen.add(id(cell))
        blocks.append([hhmm(starts[r0]), hhmm(starts[r0] + 30 * cell['span']), html.unescape(cell['text'])])
    return blocks

def main():
    today = datetime.date.today()
    try: old = json.load(open('hours.json')).get('days', {})
    except Exception: old = {}
    days, problems = {}, 0
    for i in range(-7, DAYS):
        d = (today + datetime.timedelta(days=i)).isoformat()
        try: days[d] = lending_day(d)
        except Exception as e:
            problems += 1; print('skipped', d, e, file=sys.stderr)
            if d in old: days[d] = old[d]          # a day that didn't load keeps what the last good copy said
        time.sleep(0.4)
    if problems > DAYS // 3: sys.exit('IDeATe calendar could not be read; hours.json left as it was')
    # a calendar with Lending open on no day at all means the page changed, not that Lending shut for ten months
    if not any(b for v in days.values() for b in v if not re.search(r'clos', b[2], re.I)):
        sys.exit('IDeATe calendar shows Lending open on no day at all; hours.json left as it was')
    out = {'note': "IDeATe Lending's hours, copied twice a day from IDeATe's space calendar (Lending Office Hours, A29). "
                   "Each day lists its blocks: [opens, closes, what the calendar says]. An empty day is closed. Change the hours in that calendar, not here.",
           'source': 'https://ideate.cmu.edu/about/hours-of-operation.html',
           'fetched': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),
           'days': days}
    with open('hours.json', 'w') as f: json.dump(out, f, indent=0, separators=(',', ':')); f.write('\n')
    print(len(days), 'days,', problems, 'skipped')

if __name__ == '__main__': main()
