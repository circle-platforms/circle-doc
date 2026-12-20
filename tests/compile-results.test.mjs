// What was run against a model: each run is held to the design it is said to follow, its score
// and usage are recomputed with today's code, and the figures that the record page and the revision log quote
// are read where they are marked (tests/figures.mjs) and held to the same records. No sentence is matched.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseAnswer } from '../compile/lib/deliver.mjs';
// Provenance of the stored historical scores; never used to select the current evaluator.
const HISTORICAL_REVISION = '39fff84182ae42ecde127e58c60f24b2a6660d84';
import { ARMS } from '../compile/lib/prompt.mjs';
import { lower } from '../compile/lib/resolve.mjs';
import { score, validateDesign } from '../compile/lib/stats.mjs';
import { FAMILIES } from '../compile/lib/tasks.mjs';
import { planOf, usageOf } from '../compile/study.mjs';
import { pagesChecker } from './figures.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const directories = readdirSync(join(root, 'compile/results'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
// The exploratory comparisons keep their own files; tests/compile-explore.test.mjs holds them.
const runs = directories.filter((name) => !name.startsWith('explore-'));
const reference = { main: (plan, bed) => lower(plan, bed, 'main'), candidate: (plan, bed) => lower(plan, bed, 'candidate') };
const rowsOf = (run) => read(`compile/results/${run}/responses.jsonl`).trim().split('\n').map((line) => JSON.parse(line));
const textsOf = (rows) => Object.fromEntries(rows.map((row) => [row.id, row.text]));

test('a pilot on a candidate model differs from compile/pilot.json in the model and its price, and sends the same requests', () => {
  const pilot = json('compile/pilot.json');
  const pilots = runs.filter((name) => name.startsWith('pilot-'));
  assert.deepEqual(pilots, ['pilot-2-haiku-5-5', 'pilot-2-sonnet-5-5', 'pilot-haiku-5-5', 'pilot-sonnet-5-5']);
  const { note: pilotNote, price: pilotPrice, model: { id: pilotId, ...pilotSettings }, ...pilotRest } = pilot;
  for (const name of pilots) {
    const design = json(`compile/results/${name}/design.json`);
    assert.equal(validateDesign(design), design);
    assert.ok(name.endsWith(`-${design.model.id.replace(/^claude-/, '')}`));
    const { note, price, model: { id, ...settings }, ...rest } = design;
    assert.deepEqual([rest, settings], [pilotRest, pilotSettings]);
    assert.notEqual(id, pilotId);
    assert.equal(price.batchFactor, pilotPrice.batchFactor);
    assert.equal(planOf(design).tasksSha256, planOf(pilot).tasksSha256);
    assert.equal(planOf(design).labelsSha256, planOf(pilot).labelsSha256);
  }
});

test('every run: the stored score and usage are what the code computes from the stored answers', () => {
  assert.ok(runs.length > 0);
  for (const run of runs) {
    const design = json(`compile/results/${run}/design.json`);
    const rows = rowsOf(run);
    const batch = json(`compile/results/${run}/batch.json`);
    assert.match(batch.id, /^msgbatch_[A-Za-z0-9]+$/);
    assert.deepEqual([batch.requests, batch.model], [rows.length, design.model]);
    assert.deepEqual(json(`compile/results/${run}/usage.json`), usageOf(design, rows), run);
    // The stored report was lowered by the Hub's own code at the pinned revision. The reference
    // implementation gives the same report on these answers, which is what lets a test recompute it.
    const { lowering, ...stored } = json(`compile/results/${run}/score.json`);
    assert.equal(lowering, `circle-hub ${HISTORICAL_REVISION}`);
    assert.deepEqual(stored, JSON.parse(JSON.stringify(score(design, textsOf(rows), reference).report)), run);
  }
});

const RESULTS = 'compile/results/README.md';
const PREREG = 'compile/prereg.md';
const check = pagesChecker({ read, pages: [RESULTS, PREREG] });
const stored = (run) => ({ design: json(`compile/results/${run}/design.json`), rows: rowsOf(run), usage: json(`compile/results/${run}/usage.json`), score: json(`compile/results/${run}/score.json`) });
// The row of the usage table for one run; every request came back as a finished answer.
function usageRow({ design, usage }) {
  assert.deepEqual([usage.missing, usage.unknown, usage.endings], [0, 0, { end_turn: usage.trials }]);
  return [design.model.id, usage.trials, usage.answers, usage.cutOffAtTheLimit, usage.inputTokens, usage.outputTokens, Number(usage.usd.toFixed(2))];
}

