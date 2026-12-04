// The Worker with fetch stubbed: real SRU answers from fixtures/, plus failures, limits and bad input.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { _reset } from '../src/index.js';

const fx = name => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');
const CLAMP = '991020226786304436';
const ORIGIN = 'https://olivedevs.github.io';
const allowText = JSON.stringify({ records: { a: CLAMP, b: '991020226777004436', c: '991020479090704436' } });
let calls, mode, now = Date.now();
const realNow = Date.now;
Date.now = () => now;

globalThis.fetch = async (url, init) => {
  url = String(url); calls.push(url);
  if (url.includes('photos.json')) return new Response(allowText);
  if (mode === 'down') throw new Error('connect ECONNREFUSED');
  if (mode === 'timeout') { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; }
  if (mode === '500') return new Response('oops', { status: 500 });
  if (url.includes('/almaws/v1/bibs/')) { assert.equal(init.headers.Authorization, 'apikey test-key'); return new Response(fx('items-api-shape.json')); }
  if (url.includes('/view/sru/')) return new Response(url.includes('%20or%20') ? fx('batch-50.xml') : fx('single-mini-clamp-arm.xml'));
  throw new Error('unexpected fetch ' + url);
};

const env = (extra) => ({ ALLOWED_ORIGINS: ORIGIN + ',http://localhost:8000', ALLOWLIST_URL: 'https://olivedevs.github.io/room-locator/photos.json', ...extra });
const ctx = { waitUntil() {} };
const get = async (path, e = env(), init = {}) => {
  const res = await worker.fetch(new Request('https://w.example' + path, { headers: { Origin: ORIGIN }, ...init }), e, ctx);
  return [res, res.status === 204 ? null : await res.json()];
};

beforeEach(() => { _reset(); calls = []; mode = 'ok'; now = realNow(); });

test('one item: counts, link, level and CORS for the site', async () => {
  const [res, body] = await get('/v1/availability?id=' + CLAMP);
  assert.equal(res.status, 200);
  assert.deepEqual([body.total, body.available, body.unavailable, body.level], [5, 5, 0, 'available']);
  assert.equal(body.catalogUrl, 'https://cmu.primo.exlibrisgroup.com/discovery/fulldisplay?vid=01CMU_INST:01CMU&docid=alma' + CLAMP);
  assert.ok(Date.parse(body.retrievedAt));
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});

test('other websites get no CORS permission', async () => {
  const res = await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP, { headers: { Origin: 'https://evil.example' } }), env(), ctx);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
});

test('cached for five minutes, then asked again', async () => {
  await get('/v1/availability?id=' + CLAMP);
  const sru = () => calls.filter(u => u.includes('/view/sru/')).length;
  assert.equal(sru(), 1);
  now += 4 * 60 * 1000;
  const [, again] = await get('/v1/availability?id=' + CLAMP);
  assert.equal(sru(), 1); assert.equal(again.cached, true);
  now += 2 * 60 * 1000;
  await get('/v1/availability?id=' + CLAMP);
  assert.equal(sru(), 2);
});

for (const failure of ['down', 'timeout', '500']) {
  test('catalog ' + failure + ': last good answer comes back marked stale', async () => {
    const [, first] = await get('/v1/availability?id=' + CLAMP);
    now += 10 * 60 * 1000; mode = failure;
    const [res, body] = await get('/v1/availability?id=' + CLAMP);
    assert.equal(res.status, 200);
    assert.equal(body.stale, true);
    assert.equal(body.retrievedAt, first.retrievedAt, 'keeps the time it was really checked');
    assert.equal(body.available, 5);
    assert.ok(body.staleReason);
  });
  test('catalog ' + failure + ' with nothing saved: an error, never numbers', async () => {
    mode = failure;
    const [res, body] = await get('/v1/availability?id=' + CLAMP);
    assert.equal(res.status, 502);
    assert.equal(body.error, 'catalog_unavailable');
    assert.equal(body.total, undefined); assert.equal(body.available, undefined);
    assert.equal(body.level, 'unknown');
  });
}

test('KV snapshot survives a restart for the stale fallback, and writes are throttled', async () => {
  const store = new Map(); let puts = 0;
  const kv = { get: async (k) => store.has(k) ? JSON.parse(store.get(k)) : null, put: async (k, v) => { puts++; store.set(k, v); } };
  const waits = []; const c = { waitUntil: p => waits.push(p) };
  await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env({ AVAIL_KV: kv }), c);
  await Promise.all(waits);
  assert.equal(puts, 1);
  now += 6 * 60 * 1000;
  await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env({ AVAIL_KV: kv }), c);
  assert.equal(puts, 1, 'no second write within 10 minutes');
  _reset(); mode = 'down'; now += 60 * 60 * 1000;
  const res = await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env({ AVAIL_KV: kv }), c);
  const body = await res.json();
  assert.equal(body.stale, true); assert.equal(body.available, 5);
});

