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
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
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

test('an unlabeled row cannot erase an observed violation or turn an unknown into a failure', () => {
  const wrong = { key: 'file', allowed: ['A'], chosen: 'B' };
  const unknown = { key: 'file', allowed: null };
  const mixed = audit([wrong, unknown]);
  assert.equal(mixed.status, 'choice_outside_intersection');
  assert.deepEqual(mixed.violations, [0]);
  assert.deepEqual(mixed.missing, [1]);
  const onlyUnknown = audit([{ ...wrong, chosen: 'A' }, unknown]);
  assert.equal(onlyUnknown.status, 'unknown');
  assert.deepEqual(onlyUnknown.violations, []);
  const varying = audit([wrong, { ...unknown, chosen: 'A' }]);
  assert.equal(varying.status, 'inconsistent_choice');
  assert.deepEqual(varying.violations, [0]);
  assert.deepEqual(varying.missing, [1]);
});

test('two identical trials are one input when testing a field removal', () => {
  const row = { input: { host: 'A' }, allowed: ['read'], chosen: 'read' };
  const report = checkReduction({ domains: { host: ['A', 'B'] }, retain: [], observations: [row, row] });
  assert.deepEqual(report.coverage, {
    expected: 2,
    distinct: 1,
    repeats: 1,
    missing: 1,
    firstMissingIndices: [1],
  });
  assert.equal(report.results[0].status, 'single_observation');
  const complete = checkReduction({
    domains: { host: ['A', 'B'] },
    retain: [],
    observations: [row, { ...row, input: { host: 'B' } }],
  });
  assert.equal(complete.results[0].status, 'compatible_on_sample');
});

test('full input coverage does not establish that every label or observed output exists', () => {
  const domains = { version: [1, 2] };
  const first = { input: { version: 1 }, allowed: ['x'], chosen: 'x' };
  const second = { input: { version: 2 }, allowed: null };
  const report = checkReduction({ domains, retain: [], observations: [first, second] });
  assert.equal(report.coverage.missing, 0);
  assert.equal(report.results[0].status, 'unknown');
  const noChoice = checkReduction({
    domains,
    retain: [],
    observations: [first, { ...second, allowed: ['x'] }],
  });
  assert.equal(noChoice.results[0].status, 'choice_unchecked');
});

test('a declared matrix rejects unknown dimensions, repeated values and substituting the answer for the key', () => {
  const observations = [{ input: { version: 'v1' }, allowed: ['x'], chosen: 'x' }];
  const exp = { domains: { version: ['v1', 'v2'] }, retain: [], observations };
  for (const change of [
    { retain: ['missing'] },
    { retain: ['version', 'version'] },
    { retain: ['version'] },
    { domains: { version: ['v1', 'v1'] } },
    { domains: { version: ['v2'] } },
    { observations: [{ ...observations[0], key: 'x' }] },
    { observations: [{ ...observations[0], input: { version: 'v1', extra: true } }] },
    { observations: [{ ...observations[0], input: {} }] },
  ])
    assert.throws(() => checkReduction({ ...exp, ...change }));
});

const changeMatrix = () =>
  readCases(fileURLToPath(new URL('../examples/change-matrix.json', import.meta.url)));
