/* Live availability on item pages and in search results, from the CMU library catalog.

   Where the numbers come from:
     AVAIL_CONFIG.api set     the Room Locator's Cloudflare Worker (shared 5-minute cache, see availability-worker/)
     api empty                the catalog's public SRU service, straight from this browser (Alma allows that)
   Add ?avail=demo to a link for made-up numbers that show every state; they are labelled "Demo" wherever they appear.
   Add ?avail=off, or set enabled:false below, to turn it off: pages then show the plain catalog link, as before. */
window.AVAIL_CONFIG = Object.assign({
  enabled: true,
  api: ''            // e.g. 'https://room-locator-availability.<account>.workers.dev' once the Worker is deployed
}, window.AVAIL_CONFIG || {});

const RLAvail = (() => {
  const Core = window.RLAvailCore, cfg = window.AVAIL_CONFIG;
  const param = new URLSearchParams(location.search).get('avail');
  const mode = !Core || !cfg.enabled || param === 'off' ? 'off' : param === 'demo' ? 'demo' : cfg.api ? 'worker' : 'direct';
  const FRESH_MS = 5 * 60 * 1000, KEY = 'rl-avail-' + mode, PARALLEL = mode === 'worker' ? 4 : 2;
  const RETRY_MS = 60 * 1000;            // after a failed lookup, wait this long before asking about that record again
  const cache = new Map(), inflight = new Map(), failedAt = new Map();
  try { const saved = JSON.parse(sessionStorage.getItem(KEY) || '{}'); for (const id in saved) cache.set(id, saved[id]); } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(cache))); } catch (e) {} };
  const fresh = r => r && !r.error && !r.stale && Date.now() - Date.parse(r.retrievedAt) < FRESH_MS;
  const timeout = ms => (window.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(ms) : undefined;

  // Demo: steady made-up numbers per record, so every colour can be shown to staff. Never mixed with live data.
  function demo(id) {
    let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const total = 1 + h % 5, available = (h >>> 4) % (total + 1), now = new Date().toISOString();
    if (h % 11 === 0) return { id, found: false, reason: 'not-in-catalog', demo: true, source: 'demo', retrievedAt: now };
    const copies = Array.from({ length: total }, (_, i) => ({ label: 'Copy ' + (i + 1), status: i < available ? 'available' : i === available ? 'checked_out' : (h >>> 7) % 2 ? 'checked_out' : 'unavailable' }));
    return { id, found: true, total, available, unavailable: total - available, checkedOut: copies.filter(c => c.status === 'checked_out').length,
      copies, locations: [], demo: true, source: 'demo', retrievedAt: now };
  }

  async function fetchChunk(ids) {
    if (mode === 'demo') return Object.fromEntries(ids.map(id => [id, demo(id)]));
    if (mode === 'worker') {
      const res = await fetch(cfg.api.replace(/\/+$/, '') + '/v1/availability?' + (ids.length === 1 ? 'id=' : 'ids=') + ids.join(','), { signal: timeout(12000) });
      const body = await res.json().catch(() => null);
      if (body && body.records) return body.records;
      if (body && body.id) return { [body.id]: body };
      throw new Error(body && body.error || 'HTTP ' + res.status);
    }
    const res = await fetch(Core.sruUrl(ids), { signal: timeout(12000) });
    if (!res.ok) throw new Error('catalog answered HTTP ' + res.status);
    return Core.parseSru(await res.text(), ids, new Date().toISOString());
  }

  // Records for these catalog IDs: fresh ones from memory, the rest from the catalog, 50 to a request and only a
  // few requests at a time. A failed lookup gives the last good answer marked stale, or an error record with no numbers.
  let active = 0; const slots = [];
  const slot = () => active < PARALLEL ? (active++, Promise.resolve()) : new Promise(r => slots.push(r));
  const release = () => { const next = slots.shift(); if (next) next(); else active--; };
  async function run(chunk) {
    let got = {};
    try {
      got = await fetchChunk(chunk);
      for (const id of chunk) { const r = got[id]; if (r && !r.error && !r.stale) cache.set(id, r); }
      save();
    } catch (e) { got = {}; }
    for (const id of chunk) {
      if (got[id] && !got[id].error) { failedAt.delete(id); continue; }
      failedAt.set(id, Date.now());
      got[id] = fallback(id);
    }
    return got;
  }
  const fallback = id => { const prev = cache.get(id); return prev && !prev.error ? { ...prev, stale: true } : { id, error: 'unavailable', retrievedAt: null }; };
  const backingOff = id => Date.now() - (failedAt.get(id) || 0) < RETRY_MS;
  async function get(ids, onProgress) {
    if (mode === 'off') return {};
    ids = [...new Set(ids.filter(id => Core.isRecordId(id)))];
    const need = ids.filter(id => !fresh(cache.get(id)) && !inflight.has(id) && !backingOff(id));
    let done = ids.length - need.length;
    for (let i = 0; i < need.length; i += Core.MAX_BATCH) {
      const chunk = need.slice(i, i + Core.MAX_BATCH);
      const p = slot().then(() => run(chunk)).finally(release);
      p.then(() => { chunk.forEach(id => inflight.delete(id)); done += chunk.length; if (onProgress) onProgress(done, ids.length); });
      chunk.forEach(id => inflight.set(id, p.then(m => m[id])));
    }
    const out = {};
    await Promise.all(ids.map(async id => {
      const r = cache.get(id);
      out[id] = fresh(r) ? r : inflight.has(id) ? await inflight.get(id) : fallback(id);
    }));
    return out;
  }

  // Cards ask one by one as they scroll into view; asks that arrive together go out as one request.
  let queue = new Map(), timer = null;
  function want(id) {
    return new Promise(resolve => {
      if (!queue.has(id)) queue.set(id, []);
      queue.get(id).push(resolve);
      if (!timer) timer = setTimeout(() => { const q = queue; queue = new Map(); timer = null; get([...q.keys()]).then(m => q.forEach((rs, i) => rs.forEach(r => r(m[i])))); }, 90);
    });
  }
  // The line itself is hidden while empty, and a hidden element never scrolls into view, so the whole card is watched.
  const lineOf = new Map();   // watched card -> its availability line
  const box = el => el.closest('.item-card') || el.parentElement || el;
  const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return; seen.unobserve(e.target);
    const el = lineOf.get(e.target); lineOf.delete(e.target); watched.delete(el);
    if (el) want(el.dataset.avail).then(r => { el.innerHTML = cardHtml(r); el.dataset.level = level(r); });
  }), { rootMargin: '300px 0px' }) : null;
  const watched = new Set();
  function watch(root) {
    if (mode === 'off') return;
    for (const el of watched) if (!el.isConnected || el.dataset.level) { if (seen) { seen.unobserve(box(el)); lineOf.delete(box(el)); } watched.delete(el); }   // cards replaced by a new search
    root.querySelectorAll('[data-avail]:not([data-level])').forEach(el => {
      const r = cache.get(el.dataset.avail);
      if (fresh(r)) { el.innerHTML = cardHtml(r); el.dataset.level = level(r); } else if (seen) { lineOf.set(box(el), el); seen.observe(box(el)); watched.add(el); }
    });
  }

  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const level = r => Core ? Core.level(r) : 'unknown';
  const ago = r => {
    const t = Date.parse(r.retrievedAt); if (!t) return '';
    const min = Math.round((Date.now() - t) / 60000), at = new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return '<time datetime="' + esc(r.retrievedAt) + '" title="' + esc(new Date(t).toLocaleString()) + '">' + (min < 1 ? 'just now' : min < 60 ? min + ' min ago' : 'at ' + at) + '</time>';
  };
  const out = r => r.checkedOut != null && r.checkedOut === r.unavailable ? 'checked out' : 'checked out or unavailable';

  function headline(r) {
    const L = level(r);
    if (r.error) return 'Availability unknown right now';
    if (!r.found) return 'Not in the library catalog';
    if (r.reason === 'no-physical-copies') return 'The catalog lists no copies';
    if (r.reason === 'not-at-lending') return 'No copies listed at the Lending desk';
    if (r.reason === 'counts-missing') return L === 'available' ? 'Available (the catalog gives no count)' : L === 'none' ? 'Not available right now' : 'The catalog gives no count right now';
    if (L === 'none') return r.total === 1 ? 'Checked out' + (out(r) === 'checked out' ? '' : ' or unavailable') : 'All ' + r.total + ' ' + out(r);
    return r.total === 1 ? 'Available for checkout' : r.available + ' of ' + r.total + ' available for checkout';
  }

  function cardHtml(r) {
    if (!r) return '';
    const L = level(r), tag = r.demo ? ' · demo' : '';
    if (L === 'unknown') return '';
    const text = L === 'none' ? (r.total > 1 ? 'All out now' : 'Out now') : r.total > 1 && r.available != null ? r.available + ' of ' + r.total + ' in now' : 'In now';
    return text + (r.stale ? ' (earlier)' : '') + tag;
  }

  // The block on an item page. `link` is the official catalog page, always shown as the fallback.
  function blockHtml(id, link) {
    if (mode === 'off') return '';
    if (!id) return '<section class="avail" data-level="unknown"><p class="avail-head"><span class="avail-dot" aria-hidden="true"></span><strong>Not in the library catalog</strong></p><p class="avail-meta">Ask at the desk whether it’s in.</p></section>';
    return '<section class="avail" id="avail" data-id="' + esc(id) + '" data-level="loading" aria-live="polite" aria-busy="true"><p class="avail-head"><span class="avail-dot" aria-hidden="true"></span><strong>Checking the library catalog…</strong></p>' +
      '<p class="avail-meta">' + (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">Library catalog ↗</a>' : '') + '</p></section>';
  }

  function fill(section, r, link) {
    const L = level(r), copies = r.copies && r.copies.length ? r.copies : null;
    section.dataset.level = L; section.removeAttribute('aria-busy');
    const meta = [];
    if (r.demo) meta.push('<strong>Demo numbers, not live.</strong> <a href="' + esc(location.pathname + location.hash) + '">Show the real catalog</a>');
    else if (r.error) meta.push('The library catalog didn’t answer. Open it to check.');
    else if (r.stale) meta.push('Last checked ' + ago(r) + '. The catalog isn’t answering right now, so this may be out of date.');
    else if (r.found && L !== 'unknown') meta.push('Checked ' + ago(r));
    if (!r.found && !r.error) meta.push('Ask at the desk whether it’s in.');
    if (link) meta.push('<a href="' + esc(link) + '" target="_blank" rel="noopener">Library catalog ↗</a>');
    section.innerHTML = '<p class="avail-head"><span class="avail-dot" aria-hidden="true"></span><strong>' + esc(headline(r)) + '</strong></p>' +
      (copies ? '<ol class="avail-copies">' + copies.map(c => '<li data-status="' + esc(c.status) + '">' + esc(c.label) + ': ' + (c.status === 'available' ? 'in' : c.status === 'checked_out' ? 'checked out' : esc(c.detail || 'unavailable')) + '</li>').join('') + '</ol>' : '') +
      '<p class="avail-meta">' + meta.join(' · ') + '</p>' +
      (L === 'available' || L === 'limited' ? '<p class="avail-note">Copies can go out before you reach the desk. Lending doesn’t hold items.</p>' : '');
  }

  return { mode, get, want, watch, fill, blockHtml, cardHtml, level, isFresh: fresh, peek: id => cache.get(id), get on() { return mode !== 'off'; } };
})();
