// The catalog parser, against real answers from CMU's Alma SRU service (captured Dec 4 2026, see fixtures/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Core from '../../avail-core.js';

const fx = name => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');

test('one record: Mini Clamp Arm, 5 copies, none out', () => {
  const r = Core.parseSru(fx('single-mini-clamp-arm.xml'), ['991020226786304436'], '2026-12-04T06:31:36Z')['991020226786304436'];
  assert.equal(r.found, true);
  assert.equal(r.title, 'Mini Clamp Arm');
  assert.deepEqual([r.total, r.available, r.unavailable], [5, 5, 0]);
  assert.equal(r.locations[0].location, 'Lending Desk - Hunt A29');
  assert.equal(r.checkedOut, null, 'SRU never claims a copy is checked out');
  assert.equal(r.copies, null);
  assert.equal(Core.level(r), 'available');
});

test('50 records in one answer, every level', () => {
  const ids = [...fx('batch-50.xml').matchAll(/tag="001">(\d+)</g)].map(m => m[1]);
  assert.equal(ids.length, 50);
  const recs = Core.parseSru(fx('batch-50.xml'), ids);
  const pick = id => recs[id];
  assert.deepEqual([pick('991020226777004436').total, pick('991020226777004436').available], [3, 2]);
  assert.equal(Core.level(pick('991020226777004436')), 'available');
  assert.equal(Core.level(pick('991020226775804436')), 'limited');   // 1 of 4
  assert.equal(Core.level(pick('991020479090704436')), 'none');      // 4 of 4 out
  assert.equal(Core.level(pick('991020226775104436')), 'available'); // 21 of 23
  const none = pick('991020226788704436');                           // record with no physical holdings
  assert.equal(none.reason, 'no-physical-copies');
  assert.equal(none.total, null);
  assert.equal(Core.level(none), 'unknown');
});

test('a record the catalog does not have', () => {
  const r = Core.parseSru(fx('missing.xml'), ['991000000000004436'])['991000000000004436'];
  assert.equal(r.found, false);
  assert.equal(Core.level(r), 'unknown');
});

test('catalog errors and odd answers throw instead of becoming numbers', () => {
  assert.throws(() => Core.parseSru(fx('diagnostic.xml'), ['991020226786304436']), /catalog error/);
  assert.throws(() => Core.parseSru('<html>Maintenance</html>', ['991020226786304436']), /not an SRU/);
  assert.throws(() => Core.parseSru('', ['991020226786304436']));
  assert.throws(() => Core.parseSru(null, ['991020226786304436']));
});

test('incomplete counts fall back to the available/unavailable flag only', () => {
  const xml = fx('single-mini-clamp-arm.xml').replace('<subfield code="f">5</subfield>', '');
  const r = Core.parseSru(xml, ['991020226786304436'])['991020226786304436'];
  assert.equal(r.total, null);
  assert.equal(r.reason, 'counts-missing');
  assert.equal(Core.level(r), 'available');
});

test('record ID checks', () => {
  assert.ok(Core.isRecordId('991020226786304436'));
  for (const bad of ['', '123', '991020226786304437', '99102022678630443a', '../991020226786304436', 991020226786304436, null])
    assert.equal(Core.isRecordId(bad), false, String(bad));
  assert.throws(() => Core.sruUrl(['nope']));
  assert.throws(() => Core.sruUrl(Array(51).fill('991020226786304436')));
  assert.match(Core.sruUrl(['991020226786304436']), /query=alma\.mms_id%3D991020226786304436$/);
});

test('level thresholds', () => {
  const L = (available, total) => Core.level({ found: true, available, total });
  assert.equal(L(1, 1), 'available');
  assert.equal(L(1, 2), 'limited');
  assert.equal(L(2, 7), 'limited');
  assert.equal(L(2, 5), 'available');
  assert.equal(L(0, 3), 'none');
  assert.equal(Core.level({ error: 'x' }), 'unknown');
});
