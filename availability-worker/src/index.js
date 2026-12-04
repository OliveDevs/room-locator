// Room Locator availability service (Cloudflare Worker).
// Looks up CMU library catalog records on demand and answers with plain counts. It is not a proxy:
// it only ever calls Alma's SRU service (and, with a key, the Alma items API) for validated CMU record IDs,
// and only returns the fields below.
//
//   GET /v1/availability?id=991020226786304436          one record (with copies when an Alma key is set)
//   GET /v1/availability?ids=9910...4436,9910...4436    up to 50 records
//   GET /health
//
// Caching, fastest first: this instance's memory; Cloudflare's Cache API in this data center (caches.default, if it
// works where the Worker is deployed); optionally Workers Caching in front of the whole Worker ([cache] in
// wrangler.toml). Every answer says which one served it in the X-Avail-Source header, so it can be checked after deploy.
// Freshness: a record is reused for FRESH_SECONDS (5 minutes). If the catalog then fails, the last good answer is
// returned with "stale": true and its original retrievedAt. Without one, the record says "error" and has no counts.
import Core from '../../avail-core.js';

const FRESH_SECONDS = 300;
const UPSTREAM_TIMEOUT_MS = 8000;
const UPSTREAM_PER_MINUTE = 40;            // per isolate: protects the library's server from a burst
const SNAPSHOT_MIN_GAP_MS = 10 * 60 * 1000; // KV writes at most every 10 minutes (the free plan allows 1,000 a day)
const ALLOWLIST_TTL_MS = 60 * 60 * 1000;
const ITEMS_API = 'https://api-na.hosted.exlibrisgroup.com/almaws/v1/bibs/';
const PAUSE_AFTER_FAILURE_MS = 30 * 1000;   // after the catalog fails, answer from saved copies for 30 s instead of retrying
const EDGE_KEY = id => 'https://room-locator-availability.cache/v1/record/' + id;

// Memory lasts as long as this Worker instance stays warm. KV (optional) keeps the last good answers across restarts.
const memory = new Map();       // id -> record
const inflight = new Map();     // sru url -> promise
let snapshot = null, snapshotLoaded = false, snapshotSavedAt = 0;
let allow = null, allowAt = 0;
let upstreamCalls = [], downUntil = 0;

const json = (body, status, cors, extra) => new Response(JSON.stringify(body), { status: status || 200,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': status && status >= 400 ? 'no-store' : 'public, max-age=60',
    'X-Content-Type-Options': 'nosniff', ...cors, ...(extra || {}) } });

function corsFor(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return { Vary: 'Origin' };
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}

const ageSeconds = rec => (Date.now() - Date.parse(rec.retrievedAt)) / 1000;
const isFresh = rec => rec && !rec.error && !rec.stale && ageSeconds(rec) < FRESH_SECONDS;

async function loadSnapshot(env) {
  if (snapshotLoaded || !env.AVAIL_KV) return;
  snapshotLoaded = true;
  try { snapshot = (await env.AVAIL_KV.get('records', 'json')) || null; snapshotSavedAt = snapshot ? Date.parse(snapshot.savedAt) || 0 : 0; } catch { snapshot = null; }
}

function lastGood(id) {
  const m = memory.get(id);
  if (m && !m.error) return m;
  const s = snapshot && snapshot.records && snapshot.records[id];
  return s && !s.error ? s : null;
}

function remember(recs, env, ctx) {
  for (const rec of recs) if (!rec.error && !rec.stale) memory.set(rec.id, rec);
  if (!env.AVAIL_KV || Date.now() - snapshotSavedAt < SNAPSHOT_MIN_GAP_MS) return;
  snapshotSavedAt = Date.now();
  const records = { ...(snapshot && snapshot.records) };
  for (const [id, rec] of memory) records[id] = { ...rec, copies: null };   // copy-level detail stays in memory only
  snapshot = { savedAt: new Date().toISOString(), records };
  ctx.waitUntil(env.AVAIL_KV.put('records', JSON.stringify(snapshot)).catch(() => {}));
}

