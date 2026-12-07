"""Keeps each item's photo the same as the one in its CMU library catalog record (MARC field 956), which is the picture
IDeATe Lending chose for it. Run twice a day by .github/workflows/hours.yml (or by hand: python3 tools/catalog_photos.py). Changes photos.json only when a catalog photo is new or
different. A photo staff took at Lending (set on the staff page) still comes first on the website; this only replaces
the catalog photo and the general stand-in photos found online. Needs Pillow."""
import io, json, re, sys, time, urllib.parse, urllib.request
from PIL import Image

SRU = 'https://cmu.alma.exlibrisgroup.com/view/sru/01CMU_INST?version=1.2&operation=searchRetrieve&recordSchema=marcxml&query='
PRIMO = 'https://cmu.primo.exlibrisgroup.com/discovery/fulldisplay?docid=alma{}&vid=01CMU_INST:01CMU'
HEAVY = 1_500_000            # bigger than this, the site keeps its own smaller copy so phones don't load megabytes
UA = {'User-Agent': 'IDeATe Lending Room Locator (photo check)'}

def get(url, timeout=40):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()

def catalog_photo(mms):
    x = get(SRU + urllib.parse.quote('alma.mms_id=' + mms)).decode('utf-8', 'replace')
    for u in re.findall(r'tag="956">.*?<subfield code="u">(.*?)</subfield>', x, re.S):
        for part in u.replace('&amp;', '&').split():      # one record lists two links in one field
            if part.startswith('http') and 'no_image_available' not in part:
                return part
    return None

def main():
    photos = json.load(open('photos.json')); data = json.load(open('data.json'))
    lend, records = photos.setdefault('lending', {}), photos.get('records', {})
    changed = 0
    for k in data['kinds']:
        n = k['n']; have = lend.get(n, {})
        m = re.search(r'docid=alma(\d+)', have.get('page', '')); mms = m.group(1) if m else records.get(n)
        if not mms: continue
        try: url = catalog_photo(mms)
        except Exception as e: print('skipped', n, e, file=sys.stderr); continue
        time.sleep(0.3)
        if not url or url in (have.get('url'), have.get('from')): continue
        try:
            raw = get(url); im = Image.open(io.BytesIO(raw)); w, h = im.size
        except Exception as e: print('photo would not load', n, url, e, file=sys.stderr); continue
        entry = {'url': url, 'page': have.get('page') or PRIMO.format(mms), 'w': w, 'h': h, 'catalog': True}
        if len(raw) > HEAVY:
            name = 'catalog-photos/' + re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-') + '.jpg'
            im = im.convert('RGB'); im.thumbnail((900, 900)); im.save(name, quality=85, optimize=True)
            entry.update(url=name, w=im.width, h=im.height, **{'from': url})
        lend[n] = entry; changed += 1; print('catalog photo for', n, '->', url)
    if changed:
        json.dump(photos, open('photos.json', 'w'), ensure_ascii=False, indent=2); open('photos.json', 'a').write('\n')
    print(changed, 'photos changed')

if __name__ == '__main__': main()