function pairCounts(matrix) {
  const names = Object.keys(matrix.domains);
  return names.flatMap((name, i) =>
    names
      .slice(i + 1)
      .map(
        (other) =>
          new Set(matrix.observations.map((r) => JSON.stringify([r.input[name], r.input[other]]))).size,
      ),
  );
}
test('all two-factor values can be present when the only decisive four-factor combination is missing', () => {
  const study = changeMatrix();
  const full = checkReduction(study);
  assert.deepEqual(full.coverage, { expected: 16, distinct: 16, repeats: 0, missing: 0 });
  assert.equal(full.counts.conflict, 1);
  assert.equal(full.counts.compatible_on_sample, 7);
  const witness = full.results.find((r) => r.status === 'conflict');
  assert.deepEqual(witness.indices, [14, 15]);
  assert.deepEqual(witness.violations, [15]);
  study.observations[15] = structuredClone(study.observations[14]);
  assert.deepEqual(pairCounts(study), [4, 4, 4, 4, 4, 4]);
  const masked = checkReduction(study);
  assert.deepEqual(masked.coverage, {
    expected: 16,
    distinct: 15,
    repeats: 1,
    missing: 1,
    firstMissingIndices: [1, 1, 1, 1],
  });
  assert.equal(masked.counts.single_observation, 1);
  assert.equal(masked.counts.conflict, undefined);
  // The pre-grouped view checks consistency only and does not know the experimental design.
  const unscoped = study.observations.map((r) => ({ ...r, key: study.retain.map((k) => r.input[k]) }));
  assert.equal(checkReduction(unscoped).counts.compatible_on_sample, 8);
});

test('checking row values alone does not prove that dropping the target is possible', () => {
  const matrix = changeMatrix();
  matrix.observations[15].chosen = 'read_from_B';
  const result = checkReduction(matrix);
  assert.deepEqual(
    result.results.flatMap((q) => q.violations),
    [],
  );
  assert.equal(result.counts.conflict, 1);
});

test('an unobserved group cannot hide behind otherwise passing groups in the CLI', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'change-matrix-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'cases.json');
  const script = fileURLToPath(
    new URL('../skills/parameter-binding/scripts/check-reduction.mjs', import.meta.url),
  );
  const measure = (m) => {
    writeFileSync(file, JSON.stringify(m));
    return spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
  };
  const m = changeMatrix();
  m.observations = m.observations.slice(0, 14);
  const a = measure(m);
  assert.equal(a.status, 1);
  const first = JSON.parse(a.stdout);
  assert.equal(first.counts.compatible_on_sample, 7);
  assert.equal(first.coverage.missing, 2);
  assert.deepEqual(first.coverage.firstMissingIndices, [1, 1, 1, 0]);
  const b = changeMatrix();
  b.domains = { ...b.domains, label: ['before', 'after'] };
  b.retain = ['feature', 'reader', 'request', 'service'];
  b.observations = b.observations.flatMap((r) =>
    b.domains.label.map((label) => ({ ...r, input: { ...r.input, label }, chosen: r.allowed[0] })),
  );
  const control = measure(b);
  assert.equal(control.status, 0);
  assert.equal(JSON.parse(control.stdout).coverage.distinct, 32);
});

function choose(input) {
  if (input.request === 'resume') return 'locate_original_receipt';
  if (input.feature === 'absent') return 'device_feature_unavailable';
  if (input.reader === 'absent') return 'reader_unavailable';
  return 'read_from_' + input.service;
}
test('the smallest global key needs every axis, but a conditional decision can defer the service lookup', () => {
  const sample = changeMatrix();
  const axes = Object.keys(sample.domains);
  const conflicting = [];
  for (let mask = 0; mask < 2 ** axes.length - 1; mask++) {
    const retain = axes.filter((_, i) => mask & (2 ** i));
    const result = checkReduction({ ...sample, retain });
    if (result.counts.conflict) conflicting.push(mask);
  }
  assert.equal(conflicting.length, 15);
  const reads = { request: 0, feature: 0, reader: 0, service: 0 };
  for (const row of sample.observations) {
    const tracked = new Proxy(row.input, {
      get(object, field) {
        assert.ok(Object.hasOwn(reads, field));
        reads[field]++;
        return object[field];
      },
    });
    const actual = choose(tracked);
    assert.deepEqual(row.allowed, [actual]);
  }
  assert.deepEqual(reads, { request: 16, feature: 8, reader: 4, service: 2 });
});