function upstreamAllowed() {
  const now = Date.now();
  upstreamCalls = upstreamCalls.filter(t => now - t < 60000);
  if (upstreamCalls.length >= UPSTREAM_PER_MINUTE) return false;
  upstreamCalls.push(now);
  return true;
}

async function fetchText(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  if (!res.ok) throw new Error('catalog answered HTTP ' + res.status);
  return res.text();
}

async function fromCatalog(ids) {
  const url = Core.sruUrl(ids);
  if (inflight.has(url)) return inflight.get(url);
  const p = (async () => {
    if (Date.now() < downUntil) throw new Error('catalog failed moments ago; trying again after ' + new Date(downUntil).toISOString());
    if (!upstreamAllowed()) throw new Error('busy: too many catalog requests this minute');
    try {
      const xml = await fetchText(url, { headers: { Accept: 'text/xml', 'User-Agent': 'RoomLocator-Availability/1.0 (IDeATe Lending; +https://olivedevs.github.io/room-locator/)' } });
      return Core.parseSru(xml, ids, new Date().toISOString());
    } catch (e) { downUntil = Date.now() + PAUSE_AFTER_FAILURE_MS; throw e; }
  })();
  inflight.set(url, p);
  try { return await p; } finally { inflight.delete(url); }
}

// Copy by copy, only with an Alma API key (read-only Bibs scope) stored as the ALMA_API_KEY secret.
async function copiesFor(id, env) {
  const body = await fetchText(ITEMS_API + id + '/holdings/ALL/items?limit=100&view=brief&format=json',
    { headers: { Accept: 'application/json', Authorization: 'apikey ' + env.ALMA_API_KEY } });
  const data = JSON.parse(body);
  const items = Array.isArray(data.item) ? data.item : [];
  return items.map((it, i) => {
    const d = it.item_data || {}, inPlace = d.base_status && String(d.base_status.value) === '1';
    const process = d.process_type && d.process_type.value || '';
    return { label: d.description || 'Copy ' + (i + 1),
      status: inPlace ? 'available' : process === 'LOAN' ? 'checked_out' : 'unavailable',
      detail: inPlace ? null : (d.process_type && d.process_type.desc) || null };
  });
}

