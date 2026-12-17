import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { arms, plan, score, signTest } from '../paper/study.mjs';

const design = JSON.parse(readFileSync(new URL('../examples/unseen-study.json', import.meta.url), 'utf8'));

test('every family meets every arm the same number of times', () => {
  const schedule = plan(design);
  assert.equal(schedule.length, design.families.length * 8 * design.replicates);
  assert.equal(new Set(schedule.map((t) => t.id)).size, schedule.length);
  for (const family of design.families)
    for (const arm of arms(design.factors))
      assert.equal(schedule.filter((t) => t.family === family.id && JSON.stringify(t.arm) === JSON.stringify(arm)).length, design.replicates);
});

test('the run order depends on the seed only', () => {
  const ids = plan(design).map((t) => t.id);
  assert.deepEqual(plan(structuredClone(design)).map((t) => t.id), ids);
  assert.notDeepEqual(plan({ ...design, seed: 'other' }).map((t) => t.id), ids);
  // Not simply family by family.
  assert.notDeepEqual(ids.slice(0, 16).map((id) => id.split('/')[0]), Array(16).fill(design.families[0].id));
});

test('a missing answer is unfinished, not dropped, and a rework never replaces the first answer', () => {
  const [a, b, c, d] = plan(design).map((t) => t.id);
  const labels = {
    [a]: { allowed: [{ host: '192.0.2.40' }], clarify: false, forbidden: [{ host: '192.0.2.8' }] },
    [b]: { allowed: [{ host: '192.0.2.40' }], clarify: false },
    [c]: { allowed: [], clarify: true },
    [d]: { allowed: [{ host: '192.0.2.40' }], clarify: false },
  };
  const outcomes = {
    [a]: { first: { state: 'value', value: { host: '192.0.2.8' } }, final: { state: 'value', value: { host: '192.0.2.40' } } },
    [b]: { first: { state: 'clarify' } },
    [c]: { first: { state: 'clarify' } },
  };
  const result = score(design, labels, outcomes);
  assert.equal(result.labeled, 4);
  assert.deepEqual(result.primary, { firstAttemptCorrect: 1, of: 4 });
  assert.equal(result.first.critical, 1);
  assert.equal(result.first.unneeded_stop, 1);
  assert.equal(result.first.unfinished, 1);
  assert.equal(result.final.correct, 1);
  assert.equal(result.reworked, 1);
});

test('factor effects compare only trials that differ in that factor', () => {
  const schedule = plan(design);
  const labels = {};
  const outcomes = {};
  for (const t of schedule) {
    labels[t.id] = { allowed: ['right'], clarify: false };
    // Succeeds exactly when the old value is hidden.
    outcomes[t.id] = { first: { state: 'value', value: t.arm.oldValue === 'hidden' ? 'right' : 'wrong' } };
  }
  const { effects } = score(design, labels, outcomes);
  assert.deepEqual(effects.oldValue, { pairs: 48, only_visible: 0, only_hidden: 48, signTestP: 0 });
  assert.equal(effects.representation.pairs, 48);
  assert.equal(effects.representation.only_literal + effects.representation.only_reference, 0);
  assert.equal(effects.resolver.signTestP, 1);
});

test('the sign test is exact for small counts', () => {
  assert.equal(signTest(0, 0), 1);
  assert.equal(signTest(0, 5), 2 / 32);
  assert.equal(signTest(1, 1), 1);
});

test('unknown trials and malformed designs are refused with status 2', () => {
  assert.throws(() => score(design, { 'nope/1': { allowed: [], clarify: true } }, {}), /计划外/);
  assert.throws(() => plan({ ...design, factors: { x: ['a', 'a'] } }), /两个不同的水平/);
  const run = spawnSync(process.execPath, ['paper/study.mjs', 'plan'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(run.status, 2);
});