test('several items in one request', async () => {
  const ids = [CLAMP, '991020226777004436', '991020479090704436'];
  const [res, body] = await get('/v1/availability?ids=' + ids.join(','));
  assert.equal(res.status, 200);
  assert.equal(body.records['991020479090704436'].level, 'none');
  assert.equal(body.records['991020226777004436'].available, 2);
  assert.equal(body.records[CLAMP].found, false, 'Mini Clamp Arm is not in the 50-record fixture, so it is reported missing, not invented');
  assert.equal(calls.filter(u => u.includes('/view/sru/')).length, 1);
});

test('input checks: this is not an open proxy', async () => {
  assert.equal((await get('/v1/availability'))[0].status, 400);
  assert.equal((await get('/v1/availability?id=12345'))[1].error, 'invalid_id');
  assert.equal((await get('/v1/availability?id=https://evil.example/'))[1].error, 'invalid_id');
  assert.equal((await get('/v1/availability?id=991999999999994436'))[1].error, 'unknown_id');
  assert.equal((await get('/v1/availability?ids=' + Array(51).fill(0).map((_, i) => '9910202267' + String(i).padStart(4, '0') + '4436').join(',')))[1].error, 'too_many_ids');
  assert.equal((await get('/v1/availability?id=' + CLAMP, env(), { method: 'POST' }))[0].status, 405);
  assert.equal((await get('/anything'))[0].status, 404);
  assert.equal((await get('/v1/availability?id=' + CLAMP, env(), { method: 'OPTIONS' }))[0].status, 204);
  assert.ok(calls.every(u => u.includes('photos.json') || u.startsWith('https://cmu.alma.exlibrisgroup.com/view/sru/01CMU_INST?')), 'only the catalog and the allowlist are ever fetched');
});

test('after a catalog failure it pauses 30 s instead of retrying every request', async () => {
  mode = 'down';
  await get('/v1/availability?id=' + CLAMP);
  const n = calls.filter(u => u.includes('/view/sru/')).length;
  for (let i = 0; i < 5; i++) await get('/v1/availability?id=' + CLAMP);
  assert.equal(calls.filter(u => u.includes('/view/sru/')).length, n, 'no new catalog calls during the pause');
  mode = 'ok'; now += 31 * 1000;
  const [res] = await get('/v1/availability?id=' + CLAMP);
  assert.equal(res.status, 200);
});

test('X-Avail-Source says where an answer came from', async () => {
  assert.equal((await get('/v1/availability?id=' + CLAMP))[0].headers.get('X-Avail-Source'), 'catalog');
  assert.equal((await get('/v1/availability?id=' + CLAMP))[0].headers.get('X-Avail-Source'), 'memory');
});

test('Cache API layer: a new instance reuses the data center copy instead of asking the catalog', async () => {
  const store = new Map(), waits = [];
  globalThis.caches = { default: {
    match: async k => store.has(k) ? new Response(store.get(k)) : undefined,
    put: async (k, r) => { store.set(k, await r.text()); } } };
  try {
    const c = { waitUntil: p => waits.push(p) };
    await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env(), c);
    await Promise.all(waits);
    assert.equal(store.size, 1);
    _reset(); calls = [];                       // a cold instance
    const res = await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env(), c);
    assert.equal(res.headers.get('X-Avail-Source'), 'cache-api');
    assert.equal((await res.json()).available, 5);
    assert.equal(calls.filter(u => u.includes('/view/sru/')).length, 0);
    _reset(); mode = 'down'; now += 60 * 60 * 1000;   // an hour later, catalog down: the old copy stands in, marked stale
    const late = await (await worker.fetch(new Request('https://w.example/v1/availability?id=' + CLAMP), env(), c)).json();
    assert.equal(late.stale, true); assert.equal(late.available, 5);
  } finally { delete globalThis.caches; }
});

test('per-visitor rate limit', async () => {
  const [res] = await get('/v1/availability?id=' + CLAMP, env({ LIMITER: { limit: async () => ({ success: false }) } }));
  assert.equal(res.status, 429);
});

test('library server protection: at most 40 catalog calls a minute per instance', async () => {
  const open = env({ ALLOWLIST_URL: '' });
  const id = i => '9910202' + String(i).padStart(7, '0') + '4436';
  for (let i = 0; i < 40; i++) assert.equal((await get('/v1/availability?id=' + id(i), open))[0].status, 200);
  const [res, body] = await get('/v1/availability?id=' + id(40), open);
  assert.equal(res.status, 502); assert.match(body.detail, /busy/);
  now += 61 * 1000;
  assert.equal((await get('/v1/availability?id=' + id(41), open))[0].status, 200);
});

test('with an Alma API key: copy-by-copy status and a real checked-out count', async () => {
  const [, body] = await get('/v1/availability?id=' + CLAMP, env({ ALMA_API_KEY: 'test-key' }));
  assert.equal(body.copiesSource, 'alma-items-api');
  assert.deepEqual(body.copies.map(c => c.status), ['available', 'checked_out', 'unavailable']);
  assert.equal(body.checkedOut, 1);
  assert.equal(body.copies[2].label, 'Kit B');
  assert.ok(!JSON.stringify(body).includes('test-key'), 'the key never appears in an answer');
});