test('the first gap agrees with explicit enumeration even when axis sizes differ', () => {
  const domains = { feature: [1, 2], method: ['A', 'B', 'C'], target: [false, true] };
  const all = domains.feature.flatMap((feature, i) =>
    domains.method.flatMap((method, j) =>
      domains.target.map((target, k) => ({
        input: { method, target, feature },
        index: [i, j, k],
        allowed: ['x'],
        chosen: 'x',
      })),
    ),
  );
  for (const missing of all) {
    const seen = all.filter((r) => r !== missing).reverse();
    const result = checkReduction({ domains, retain: ['feature'], observations: [...seen, seen[0]] });
    assert.equal(result.coverage.expected, 12);
    assert.equal(result.coverage.repeats, 1);
    assert.deepEqual(result.coverage.firstMissingIndices, missing.index);
  }
});

function requiredReads(rows, fields) {
  // With every other fact held fixed, different required answers force the decision to inspect this fact.
  return Object.fromEntries(
    fields.map((field) => [
      field,
      rows.filter((a) =>
        rows.some(
          (b) =>
            a.input[field] !== b.input[field] &&
            fields.every((k) => k === field || a.input[k] === b.input[k]) &&
            !a.allowed.some((value) => b.allowed.includes(value)),
        ),
      ).length,
    ]),
  );
}

function minimumReads(rows, fields) {
  if (rows[0].allowed.some((value) => rows.every((row) => row.allowed.includes(value)))) return 0;
  let best = Infinity;
  for (const f of fields) {
    const groups = Map.groupBy(rows, (row) => row.input[f]);
    if (groups.size < 2) continue;
    const remaining = fields.filter((k) => k !== f);
    let cost = rows.length;
    for (const subset of groups.values()) cost += minimumReads(subset, remaining);
    best = Math.min(best, cost);
  }
  return best;
}

test('the minimum number of field reads depends on which answer the reader needs', () => {
  const { domains, observations } = changeMatrix();
  const axes = Object.keys(domains);
  assert.equal(observations.length, 16);
  assert.deepEqual(requiredReads(observations, axes), {
    request: 16,
    feature: 8,
    reader: 4,
    service: 2,
  });
  assert.equal(minimumReads(observations, axes), 30);
  // The second specification reports both missing capabilities on a fresh request.
  const reportBoth = observations.map((row) => {
    const { request, feature, reader } = row.input;
    if (request === 'new' && feature === 'absent' && reader === 'absent')
      return { ...row, allowed: ['device_and_reader_unavailable'] };
    return row;
  });
  assert.deepEqual(requiredReads(reportBoth, axes), { request: 16, feature: 8, reader: 8, service: 2 });
  assert.equal(minimumReads(reportBoth, axes), 34);
  assert.equal(reportBoth.filter((t) => !t.allowed.includes(choose(t.input))).length, 2);
});

test('a service read from another snapshot can name a result valid in neither snapshot', () => {
  const fresh = changeMatrix().observations.filter((r) => r.input.request === 'new');
  assert.equal(fresh.length, 8);
  const tally = { both: 0, firstOnly: 0, lastOnly: 0, neither: 0 };
  const examples = [];
  for (const first of fresh)
    for (const last of fresh) {
      const actual = choose({ ...first.input, service: last.input.service });
      const a = first.allowed.includes(actual);
      const b = last.allowed.includes(actual);
      tally[a ? (b ? 'both' : 'firstOnly') : b ? 'lastOnly' : 'neither']++;
      if (!a && !b) examples.push({ first, last, actual });
      assert.ok(first.allowed.includes(choose(first.input)));
      assert.ok(last.allowed.includes(choose(last.input)));
    }
  assert.deepEqual(tally, { both: 22, firstOnly: 34, lastOnly: 2, neither: 6 });
  assert.ok(
    examples.some(
      ({ first, last, actual }) =>
        first.allowed[0] === 'read_from_A' &&
        last.allowed[0] === 'device_feature_unavailable' &&
        actual === 'read_from_B',
    ),
  );
});