test('the first pilot: what the record page and the revision log say about it', () => {
  const [haiku, sonnet] = ['pilot-haiku-5-5', 'pilot-sonnet-5-5'].map(stored);
  assert.equal(haiku.usage.trials, sonnet.usage.trials);
  // The first number of a cell is the tasks right on both sides, the second the sides left unfinished.
  const scores = ARMS.map((arm) => [arm, ...[haiku, sonnet].map((run) => [run.score.arms[arm].bothSides, run.score.arms[arm].sides.unfinished])]);

  // The notation the prompt did not explain: an object written with the method after a dot.
  const dotted = (rows) => rows.filter((row) => (parseAnswer(row.text)?.steps ?? []).some((step) => typeof step?.object === 'string' && step.object.includes('.')));
  const shapes = (report) => ARMS.reduce((total, arm) => total + (report.arms[arm].unfinishedBy.shape ?? 0), 0);
  const written = new Set(dotted(haiku.rows).flatMap((row) => parseAnswer(row.text).steps.map((step) => step.object)));
  assert.deepEqual(written, new Set(['client.shell', 'dut.command']));
  assert.deepEqual([dotted(haiku.rows).length, dotted(sonnet.rows).length], [shapes(haiku.score), 0]);

  // The parser the pilot ran with read from the first brace to the last one. It could not read an
  // answer that held two objects; those answers are the ones that wrote the dotted form first.
  const firstToLast = (text) => {
    const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
    try {
      return JSON.parse(body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1));
    } catch {
      return null;
    }
  };
  for (const row of haiku.rows) assert.deepEqual(firstToLast(row.text), parseAnswer(row.text));
  const twice = sonnet.rows.filter((row) => firstToLast(row.text) === null);
  for (const row of twice) {
    assert.equal((row.text.match(/\{\s*"handling"/g) ?? []).length, 2);
    assert.match(row.text, /"object"\s*:\s*"client\.shell"/);
    assert.ok(row.id.includes('__literal__none__'));
  }
  for (const row of sonnet.rows) if (!twice.includes(row)) assert.deepEqual(firstToLast(row.text), parseAnswer(row.text));
  const unread = score(sonnet.design, { ...textsOf(sonnet.rows), ...Object.fromEntries(twice.map((row) => [row.id, ''])) }, reference).report;
  assert.deepEqual([twice.length, unread.arms['literal/none'].bothSides, sonnet.score.arms['literal/none'].bothSides], [3, 6, 8]);

  const dottedCount = dotted(haiku.rows).length;
  check('pilot1', {
    [RESULTS]: {
      figures: { tasks: haiku.score.tasks, sides: haiku.score.tasks * 2, dotted: dottedCount, haiku: haiku.design.model.id },
      tables: { usage: [usageRow(haiku), usageRow(sonnet)], scores },
    },
    [PREREG]: {
      figures: {
        trials: haiku.usage.trials,
        dotted: dottedCount,
        haiku: haiku.design.model.id,
        shellObject: 'client.shell',
        commandObject: 'dut.command',
        twice: twice.length,
        sonnet: sonnet.design.model.id,
        arm: 'literal/none',
        unread: unread.arms['literal/none'].bothSides,
        read: sonnet.score.arms['literal/none'].bothSides,
      },
    },
  });
});

test('the second pilot: what the record page says about it', () => {
  const [haiku, sonnet] = ['pilot-2-haiku-5-5', 'pilot-2-sonnet-5-5'].map(stored);
  const both = [haiku, sonnet];
  for (const run of both) for (const arm of ARMS) assert.equal(run.score.arms[arm].sides.unfinished, 0);
  // The first number of a cell is the tasks right on both sides, the second those of the first seven kinds.
  const scores = ARMS.map((arm) => [arm, ...both.map((run) => [run.score.arms[arm].bothSides, run.score.arms[arm].confirmatory.bothSides])]);
  const sides = [];
  const portable = [];
  for (const arm of ARMS)
    for (const run of both) {
      const { sides: where, portable: carried } = run.score.arms[arm];
      assert.deepEqual([where.critical, carried.answers, carried.tasks], [0, run.score.tasks * 2, run.score.tasks]);
      sides.push([arm, run.design.model.id, where.correct, where.correct_clarification, where.wrong, where.unneeded_stop]);
      portable.push([arm, run.design.model.id, carried.rightElsewhere, carried.oneAnswerBothSides]);
    }
  // Which way the two comparisons of the pre-registration point. A pilot tests neither.
  for (const run of both) assert.deepEqual([run.score.tests.h1.onlyRole, run.score.tests.h2.onlyService, run.score.tests.h2.onlyLiteral], [0, 0, 0]);
  // A bed address carried into the plan by a custom declaration instead of being chosen by the program.
  const escaped = (run) => ARMS.map((arm) => run.score.arms[arm].routes.escaped);
  assert.deepEqual([escaped(haiku), escaped(sonnet)], [[0, 0, 0, 0, 0], [0, 1, 1, 0, 0]]);
  check('pilot2', {
    [RESULTS]: {
      figures: {
        tasks: haiku.score.tasks,
        sides: haiku.score.tasks * 2,
        confirmatory: haiku.score.confirmatoryTasks,
        kinds: FAMILIES.filter((family) => family.confirmatory).length,
        armService: 'service/none',
        armRole: 'role/none',
        haiku: haiku.design.model.id,
        sonnet: sonnet.design.model.id,
        onlyServiceHaiku: haiku.score.tests.h1.onlyService,
        onlyServiceSonnet: sonnet.score.tests.h1.onlyService,
        escapedIn: 'role/none',
        escapedAlso: 'role/skill',
        escaped: sonnet.score.arms['role/none'].routes.escaped,
      },
      tables: { usage: [usageRow(haiku), usageRow(sonnet)], scores, sides, portable },
    },
    [PREREG]: { figures: { trials: haiku.usage.trials, answers: haiku.usage.answers + sonnet.usage.answers } },
  });
});