const edge = () => (typeof caches !== 'undefined' && caches.default) || null;
async function edgeGet(id) {
  try { const r = edge() && await edge().match(EDGE_KEY(id)); return r ? await r.json() : null; } catch { return null; }
}
function edgePut(rec, ctx) {
  const c = edge(); if (!c || rec.error || rec.stale) return;
  // kept a day so it can stand in when the catalog is down; whether it is fresh is decided by retrievedAt
  ctx.waitUntil(c.put(EDGE_KEY(rec.id), new Response(JSON.stringify({ ...rec, copies: null, cached: undefined }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=86400' } })).catch(() => {}));
}

async function lookup(ids, env, ctx, withCopies, from) {
  await loadSnapshot(env);
  const out = {}, need = [];
  const wantCopies = withCopies && !!env.ALMA_API_KEY;
  for (const id of ids) { const m = memory.get(id); if (isFresh(m) && (!wantCopies || m.copies)) { out[id] = { ...m, cached: true }; from.add('memory'); } else need.push(id); }
  // the data center's cache next (copy lists are not kept there, so with a key a single item always goes on)
  const missing = [];
  await Promise.all(need.map(async id => {
    const e = wantCopies ? null : await edgeGet(id);
    if (isFresh(e)) { memory.set(id, e); out[id] = { ...e, cached: true }; from.add('cache-api'); }
    else { if (e && !lastGood(id)) memory.set(id, { ...e }); missing.push(id); }   // an old copy still helps if the catalog fails
  }));
  need.length = 0; need.push(...ids.filter(id => missing.includes(id)));
  for (let i = 0; i < need.length; i += Core.MAX_BATCH) {
    const chunk = need.slice(i, i + Core.MAX_BATCH);
    try {
      const got = await fromCatalog(chunk);
      if (withCopies && env.ALMA_API_KEY && chunk.length === 1 && got[chunk[0]].found) {
        const rec = got[chunk[0]];
        try {
          rec.copies = await copiesFor(chunk[0], env);
          rec.checkedOut = rec.copies.filter(c => c.status === 'checked_out').length;
          rec.copiesSource = 'alma-items-api';
        } catch (e) { rec.copiesError = 'copy list unavailable: ' + e.message; }
      }
      remember(Object.values(got), env, ctx);
      for (const rec of Object.values(got)) edgePut(rec, ctx);
      Object.assign(out, got); from.add('catalog');
    } catch (e) {
      for (const id of chunk) {
        const prev = lastGood(id);
        out[id] = prev ? { ...prev, stale: true, staleReason: String(e.message || e) }
          : { id, found: null, error: 'catalog_unavailable', detail: String(e.message || e), retrievedAt: null };
        from.add(prev ? 'stale' : 'error');
      }
    }
  }
  return out;
}

async function allowlist(env) {
  if (!env.ALLOWLIST_URL) return null;
  if (allow && Date.now() - allowAt < ALLOWLIST_TTL_MS) return allow;
  try {
    const res = await fetch(env.ALLOWLIST_URL, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const found = new Set((await res.text()).match(/99\d{8,18}4436/g) || []);
    if (found.size) { allow = found; allowAt = Date.now(); }
  } catch { /* keep the last list; with none, format checks still apply */ }
  return allow;
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsFor(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, cors, { Allow: 'GET, OPTIONS' });
    const url = new URL(request.url);
    if (url.pathname === '/health') return json({ ok: true, time: new Date().toISOString() }, 200, cors);
    if (url.pathname !== '/v1/availability') return json({ error: 'not_found' }, 404, cors);

    if (env.LIMITER) {
      const { success } = await env.LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'anon' });
      if (!success) return json({ error: 'rate_limited' }, 429, cors, { 'Retry-After': '60' });
    }

    const single = url.searchParams.get('id');
    const raw = single !== null ? [single] : (url.searchParams.get('ids') || '').split(',').filter(Boolean);
    const ids = [...new Set(raw.map(s => s.trim()))];
    if (!ids.length) return json({ error: 'missing_id', hint: 'use ?id=<catalog record id> or ?ids=a,b,c' }, 400, cors);
    if (ids.length > Core.MAX_BATCH) return json({ error: 'too_many_ids', max: Core.MAX_BATCH }, 400, cors);
    const bad = ids.filter(id => !Core.isRecordId(id));
    if (bad.length) return json({ error: 'invalid_id', ids: bad.slice(0, 5) }, 400, cors);
    const known = await allowlist(env);
    if (known) {
      const unknown = ids.filter(id => !known.has(id));
      if (unknown.length) return json({ error: 'unknown_id', detail: 'not a Room Locator item', ids: unknown.slice(0, 5) }, 404, cors);
    }

    const from = new Set();
    const records = await lookup(ids, env, ctx, single !== null, from);
    const source = { 'X-Avail-Source': [...from].sort().join(',') || 'none' };
    if (single !== null) {
      const rec = records[single];
      return json({ ...rec, catalogUrl: Core.catalogUrl(single), level: Core.level(rec) }, rec.error ? 502 : 200, cors, source);
    }
    for (const id of ids) records[id].level = Core.level(records[id]);
    return json({ records, servedAt: new Date().toISOString() }, 200, cors, source);
  }
};

// for tests
export const _reset = () => { memory.clear(); inflight.clear(); snapshot = null; snapshotLoaded = false; snapshotSavedAt = 0; allow = null; allowAt = 0; upstreamCalls = []; downUntil = 0; };
