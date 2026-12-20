import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { agree, arms, minDiscordant, plan, powerCurve, rejectionBound, score, signTest, size } from '../paper/study.mjs';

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

test('two reviewers are compared as sets, field by field, with allow-versus-forbid conflicts named', () => {
  const [a, b, c, d] = plan(design).map((t) => t.id);
  const first = {
    [a]: { allowed: [{ host: '192.0.2.40', path: '/sample' }, 'x'], clarify: false },
    [b]: { allowed: [{ host: '192.0.2.40' }], clarify: false, forbidden: [{ host: '192.0.2.8' }] },
    [c]: { allowed: [], clarify: true },
  };
  const second = {
    // Same answers in another order and key order: no disagreement.
    [a]: { allowed: ['x', { path: '/sample', host: '192.0.2.40' }], clarify: false, forbidden: [] },
    // Allows what the first reviewer forbids, and also accepts a question.
    [b]: { allowed: [{ host: '192.0.2.40' }, { host: '192.0.2.8' }], clarify: true },
    [d]: { allowed: [], clarify: true },
  };
  const result = agree(design, first, second);
  assert.equal(result.compared, 2);
  assert.equal(result.onlyFirst, 1);
  assert.equal(result.onlySecond, 1);
  assert.deepEqual(result.disagreements, { allowed: 1, clarify: 1, forbidden: 1, any: 1 });
  assert.equal(result.conflictingTrials, 1);
  assert.deepEqual(result.trials, [{ id: b, fields: ['allowed', 'clarify', 'forbidden'], conflicts: [{ host: '192.0.2.8' }] }]);
  assert.throws(() => agree(design, first, { 'nope/1': { allowed: [], clarify: true } }), /计划外/);
  assert.throws(() => agree(design, first, { [a]: { allowed: 'x', clarify: false } }), /allowed 数组/);
});

test('the discordant-pair thresholds quoted in the study draft are the ones the script computes', () => {
  assert.deepEqual([0, 1, 2].map((r) => minDiscordant(r, 0.05)), [6, 9, 12]);
  assert.equal(signTest(0, 5), 0.0625);
  assert.equal(signTest(0, 6), 0.03125);
  assert.ok(signTest(1, 7) >= 0.05 && signTest(1, 8) < 0.05);
  // Both language editions of the page quote the same thresholds.
  const english = readFileSync(new URL('../paper/next-study.md', import.meta.url), 'utf8');
  assert.match(english, /0\.0625 at 5 pairs and 0\.03125 at 6/);
  assert.match(english, /with 1 pair the other way, 9 pairs are needed to go below 0\.05, and with 2 pairs the other way, 12/);
  const chinese = readFileSync(new URL('../paper/next-study.zh.md', import.meta.url), 'utf8');
  assert.match(chinese, /5 对时为 0\.0625，6 对时为 0\.03125/);
  assert.match(chinese, /要到 9 对才低于 0\.05；有 2 对相反时要 12 对/);
  // The log-space branch agrees with the exact branch across the switch at 1000 pairs.
  const bounds = [998, 999, 1000, 1001, 1002].map((n) => rejectionBound(n, 0.05));
  for (let i = 1; i < bounds.length; i++) assert.ok(bounds[i] - bounds[i - 1] >= 0 && bounds[i] - bounds[i - 1] <= 1);
});

test('sign-test power matches direct enumeration of every outcome', () => {
  const pairs = 20;
  const [rate, share, alpha] = [0.4, 0.8, 0.05];
  const choose = (n, k) => { let v = 1; for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i; return v; };
  let expected = 0;
  for (let b = 0; b <= pairs; b++)
    for (let c = 0; b + c <= pairs; c++) {
      if (signTest(b, c) >= alpha) continue;
      expected += choose(pairs, b) * choose(pairs - b, c) * (rate * share) ** b * (rate * (1 - share)) ** c * (1 - rate) ** (pairs - b - c);
    }
  assert.ok(Math.abs(powerCurve(pairs, rate, share, alpha)(pairs) - expected) < 1e-12);
});

test('replicates come from the pilot discordance, and a pilot without discordance plans nothing', () => {
  const labels = {};
  const outcomes = {};
  let i = 0;
  for (const t of plan(design)) {
    labels[t.id] = { allowed: ['right'], clarify: false };
    // Hidden old values succeed three times in four, visible ones every other time.
    const ok = t.arm.oldValue === 'hidden' ? i++ % 4 !== 0 : i++ % 2 === 0;
    outcomes[t.id] = { first: { state: 'value', value: ok ? 'right' : 'wrong' } };
  }
  const result = size(design, labels, outcomes);
  assert.equal(result.pairsPerReplicate, 24);
  const { oldValue } = result.factors;
  assert.equal(oldValue.favoured, 'hidden');
  assert.equal(oldValue.pilotPairs, 48);
  assert.ok(oldValue.power >= 0.8);
  // One replicate fewer must fall short, or the answer is not the fewest.
  const curve = powerCurve(24 * oldValue.replicates, oldValue.pilotDiscordant / 48, oldValue.favouredShare, 0.05);
  assert.ok(curve(24 * (oldValue.replicates - 1)) < 0.8);
  // Assuming more reversals than the pilot showed can only ask for more replicates.
  const cautious = size(design, labels, outcomes, { reversalShare: 0.4 });
  assert.ok(cautious.factors.oldValue.replicates === null || cautious.factors.oldValue.replicates >= oldValue.replicates);
  const flat = {};
  for (const id of Object.keys(outcomes)) flat[id] = { first: { state: 'value', value: 'right' } };
  assert.equal(size(design, labels, flat).factors.resolver.replicates, null);
  assert.throws(() => size(design, labels, outcomes, { reversalShare: 0.5 }), /reversal-share/);
});

test('agree and size reject unknown options with status 2', () => {
  const run = (...args) => spawnSync(process.execPath, ['paper/study.mjs', ...args], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(run('agree', 'examples/unseen-study.json').status, 2);
  const sized = run('size', 'examples/unseen-study.json', 'examples/unseen-study.json', 'examples/unseen-study.json', '--beta', '1');
  assert.equal(sized.status, 2);
  assert.match(sized.stderr, /无法识别的选项 --beta/);
});
