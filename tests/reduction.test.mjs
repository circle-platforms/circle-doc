import test from 'node:test';
import assert from 'node:assert/strict';
import { checkReduction } from '../skills/parameter-binding/scripts/check-reduction.mjs';

const audit = (rows) => checkReduction(rows).results[0];
const sameKey = (allowed) => ({ key: { operation: 'demo' }, allowed });

test('three pairwise intersections can still admit no common choice', () => {
  const rows = [
    ['A', 'B'],
    ['B', 'C'],
    ['A', 'C'],
  ].map(sameKey);
  for (const skip of [0, 1, 2]) assert.equal(audit(rows.filter((_, i) => i !== skip)).common, 1);
  assert.equal(audit(rows).status, 'conflict');
  assert.equal(audit([...rows, sameKey(null)]).status, 'conflict');
});

test('an unknown label, an empty set and a single example are distinct', () => {
  assert.equal(audit([sameKey(null), sameKey(['A'])]).status, 'unknown');
  assert.equal(audit([sameKey([])]).status, 'no_legal_output');
  assert.equal(audit([sameKey(['A'])]).status, 'single_observation');
  assert.equal(audit([sameKey(['A']), sameKey(['A'])]).status, 'choice_unchecked');
  assert.throws(() => checkReduction([{ allowed: ['A'] }]));
  assert.throws(() => checkReduction([{ key: 1, allowed: [9007199254740992] }]));
});

test('an output must both be constant under the proposed key and lie in the intersection', () => {
  const row = (chosen) => ({ ...sameKey([1, 2]), chosen });
  const other = { ...sameKey([2, 3]), chosen: 2 };
  assert.equal(audit([row(2), other]).status, 'compatible_on_sample');
  assert.equal(audit([row(1), other]).status, 'inconsistent_choice');
  assert.equal(audit([row(1), { ...other, chosen: 1 }]).status, 'choice_outside_intersection');
});

test('object field ordering is irrelevant but argument order and nominal type matter', () => {
  const cases = [
    { key: { a: 1, b: 2 }, allowed: [[1, 2]] },
    { key: { b: 2, a: 1 }, allowed: [[2, 1]] },
  ];
  assert.equal(audit(cases).status, 'conflict');
  assert.equal(audit([sameKey(['001']), sameKey([1])]).status, 'conflict');
  assert.equal(checkReduction([sameKey(['private-value'])]).groups, 1);
  assert.ok(!JSON.stringify(checkReduction([sameKey(['private-value'])])).includes('private-value'));
});

test('all triples of subsets of three results agree with direct enumeration', () => {
  const choices = ['A', 'B', 'C'];
  const sets = Array.from({ length: 8 }, (_, m) => choices.filter((_, i) => m & (1 << i)));
  let examined = 0;
  for (const a of sets)
    for (const b of sets)
      for (const c of sets) {
        const rows = [a, b, c].map(sameKey);
        const independent = choices.filter((v) => a.includes(v) && b.includes(v) && c.includes(v));
        assert.equal(audit(rows).common, independent.length);
        examined++;
      }
  assert.equal(examined, 512);
});

import { readCases } from '../skills/parameter-binding/scripts/input.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('neither silent rounding nor overwritten keys can certify equal outputs', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'intake-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const read = (text) => {
    const filename = join(dir, 'source.json');
    writeFileSync(filename, text);
    return readCases(filename);
  };
  for (const raw of [
    '9007199254740993',
    '1.00000000000000000001',
    '-0',
    '1e-1000',
    '{"role":"A","role":"B"}',
    '{"id":0,"\\u0069d":1}',
  ])
    assert.throws(() => read(raw));
  assert.throws(() => read(Buffer.from([34, 0xff, 34])));
  const valid = [{ 'prefix:path': 'a"b:c', serial: '9007199254740993', n: 9007199254740991 }, -27];
  assert.deepEqual(read(JSON.stringify(valid)), valid);
});
