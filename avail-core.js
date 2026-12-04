/* Live availability from the CMU library catalog (Alma), read the same way by the site (avail.js)
   and by the Cloudflare Worker (availability-worker/).

   Alma's SRU service answers without a sign-in. For each catalog record it adds an AVA field per shelf location:
     $f  copies at that location
     $g  copies not available right now (out on loan, in repair, missing, in transit...)
     $e  "available" / "unavailable" / "check_holdings"
     $q $c $d  library, location and call number
   SRU does not say which copies are checked out, or list copies one by one. That needs the Alma REST API and a key
   from CMU Libraries (see availability-worker/README.md). */
(function (root) {
  'use strict';

  var SRU = 'https://cmu.alma.exlibrisgroup.com/view/sru/01CMU_INST';
  var PRIMO = 'https://cmu.primo.exlibrisgroup.com/discovery/fulldisplay?vid=01CMU_INST:01CMU&docid=alma';
  var MAX_BATCH = 50;
  // Only copies on the Lending desk shelves count. The same record can list copies elsewhere (IDeATe's DAMAGED location
  // does today); those are listed in `locations` with counted:false and left out of the numbers.
  var LENDING = { library: 'IDeATe', locations: ['BASEMENT'] };   // AVA $b library code, $j location code                    // the most records CMU's SRU server returns in one answer
  var ID_RE = /^99\d{8,18}4436$/;        // Alma record IDs start with 99 and end with CMU's institution code, 4436

  function isRecordId(id) { return typeof id === 'string' && ID_RE.test(id); }
  function catalogUrl(id) { return PRIMO + id; }

  function sruUrl(ids) {
    if (!ids.length || ids.length > MAX_BATCH || !ids.every(isRecordId)) throw new Error('bad record id list');
    return SRU + '?version=1.2&operation=searchRetrieve&recordSchema=marcxml&maximumRecords=' + ids.length +
      '&query=' + encodeURIComponent(ids.map(function (i) { return 'alma.mms_id=' + i; }).join(' or '));
  }

  function decode(s) {
    return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(Number(n)); }).replace(/&amp;/g, '&');
  }

  function subfields(block) {
    var out = {}, re = /<subfield code="(\w)">([^<]*)<\/subfield>/g, m;
    while ((m = re.exec(block))) if (!(m[1] in out)) out[m[1]] = decode(m[2]).trim();
    return out;
  }

  function count(v) { return /^\d+$/.test(v || '') ? Number(v) : null; }

  // One MARC record's text -> normalized availability
  function readRecord(id, marc, retrievedAt) {
    var title = (marc.match(/tag="245">\s*<subfield code="a">([^<]*)</) || [])[1];
    var rec = { id: id, found: true, title: title ? decode(title).replace(/\s*[\/:;]\s*$/, '').trim() : null,
      total: null, available: null, unavailable: null, checkedOut: null, copies: null, locations: [],
      source: 'alma-sru', retrievedAt: retrievedAt };
    var re = /<datafield[^>]*tag="AVA"[^>]*>([\s\S]*?)<\/datafield>/g, m;
    while ((m = re.exec(marc))) {
      var s = subfields(m[1]), total = count(s.f), out = count(s.g);
      if (out !== null && total !== null && out > total) out = null;      // impossible: treat as no count
      rec.locations.push({ library: s.q || s.b || null, location: s.c || null, code: s.j || null, callNumber: s.d || null,
        status: s.e || null, total: total, unavailable: out,
        available: total === null || out === null ? null : total - out,
        counted: s.b === LENDING.library && LENDING.locations.indexOf(s.j) !== -1 });
    }
    var here = rec.locations.filter(function (l) { return l.counted; });
    if (!rec.locations.length) { rec.reason = 'no-physical-copies'; return rec; }
    if (!here.length) { rec.reason = 'not-at-lending'; return rec; }
    if (here.every(function (l) { return l.total !== null && l.unavailable !== null; })) {
      rec.total = here.reduce(function (n, l) { return n + l.total; }, 0);
      rec.unavailable = here.reduce(function (n, l) { return n + l.unavailable; }, 0);
      rec.available = rec.total - rec.unavailable;
      return rec;
    }
    // The catalog gave no count (Alma's "check_holdings" does this). Only an explicit word from the catalog is used;
    // anything else stays unknown, never zero.
    rec.reason = 'counts-missing';
    rec.status = here.some(function (l) { return l.status === 'available'; }) ? 'available'
      : here.every(function (l) { return l.status === 'unavailable'; }) ? 'unavailable' : 'unknown';
    return rec;
  }

  // An SRU answer -> { id: record } for every id asked about. Throws on anything that is not a normal SRU answer,
  // so a broken or changed response is reported as an error and never turned into numbers.
  function parseSru(xml, ids, retrievedAt) {
    if (typeof xml !== 'string' || !/<searchRetrieveResponse[\s>]/.test(xml)) throw new Error('not an SRU response');
    if (/<diagnostics[\s>]/.test(xml)) {
      var msg = (xml.match(/<(?:\w+:)?message>([^<]*)</) || [])[1];
      throw new Error('catalog error: ' + (msg ? decode(msg) : 'unknown'));
    }
    if (!/<numberOfRecords>\d+<\/numberOfRecords>/.test(xml)) throw new Error('SRU answer without a record count');
    var at = retrievedAt || new Date().toISOString(), out = {};
    xml.split('<recordData>').slice(1).forEach(function (chunk) {
      var id = (chunk.match(/<controlfield tag="001">(\d+)<\/controlfield>/) || [])[1];
      if (id && ids.indexOf(id) !== -1) out[id] = readRecord(id, chunk, at);
    });
    ids.forEach(function (id) { if (!out[id]) out[id] = { id: id, found: false, reason: 'not-in-catalog', source: 'alma-sru', retrievedAt: at }; });
    return out;
  }

  // available: plenty in  ·  limited: one left, or under a third of the copies  ·  none: all out  ·  unknown
  function level(rec) {
    if (!rec || rec.error || !rec.found) return 'unknown';
    if (typeof rec.available !== 'number' || typeof rec.total !== 'number') {
      if (rec.reason !== 'counts-missing') return 'unknown';
      return rec.status === 'available' ? 'available' : rec.status === 'unavailable' ? 'none' : 'unknown';
    }
    if (rec.available <= 0) return 'none';
    if ((rec.available === 1 && rec.total > 1) || rec.available * 3 < rec.total) return 'limited';
    return 'available';
  }

  var api = { SRU: SRU, LENDING: LENDING, MAX_BATCH: MAX_BATCH, isRecordId: isRecordId, catalogUrl: catalogUrl, sruUrl: sruUrl,
    parseSru: parseSru, level: level };
  root.RLAvailCore = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
