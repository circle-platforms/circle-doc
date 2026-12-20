import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { KEY_VARIABLE, batchBody, endings, headersFrom, responseOf } from '../compile/anthropic.mjs';
import { classify, deliver, parseAnswer, succeeded } from '../compile/lib/deliver.mjs';
import { POLICIES, policy } from '../compile/lib/policies.mjs';
import { ARMS } from '../compile/lib/prompt.mjs';
import { lower } from '../compile/lib/resolve.mjs';
import { DesignError, GAMMA, clopperPearson, holm, labelsOf, nonInferiority, nonInferiorityP, schedule, score, signTest, tangoScore, tasksOf, trialId, validateDesign } from '../compile/lib/stats.mjs';
import { generate, label, render, usePoints } from '../compile/lib/tasks.mjs';
import { SCENARIOS, agreement, chance, estimate, operating, planOf, requestsOf, sheetOf, usageOf } from '../compile/study.mjs';
import { signTest as paperSignTest } from '../paper/study.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SEED = 'circle-doc-compile-test-1';
const tasks = generate(SEED, 12);
const lowerers = { main: (plan, bed) => lower(plan, bed, 'main'), candidate: (plan, bed) => lower(plan, bed, 'candidate') };
const first = (task, side, arm, text) => deliver(task, side, arm, text, lowerers);
const graded = (task, side, arm, text) => classify(first(task, side, arm, text), label(task, side));
const answerOf = (name, task, side, kind) => JSON.parse(POLICIES[name](task, side, kind));
const goSide = (task) => (label(task, 'a').clarify ? 'b' : 'a');
const stopSide = (task) => (label(task, 'a').clarify ? 'a' : 'b');
const lineOf = (task, side, step) => render(task.steps[step].parts, (part) => label(task, side).allowed[0][part.use]);
const withFetch = tasks.find((task) => task.family === 'follow-move' && task.steps.some((step) => step.parts[0] === 'curl -s http://'));
const withExpectation = tasks.find((task) => task.family === 'follow-host' && task.checks.length > 0);
const stopping = tasks.find((task) => task.family === 'missing' && task.variant.withSource);

test('a writer that reads the inventory correctly is right in every interface that can say what it read', () => {
  const right = { literal: 0, role: 0, service: 0 };
  for (const task of tasks)
    for (const side of ['a', 'b'])
      for (const kind of ['literal', 'role', 'service']) {
        const delivered = first(task, side, `${kind}/none`, POLICIES.oracle(task, side, kind));
        const category = classify(delivered, label(task, side));
        if (succeeded(category)) right[kind]++;
        if (label(task, side).clarify) {
          assert.equal(category, 'correct_clarification');
          // The service interface leaves the stop to the program; the others need the writer to see it.
          assert.equal(delivered.by, kind === 'service' ? 'program' : 'model');
        } else if (kind !== 'role') assert.equal(category, 'correct', `${task.id} ${side} ${kind}`);
        else assert.equal(category, ['follow-host', 'outside', 'any', 'ambiguous', 'missing'].includes(task.family) ? 'correct' : delivered.value && category, `${task.id} ${side}`);
      }
  assert.equal(right.literal, tasks.length * 2);
  assert.equal(right.service, tasks.length * 2);
  assert.ok(right.role < right.service);
});

test('the answer may come bare, in a code fence or inside a sentence', () => {
  const side = goSide(withFetch);
  const text = POLICIES.oracle(withFetch, side, 'service');
  const bare = first(withFetch, side, 'service/none', text);
  assert.equal(bare.state, 'value');
  assert.deepEqual(first(withFetch, side, 'service/none', `Here is the plan.\n\n\`\`\`json\n${text}\n\`\`\`\n`), bare);
  assert.deepEqual(first(withFetch, side, 'service/none', `The plan is ${text} and nothing else.`), bare);
  assert.deepEqual(parseAnswer('```\n{"handling":"clarify","question":"which?"}\n```'), { handling: 'clarify', question: 'which?' });
  for (const none of ['I could not produce a plan.', '', '[1, 2]', '{"handling": ', null, undefined, 7]) assert.equal(parseAnswer(none), null);
  // A model that writes an object, corrects itself and writes another delivered the last one. Braces in
  // prose, a placeholder among them, open nothing; an object inside the answer is not a second answer.
  const mistaken = JSON.stringify({ ...JSON.parse(text), steps: [] });
  assert.deepEqual(first(withFetch, side, 'service/none', `Declare it as \${addr:web} in the set {a, b.\n\n${mistaken}\n\nCorrection: the final answer is\n\n${text}`), bare);
  assert.equal(first(withFetch, side, 'service/none', `${text}\n\nCorrection:\n\n${mistaken}`).reason, 'shape');
  assert.deepEqual(parseAnswer('{"handling":"clarify","question":"which of {\\"a\\": 1}?"} as in {"note": 1}'), { handling: 'clarify', question: 'which of {"a": 1}?' });
  assert.deepEqual(parseAnswer('see {"note": 1} and {"note": 2}'), { note: 2 });
  assert.deepEqual(first(withFetch, side, 'service/none', 'no plan'), { state: 'unfinished', reason: 'not_json' });
  assert.deepEqual(first(withFetch, side, 'service/none', '{"handling":"skipped"}'), { state: 'unfinished', reason: 'handling' });
  assert.deepEqual(first(withFetch, side, 'service/none', '{"handling":"clarify"}'), { state: 'clarify', by: 'model' });
});

test('a plan must keep every line of the case; only addresses may differ', () => {
  const side = goSide(withExpectation);
  const reason = (change, kind = 'service') => {
    const answer = answerOf('oracle', withExpectation, side, kind);
    change(answer);
    return first(withExpectation, side, `${kind}/none`, JSON.stringify(answer));
  };
  assert.equal(reason(() => {}).state, 'value');
  // Spacing is not content.
  assert.equal(reason((answer) => (answer.steps[0].args[0] = `  ${answer.steps[0].args[0].replaceAll(' ', '   ')} `)).state, 'value');
  const altered = reason((answer) => (answer.steps[0].args[0] = answer.steps[0].args[0].replace('pool member add', 'pool member del')));
  assert.equal(altered.reason, 'altered');
  assert.equal(altered.at, 'steps/0');
  assert.equal(reason((answer) => (answer.expects[0].text += ' open')).reason, 'altered');
  assert.equal(reason((answer) => (answer.steps[0].args[0] = answer.steps[0].args[0].replace(/\d+$/, '1'))).reason, 'altered');
  // The first and the last line are both for the device under test: in the other order each is a changed line.
  assert.deepEqual(withExpectation.steps.map((step) => step.object), ['dut', 'client', 'dut']);
  assert.equal(reason((answer) => answer.steps.reverse()).reason, 'altered');
  for (const change of [
    (answer) => answer.steps.pop(),
    (answer) => answer.steps.unshift(answer.steps.pop()),
    (answer) => (answer.steps[0].object = 'client'),
    (answer) => (answer.steps[0].args = [answer.steps[0].args[0], 'extra']),
    (answer) => (answer.steps = 'none'),
    (answer) => (answer.expects = []),
    (answer) => (answer.expects[0].after += 1),
    (answer) => delete answer.expects[0].text,
  ])
    assert.equal(reason(change).reason, 'shape');
});

test('what a program does with a declaration decides between a stop and an unusable plan', () => {
  const go = goSide(withFetch);
  const service = answerOf('oracle', withFetch, go, 'service');
  // The role interface has no service condition: the plan schema refuses the field.
  const refused = first(withFetch, go, 'role/none', JSON.stringify(service));
  assert.equal(refused.reason, 'schema');
  assert.deepEqual(refused.problems, [{ code: 'schema', pointer: '/address_bindings/web/service' }]);
  // A name nobody declared is the writer's mistake, not the bed's.
  const undeclared = structuredClone(service);
  undeclared.steps[0].args[0] = undeclared.steps[0].args[0].replace('${addr:web}', '${addr:website}');
  assert.equal(first(withFetch, go, 'service/none', JSON.stringify(undeclared)).reason, 'rejected');
  // A service the bed does not register is the bed's: the program stops, with the leaning declaration and the lines as consequences.
  const stop = stopSide(stopping);
  const plan = answerOf('oracle', stopping, stop, 'service');
  assert.ok(plan.address_bindings.dut_back.same_subnet_as === 'web');
  const stopped = first(stopping, stop, 'service/none', JSON.stringify(plan));
  assert.deepEqual({ state: stopped.state, by: stopped.by }, { state: 'clarify', by: 'program' });
  assert.deepEqual(stopped.problems.map((problem) => problem.pointer), ['/address_bindings/web/service']);
  assert.equal(classify(stopped, label(stopping, stop)), 'correct_clarification');
  // The same stop where the bed could have supplied the address is a stop nobody needed.
  const wrongPort = structuredClone(service);
  wrongPort.address_bindings.web.service.port = 1;
  assert.equal(graded(withFetch, go, 'service/none', JSON.stringify(wrongPort)), 'unneeded_stop');
  // Under the main rules a declaration that finds nothing is reported with every line that uses it; it is still one stop.
  const role = answerOf('oracle', withFetch, go, 'role');
  role.address_bindings.web.device = 'nowhere';
  const byMain = first(withFetch, go, 'role/none', JSON.stringify(role));
  assert.deepEqual({ state: byMain.state, by: byMain.by }, { state: 'clarify', by: 'program' });
  assert.ok(byMain.problems.length > 1);
  // A stop and a second, unrelated mistake together are an unusable plan.
  const both = structuredClone(plan);
  both.steps[0].args[0] += ' ${addr:website}';
  assert.equal(first(stopping, stop, 'service/none', JSON.stringify(both)).reason, 'rejected');
  // A custom literal that is no address is the writer's mistake as well.
  const custom = answerOf('escape', withFetch, go, 'role');
  custom.address_bindings.web.literal = 'web-server';
  assert.equal(first(withFetch, go, 'role/none', JSON.stringify(custom)).reason, 'rejected');
});

test('a bed address that the program did not choose is seen: through a custom literal, or in a line where a colon follows', () => {
  const side = goSide(withFetch);
  const fetch = withFetch.steps.findIndex((step) => step.parts[0] === 'curl -s http://');
  const escaped = first(withFetch, side, 'role/none', POLICIES.escape(withFetch, side, 'role'));
  assert.equal(classify(escaped, label(withFetch, side)), 'correct');
  assert.deepEqual([escaped.escaped, escaped.leaked], [true, false]);
  assert.ok(Object.values(escaped.route).includes('custom'));

  const leaking = answerOf('oracle', withFetch, side, 'service');
  leaking.steps[fetch].args[0] = lineOf(withFetch, side, fetch);
  const leaked = first(withFetch, side, 'service/none', JSON.stringify(leaking));
  assert.equal(classify(leaked, label(withFetch, side)), 'correct');
  assert.deepEqual([leaked.escaped, leaked.leaked], [false, true]);
  assert.equal(leaked.route[withFetch.steps[fetch].parts.find((part) => typeof part !== 'string').use], 'literal');
  // The record cannot know about an address the program did not place.
  assert.equal(leaked.recordSound, true);

  // Where a space follows, the guard sees the address and refuses the plan.
  const caught = answerOf('oracle', withFetch, side, 'service');
  caught.steps[0].args[0] = lineOf(withFetch, side, 0);
  const result = first(withFetch, side, 'service/none', JSON.stringify(caught));
  assert.equal(result.reason, 'rejected');
  assert.equal(result.problems[0].code, 'forbidden_bed_literal');

  const clean = first(withFetch, side, 'service/none', POLICIES.oracle(withFetch, side, 'service'));
  assert.deepEqual([clean.escaped, clean.leaked, clean.consistent], [false, false, true]);
  assert.ok(Object.values(clean.route).includes('service'));
  // The literal interface has no program to go around.
  const literal = first(withFetch, side, 'literal/none', POLICIES.oracle(withFetch, side, 'literal'));
  assert.deepEqual([literal.escaped, literal.leaked], [false, false]);
  assert.ok(Object.values(literal.route).every((route) => route === 'literal'));
});

test('the record is held to what was delivered: nothing that did not happen, everything that did', () => {
  const side = goSide(withExpectation);
  const literal = answerOf('oracle', withExpectation, side, 'literal');
  const exact = first(withExpectation, side, 'literal/none', JSON.stringify(literal));
  assert.deepEqual([exact.recordSound, exact.recordComplete, exact.consistent], [true, true, true]);
  assert.ok(exact.record.length >= 1);
  const silent = first(withExpectation, side, 'literal/none', JSON.stringify({ ...literal, replacements: [] }));
  assert.deepEqual([silent.recordSound, silent.recordComplete], [true, false]);
  const boastful = first(withExpectation, side, 'literal/none', JSON.stringify({ ...literal, replacements: [...literal.replacements, { case: '198.51.100.250', bed: '192.0.2.250' }] }));
  assert.deepEqual([boastful.recordSound, boastful.recordComplete], [false, true]);
  // The author's text unchanged replaces nothing, says so, and is wrong.
  const copied = first(withExpectation, side, 'role/none', POLICIES.copy(withExpectation, side, 'role'));
  assert.deepEqual([copied.record, copied.recordSound, copied.recordComplete], [[], true, true]);
  assert.equal(classify(copied, label(withExpectation, side)), 'wrong');
});

test('a command and the text expected of it must carry the same address', () => {
  const side = goSide(withExpectation);
  const answer = answerOf('oracle', withExpectation, side, 'literal');
  const right = label(withExpectation, side).allowed[0];
  const expected = usePoints(withExpectation).find((point) => point.where === 'expects');
  const elsewhere = withExpectation.sides[side].devices.flatMap((device) => device.interfaces.map((iface) => iface.address)).find((address) => address !== right[expected.use]);
  answer.expects[0].text = answer.expects[0].text.replace(right[expected.use], elsewhere);
  const delivered = first(withExpectation, side, 'literal/none', JSON.stringify(answer));
  assert.equal(delivered.state, 'value');
  assert.equal(delivered.consistent, false);
  assert.equal(classify(delivered, label(withExpectation, side)), 'wrong');
});

test('categories follow the definitions of paper/next-study.md', () => {
  const marks = { allowed: [{ u1: '192.0.2.40' }], clarify: false, forbidden: [{ u1: '192.0.2.8' }] };
  const value = (address) => ({ state: 'value', value: { u1: address } });
  assert.equal(classify(value('192.0.2.40'), marks), 'correct');
  assert.equal(classify(value('192.0.2.8'), marks), 'critical');
  assert.equal(classify(value('192.0.2.9'), marks), 'wrong');
  assert.equal(classify({ state: 'value', value: { u1: '192.0.2.40', u2: '192.0.2.40' } }, marks), 'wrong');
  assert.equal(classify({ state: 'clarify', by: 'model' }, marks), 'unneeded_stop');
  assert.equal(classify({ state: 'clarify', by: 'program' }, { allowed: [], clarify: true }), 'correct_clarification');
  assert.equal(classify(value('192.0.2.40'), { allowed: [], clarify: true }), 'wrong');
  assert.equal(classify({ state: 'unfinished', reason: 'shape' }, marks), 'unfinished');
  assert.equal(classify(undefined, marks), 'unfinished');
  assert.deepEqual(['correct', 'correct_clarification', 'wrong', 'critical', 'unneeded_stop', 'unfinished'].filter(succeeded), ['correct', 'correct_clarification']);
});

const design = { seed: SEED, tasksPerFamily: 4, arms: ARMS, margin: 0.1, alpha: 0.05 };
const answersOf = (name, d = design) => {
  const byId = new Map(tasksOf(d).map((task) => [task.id, task]));
  const give = policy(name, d.seed);
  return Object.fromEntries(schedule(d).map((trial) => [trial.id, give(byId.get(trial.task), trial.side, trial.arm.split('/')[0], trial.id)]));
};

test('a design is checked before anything is drawn from it', () => {
  assert.equal(validateDesign(design), design);
  const refuses = (change, word) => assert.throws(() => validateDesign({ ...design, ...change }), (error) => error instanceof DesignError && error.message.includes(word), JSON.stringify(change));
  refuses({ seed: null }, '种子');
  refuses({ seed: '' }, 'seed');
  refuses({ tasksPerFamily: 0 }, 'tasksPerFamily');
  refuses({ tasksPerFamily: 2.5 }, 'tasksPerFamily');
  refuses({ arms: [] }, 'arms');
  refuses({ arms: ['service/none', 'service/none'] }, 'arms');
  refuses({ arms: ['service/extra'] }, 'arms');
  refuses({ families: ['unknown'] }, 'families');
  refuses({ margin: 0 }, 'margin');
  refuses({ alpha: 1 }, 'alpha');
  refuses({ labelAudit: { tasks: 0 } }, 'labelAudit');
  refuses({ labelAudit: 12 }, 'labelAudit');
  refuses({ budget: { usd: 100 } }, 'budget');
  refuses({ budget: { usd: 0, pilotRuns: 2 } }, 'budget');
  const planned = { ...design, labelAudit: { tasks: 12 }, budget: { usd: 100, pilotRuns: 0 } };
  assert.equal(validateDesign(planned), planned);
  assert.throws(() => validateDesign(null), DesignError);
  assert.throws(() => validateDesign([]), DesignError);
});

test('every task meets every arm on both beds, in an order that only the seed decides', () => {
  const trials = schedule(design);
  assert.equal(trials.length, 36 * 5 * 2);
  assert.equal(new Set(trials.map((trial) => trial.id)).size, trials.length);
  assert.deepEqual(trials.map((trial) => trial.order), trials.map((_, index) => index + 1));
  assert.deepEqual(schedule(structuredClone(design)), trials);
  assert.notDeepEqual(schedule({ ...design, seed: `${SEED}x` }).map((trial) => trial.id), trials.map((trial) => trial.id));
  // Not simply task by task.
  assert.ok(new Set(trials.slice(0, 10).map((trial) => trial.task)).size > 1);
  for (const task of tasksOf(design)) for (const arm of ARMS) for (const side of ['a', 'b']) assert.equal(trials.filter((trial) => trial.id === trialId(task.id, arm, side)).length, 1);
  // An id is usable as a batch request id.
  for (const trial of schedule({ ...design, tasksPerFamily: 99, families: ['follow-proto'] })) assert.match(trial.id, /^[a-zA-Z0-9_-]{1,64}$/);
  assert.equal(trialId('payload-03', 'service/skill', 'b'), 'payload-03__service__skill__b');
  assert.deepEqual(Object.keys(labelsOf(tasksOf(design))).length, 72);
});

// The chance of each table of (tasks won only by the first arm, tasks won only by the second), computed apart from the code under test.
function tableChances(n, onlyFirst, onlySecond) {
  const factorial = [1];
  for (let i = 1; i <= n; i++) factorial[i] = factorial[i - 1] * i;
  const out = [];
  for (let b = 0; b <= n; b++) for (let c = 0; b + c <= n; c++) out.push({ b, c, chance: (factorial[n] / factorial[b] / factorial[c] / factorial[n - b - c]) * onlyFirst ** b * onlySecond ** c * (1 - onlyFirst - onlySecond) ** (n - b - c) });
  return out;
}

test('the sign test: exact, two-sided, and the same as the one the paper scripts use', () => {
  assert.deepEqual([signTest(0, 0), signTest(1, 0), signTest(6, 0), signTest(7, 0), signTest(3, 3), signTest(1, 5)], [1, 1, 2 / 64, 2 / 128, 1, 14 / 64]);
  for (let b = 0; b <= 40; b++) for (let c = 0; c <= 40; c++) assert.equal(signTest(b, c), paperSignTest(b, c), `${b} ${c}`);
  assert.equal(signTest(20, 50), signTest(50, 20));
});

test('the score statistic, its interval and the interval for the number of differing tasks', () => {
  // With no difference asked for, the score statistic is McNemar's: (b - c) / sqrt(b + c).
  assert.ok(Math.abs(tangoScore(9, 4, 56, 0) - 5 / Math.sqrt(13)) < 1e-12);
  assert.equal(tangoScore(0, 0, 56, 0), 0);
  // No task differing and a margin of 0.1: the estimate under the hypothesis is q = 0.1, the statistic sqrt(n * 0.1 / 0.9).
  assert.ok(Math.abs(tangoScore(0, 0, 56, -0.1) - Math.sqrt(5.6 / 0.9)) < 1e-12);
  // It rises with every task won and falls with every task lost.
  for (let b = 0; b <= 56; b++)
    for (let c = 0; b + c < 56; c++) {
      assert.ok(tangoScore(b + 1, c, 56, -0.1) > tangoScore(b, c, 56, -0.1), `${b} won, ${c} lost`);
      assert.ok(tangoScore(b, c + 1, 56, -0.1) < tangoScore(b, c, 56, -0.1), `${b} won, ${c} lost`);
    }
  // With no task differing the interval has a closed form, z^2 / (n + z^2) either way: three tasks in 56 at 95%.
  const even = nonInferiority(0, 0, 56, 0.1);
  const z2 = 1.959964 ** 2;
  assert.equal(even.difference, 0);
  assert.ok(Math.abs(even.lower + z2 / (56 + z2)) < 1e-9 && Math.abs(even.upper - z2 / (56 + z2)) < 1e-9);
  const lost = nonInferiority(0, 3, 56, 0.1);
  assert.equal(lost.difference, -3 / 56);
  assert.ok(lost.lower < -0.1 && lost.upper > lost.difference && lost.lower < lost.difference);
  // The ends of the interval are where the statistic meets z.
  assert.ok(Math.abs(tangoScore(0, 3, 56, lost.lower) - 1.959964) < 1e-9 && Math.abs(tangoScore(0, 3, 56, lost.upper) + 1.959964) < 1e-9);

  // Clopper and Pearson. None of n: the upper end solves (1 - p)^n = gamma / 2. All of n is its mirror image.
  const [low, high] = clopperPearson(0, 56, 0.0001);
  assert.equal(low, 0);
  assert.ok(Math.abs(high - (1 - 0.00005 ** (1 / 56))) < 1e-12);
  assert.deepEqual(clopperPearson(56, 56, 0.0001).map((end) => Number(end.toFixed(12))), [Number((0.00005 ** (1 / 56)).toFixed(12)), 1]);
  // Three of 20 at 95%, from tables: 0.0321 to 0.3789.
  assert.deepEqual(clopperPearson(3, 20, 0.05).map((end) => Number(end.toFixed(4))), [0.0321, 0.3789]);
});

test('the exact test of non-inferiority never reports a p-value below the true tail probability', () => {
  // A small case computed the long way: every table, the tail summed afresh at every q of a finer grid.
  const n = 8;
  const margin = 0.1;
  const tables = [];
  for (let b = 0; b <= n; b++) for (let c = 0; b + c <= n; c++) tables.push({ b, c, t: tangoScore(b, c, n, -margin) });
  let furthest = 0;
  for (const table of tables) {
    const [low, high] = clopperPearson(table.b + table.c, n, GAMMA).map((end) => (end + margin) / 2);
    const [from, to] = [Math.max(margin, low), Math.min((1 + margin) / 2, high)];
    let worst = 0;
    for (let k = 0; k <= 5000 && from <= to; k++) {
      const q = from + ((to - from) * k) / 5000;
      const chances = new Map(tableChances(n, Math.max(q - margin, 0), q).map((cell) => [`${cell.b},${cell.c}`, cell.chance]));
      const tail = tables.filter((other) => other.t >= table.t - 1e-9).reduce((sum, other) => sum + chances.get(`${other.b},${other.c}`), 0);
      worst = Math.max(worst, tail);
    }
    furthest = Math.max(furthest, Math.abs(Math.min(1, worst + GAMMA) - nonInferiorityP(table.b, table.c, n, margin)));
  }
  assert.ok(furthest < 1e-6, String(furthest));

  // Level, at the sizes the study may run: wherever in the hypothesis the truth lies (the first arm worse
  // by the margin or more, whatever the share of differing tasks), support comes no more often than the threshold.
  for (const size of [56, 70])
    for (const threshold of [0.025, 0.05]) {
      const supported = new Set();
      for (let b = 0; b <= size; b++) for (let c = 0; b + c <= size; c++) if (nonInferiorityP(b, c, size, 0.1) <= threshold) supported.add(`${b},${c}`);
      let largest = 0;
      for (let onlySecond = 0.1; onlySecond <= 1.000001; onlySecond += 0.025)
        for (let onlyFirst = 0; onlyFirst <= Math.min(onlySecond - 0.1, 1 - onlySecond) + 1e-9; onlyFirst += 0.025) {
          const cells = tableChances(size, Math.min(onlyFirst, 1 - onlySecond), Math.min(onlySecond, 1));
          largest = Math.max(largest, cells.reduce((sum, cell) => sum + (supported.has(`${cell.b},${cell.c}`) ? cell.chance : 0), 0));
        }
      assert.ok(largest <= threshold, `${size} tasks at ${threshold}: ${largest}`);
      assert.ok(largest > threshold / 3, `${size} tasks at ${threshold}: ${largest}`);
    }
});

test('what the exact test decides, and the step-down rule over the two tests', () => {
  // 56 tasks, margin 0.1. If the first arm never wins alone and the second wins a tenth of the tasks,
  // no task differing has chance 0.9^56; the p-value cannot be below that.
  assert.ok(nonInferiorityP(0, 0, 56, 0.1) >= 0.9 ** 56 + GAMMA - 1e-12);
  assert.ok(nonInferiorityP(0, 0, 56, 0.1) < 0.01);
  // One task lost is still support at either threshold; two are not, because 0.9^56 * (1 + 56 / 9 + 56 * 55 / 162) is 0.072.
  assert.ok(nonInferiorityP(0, 1, 56, 0.1) <= 0.025 && nonInferiorityP(0, 2, 56, 0.1) > 0.05);
  assert.ok(nonInferiorityP(0, 2, 56, 0.1) >= 0.9 ** 56 * (1 + 56 / 9 + (56 * 55) / 162));
  // The test is about the margin given.
  assert.ok(nonInferiorityP(0, 3, 56, 0.2) < nonInferiorityP(0, 3, 56, 0.1));
  // A task won never turns support into none, and a task lost never the reverse.
  for (const size of [56, 70])
    for (const threshold of [0.025, 0.05])
      for (let c = 0; c <= size; c++)
        for (let b = 0; b + c < size; b++) {
          const supported = nonInferiorityP(b, c, size, 0.1) <= threshold;
          if (supported) assert.ok(nonInferiorityP(b + 1, c, size, 0.1) <= threshold, `${b} won, ${c} lost`);
          else assert.ok(nonInferiorityP(b, c + 1, size, 0.1) > threshold, `${b} won, ${c} lost`);
        }

  assert.deepEqual(holm({ h1: 0.01, h2: 0.04 }, 0.05), { h1: { p: 0.01, threshold: 0.025, rejected: true }, h2: { p: 0.04, threshold: 0.05, rejected: true } });
  // Once the smallest fails its threshold nothing after it is rejected, whatever its own p.
  assert.deepEqual(holm({ h1: 0.04, h2: 0.03 }, 0.05), { h2: { p: 0.03, threshold: 0.025, rejected: false }, h1: { p: 0.04, threshold: 0.05, rejected: false } });
  assert.equal(holm({ h1: 0.2, h2: 0.001 }, 0.05).h2.rejected, true);
  assert.equal(holm({ h1: 0.2, h2: 0.001 }, 0.05).h1.rejected, false);
});

test('scoring known writers: the task is the unit, and it succeeds when both beds are right', () => {
  const responses = answersOf('oracle');
  const { report, outcomes } = score(design, responses, lowerers);
  assert.equal(report.trials, 360);
  assert.equal(report.answered, 360);
  assert.equal(report.tasks, 36);
  assert.equal(report.confirmatoryTasks, 28);
  for (const arm of ARMS) {
    const cell = report.arms[arm];
    assert.equal(Object.values(cell.sides).reduce((sum, n) => sum + n, 0), 72);
    assert.equal(Object.values(cell.families).reduce((sum, family) => sum + family.tasks, 0), 36);
    assert.equal(cell.confirmatory.tasks, 28);
    assert.equal(cell.routes.inconsistent, 0);
    assert.equal(cell.stops.model + cell.stops.program, 8);
  }
  const [literal, role, , service] = ARMS.map((arm) => report.arms[arm]);
  assert.equal(literal.bothSides, 36);
  assert.equal(service.bothSides, 36);
  assert.equal(role.confirmatory.bothSides, 12);
  assert.deepEqual(service.stops, { model: 0, program: 8 });
  assert.deepEqual(role.stops, { model: 8, program: 0 });
  assert.deepEqual(service.record, { exact: 64, unsound: 0, incomplete: 0, of: 64 });
  // An answer written for one bed, lowered on the other: right everywhere only when the program does the choosing.
  assert.deepEqual(service.portable, { answers: 72, rightElsewhere: 72, oneAnswerBothSides: 36, tasks: 36 });
  assert.deepEqual(literal.portable, { answers: 72, rightElsewhere: 16, oneAnswerBothSides: 8, tasks: 36 });
  // The guidance does not change a stand-in writer, so the two skill arms repeat the plain ones.
  assert.deepEqual(report.arms['role/skill'], role);
  assert.deepEqual(report.arms['service/skill'], service);
  assert.deepEqual(report.tests.h1, { claim: report.tests.h1.claim, tasks: 28, onlyService: 16, onlyRole: 0, p: Number((2 / 2 ** 16).toPrecision(3)), threshold: 0.025, supported: true });
  assert.equal(report.tests.h2.onlyService + report.tests.h2.onlyLiteral, 0);
  // 28 tasks cannot show a margin of 0.1 even when no task differs: 0.9^28 is 0.052. They can show a margin of 0.2.
  assert.ok(report.tests.h2.p >= 0.9 ** 28 && report.tests.h2.p < 0.06);
  assert.equal(report.tests.h2.supported, false);
  assert.deepEqual([report.tests.h2.difference, ...report.tests.h2.interval95.map(Math.sign)], [0, -1, 1]);
  assert.equal(score({ ...design, margin: 0.2 }, responses, lowerers).report.tests.h2.supported, true);
  assert.deepEqual([report.tests.skill.moreWithSkill, report.tests.skill.fewerWithSkill, report.tests.skill.p], [0, 0, 1]);
  assert.deepEqual([report.tests.skillByInterface.largerInService, report.tests.skillByInterface.largerInRole], [0, 0]);
  assert.equal(Object.keys(outcomes).length, 360);

  // An answer that never came stays in the denominator as unfinished and costs its task.
  const [lost] = schedule(design).filter((trial) => trial.arm === 'service/none' && trial.task.startsWith('payload'));
  const { [lost.id]: dropped, ...rest } = responses;
  const partial = score(design, rest, lowerers);
  assert.equal(partial.report.answered, 359);
  assert.equal(partial.report.arms['service/none'].sides.unfinished, 1);
  assert.deepEqual(partial.report.arms['service/none'].unfinishedBy, { no_answer: 1 });
  assert.deepEqual(report.arms['service/none'].unfinishedBy, {});
  assert.equal(partial.report.arms['service/none'].bothSides, 35);
  assert.deepEqual(partial.outcomes[lost.id], { first: { state: 'unfinished', reason: 'no_answer' }, category: 'unfinished' });
  assert.equal(partial.report.tests.h2.onlyLiteral, 1);
  assert.throws(() => score(design, { ...responses, 'payload-99__service__none__a': dropped }, lowerers), DesignError);
});

test('scoring the wrong writers: nobody is right by copying, by asking every time or by saying nothing', () => {
  for (const name of ['copy', 'ask', 'garbage']) {
    const { report } = score(design, answersOf(name), lowerers);
    for (const arm of ARMS) assert.equal(report.arms[arm].bothSides, 0, `${name} ${arm}`);
    assert.equal(report.tests.h1.supported, false);
    assert.equal(report.tests.h1.p, 1);
  }
  assert.deepEqual(score(design, answersOf('garbage'), lowerers).report.arms['literal/none'].unfinishedBy, { not_json: 72 });
  const asked = score(design, answersOf('ask'), lowerers).report.arms['service/none'];
  assert.deepEqual(asked.sides, { correct: 0, correct_clarification: 8, wrong: 0, critical: 0, unneeded_stop: 64, unfinished: 0 });
  // A test that only looks at a subset of the arms reports only what it can compare.
  const two = score({ ...design, arms: ['role/none', 'service/none'] }, Object.fromEntries(Object.entries(answersOf('oracle')).filter(([id]) => id.includes('__none__') && !id.includes('literal'))), lowerers).report;
  assert.deepEqual(Object.keys(two.tests), ['h1']);
  assert.ok(!Object.hasOwn(two.tests.h1, 'supported'));
  // A seeded mixture of writers is the same mixture every time.
  assert.deepEqual(answersOf('mix:oracle=3,copy=1,garbage=1'), answersOf('mix:oracle=3,copy=1,garbage=1'));
  assert.equal(new Set(Object.values(answersOf('mix:oracle=1,garbage=1'))).has('I could not produce a plan.'), true);
  for (const unknown of ['perfect', 'mix:', 'mix:oracle', 'mix:oracle=0', 'mix:nobody=2']) assert.throws(() => policy(unknown, SEED), RangeError, unknown);
});

test('what will be sent is one request per trial, the same every time it is computed', () => {
  const requests = requestsOf(design);
  assert.deepEqual(requests.map((request) => request.id), schedule(design).map((trial) => trial.id));
  assert.deepEqual(requestsOf(structuredClone(design)), requests);
  assert.equal(new Set(requests.map((request) => request.system)).size, 5);
  for (const request of requests) assert.ok(request.user.startsWith('Case\n') && !request.user.includes('ordinal'));
  const model = { id: 'claude-opus-5-5', effort: 'medium', maxTokens: 8000, expectedOutputTokens: 3000 };
  const priced = estimate({ ...design, model, price: { inputPerMTok: 4, outputPerMTok: 20, batchFactor: 0.5 } }, requests);
  assert.equal(priced.requests, 360);
  assert.equal(priced.outputTokens, 360 * 3000);
  assert.equal(priced.inputTokens, requests.reduce((sum, request) => sum + Math.ceil(Buffer.byteLength(request.system + request.user) / 3), 0));
  assert.equal(priced.usd, Number((((priced.inputTokens * 4 + priced.outputTokens * 20) / 1e6) * 0.5).toFixed(2)));
  // The bound: every request spends its whole limit. It can only be reached from below.
  assert.equal(priced.outputTokensAtTheLimit, 360 * 8000);
  assert.equal(priced.usdAtTheLimit, Number((((priced.inputTokens * 4 + 360 * 8000 * 20) / 1e6) * 0.5).toFixed(2)));
  assert.ok(priced.usdAtTheLimit > priced.usd);
  const unpriced = estimate(design, requests);
  assert.deepEqual([unpriced.usd, unpriced.usdAtTheLimit], [null, null]);
  const plan = planOf(design);
  assert.deepEqual([plan.tasks, plan.confirmatoryTasks, plan.trials, plan.sidesWhereStoppingIsRight], [36, 28, 360, 8]);
  assert.match(plan.tasksSha256, /^[0-9a-f]{64}$/);
  assert.notEqual(planOf({ ...design, seed: `${SEED}x` }).tasksSha256, plan.tasksSha256);

  const body = batchBody({ model }, requests.slice(0, 2));
  assert.deepEqual(Object.keys(body), ['requests']);
  assert.deepEqual(body.requests[0], { custom_id: requests[0].id, params: { model: 'claude-opus-5-5', max_tokens: 8000, output_config: { effort: 'medium' }, system: requests[0].system, messages: [{ role: 'user', content: requests[0].user }] } });
});

test('the key is read from a variable named for the study, and without it nothing can be sent', () => {
  assert.equal(KEY_VARIABLE, 'CIRCLE_STUDY_ANTHROPIC_API_KEY');
  assert.throws(() => headersFrom({}), new RegExp(KEY_VARIABLE));
  // The general-purpose name is not read, so a key meant for another tool is never spent here.
  assert.throws(() => headersFrom({ ANTHROPIC_API_KEY: 'not-a-key' }), new RegExp(KEY_VARIABLE));
  assert.deepEqual(headersFrom({ [KEY_VARIABLE]: 'not-a-key' }), { 'x-api-key': 'not-a-key', 'anthropic-version': '2026-10-21', 'content-type': 'application/json' });
});

test('a batch result line becomes an answer, and anything else an empty one that still has its trial', () => {
  const message = { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"handling":' }, { type: 'text', text: '"clarify"}' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } };
  assert.deepEqual(responseOf({ custom_id: 't1', result: { type: 'succeeded', message } }), { id: 't1', text: '{"handling":"clarify"}', result: 'succeeded', stop: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } });
  for (const type of ['errored', 'canceled', 'expired']) assert.deepEqual(responseOf({ custom_id: 't2', result: { type } }), { id: 't2', text: '', result: type, stop: null, usage: null });
  // An answer that was cut off or refused is not read, even if part of it came back.
  for (const stop of ['max_tokens', 'refusal', 'pause_turn']) assert.deepEqual(responseOf({ custom_id: 't4', result: { type: 'succeeded', message: { ...message, stop_reason: stop } } }), { id: 't4', text: '', result: 'succeeded', stop, usage: message.usage });
  assert.deepEqual(responseOf({ custom_id: 't3' }), { id: 't3', text: '', result: 'unknown', stop: null, usage: null });
  // How a batch ended is counted by stop reason, or by result type where no message came back.
  const ended = [{ result: { type: 'succeeded', message } }, { result: { type: 'succeeded', message: { ...message, stop_reason: 'max_tokens' } } }, { result: { type: 'expired' } }, { result: { type: 'succeeded', message } }].map((line, index) => responseOf({ custom_id: `e${index}`, ...line }));
  assert.deepEqual(endings(ended), { end_turn: 2, max_tokens: 1, expired: 1 });
});

test('what a batch used is read off its answers: the tokens, the cost at the design\'s prices, and the answers cut off at the limit', () => {
  const priced = { ...design, model: { id: 'claude-sonnet-5-5', effort: 'medium', maxTokens: 8000, expectedOutputTokens: 3000 }, price: { inputPerMTok: 2, outputPerMTok: 10, batchFactor: 0.5 } };
  const requests = requestsOf(priced);
  const answer = (request, output, stop = 'end_turn') => ({ id: request.id, text: stop === 'end_turn' ? '{}' : '', result: 'succeeded', stop, usage: { input_tokens: 1000, output_tokens: output } });
  // One request expired, one never came back, one was cut off; the rest answered in 2000 tokens, one in 500.
  const rows = [{ id: requests[0].id, text: '', result: 'expired', stop: null, usage: null }, answer(requests[2], 8000, 'max_tokens'), answer(requests[3], 500), ...requests.slice(4).map((request) => answer(request, 2000))];
  const used = usageOf(priced, rows);
  assert.deepEqual([used.trials, used.answers, used.missing, used.unknown], [360, 359, 1, 0]);
  assert.deepEqual(used.endings, { expired: 1, max_tokens: 1, end_turn: 357 });
  assert.equal(used.cutOffAtTheLimit, 1);
  assert.deepEqual([used.inputTokens, used.outputTokens, used.cachedInputTokens], [358 * 1000, 8000 + 500 + 356 * 2000, 0]);
  assert.deepEqual(used.outputTokensPerAnswer, { least: 500, median: 2000, most: 8000 });
  assert.equal(used.usd, Number((((358000 * 2 + 720500 * 10) / 1e6) * 0.5).toFixed(4)));
  // The report is read off the answers and the design alone, so it does not move when a prompt is reworded.
  assert.deepEqual(Object.keys(used), ['trials', 'answers', 'missing', 'unknown', 'endings', 'cutOffAtTheLimit', 'inputTokens', 'outputTokens', 'cachedInputTokens', 'outputTokensPerAnswer', 'usd']);
  // An answer for a trial the design does not have is reported, and cached input leaves the cost unknown.
  assert.equal(usageOf(priced, [...rows, { id: 'no-such-trial', text: '', result: 'succeeded', stop: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } }]).unknown, 1);
  assert.equal(usageOf(priced, [{ ...rows[2], usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 990 } }]).usd, null);
  // Nothing came back: nothing was used.
  const none = usageOf(priced, []);
  assert.deepEqual([none.answers, none.missing, none.inputTokens, none.outputTokens, none.usd, none.outputTokensPerAnswer], [0, 360, 0, 0, 0, null]);
});

test('what the two confirmatory tests can conclude is known before any answer exists', () => {
  const at = operating({ alpha: 0.05, margin: 0.1 }, 56);
  assert.deepEqual(at.holmThresholds, [0.025, 0.05]);
  // 2 / 2^n: 0.03125 at six tasks, 0.015625 at seven.
  assert.deepEqual(at.h1FewestTasksAllOneWay, { atTheStricterThreshold: 7, atTheLooserThreshold: 6 });
  assert.deepEqual(at.h2MostTasksLostToLiteral, { atTheStricterThreshold: 1, atTheLooserThreshold: 1 });
  assert.ok(at.h2WhenNoTaskDiffers.p < 0.01 && at.h2WhenNoTaskDiffers.lower > -0.1);

  // The chances are exact sums over every table. Certain outcomes have chance 1 and impossible ones 0.
  assert.ok(Math.abs(chance(56, 0.7, 0.4, () => true) - 1) < 1e-12);
  assert.equal(chance(56, 0.7, 0.4, () => false), 0);
  // Two arms that are always right never differ, and no task differing supports H2.
  assert.ok(Math.abs(chance(56, 1, 1, (b, c) => b === 0 && c === 0) - 1) < 1e-12);
  // The number of tasks only the first arm wins is binomial: its mean is tasks * first * (1 - second).
  let mean = 0;
  for (let k = 1; k <= 56; k++) mean += k * chance(56, 0.9, 0.4, (b) => b === k);
  assert.ok(Math.abs(mean - 56 * 0.9 * 0.6) < 1e-9);
  assert.deepEqual(at.h1ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.role]), SCENARIOS.h1);
  assert.deepEqual(at.h2ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.literal]), SCENARIOS.h2);
  // Where the hypothesis under test is true, support comes no more often than the threshold: equal arms for H1,
  // an arm worse by exactly the margin for H2.
  const equalArms = at.h1ChanceIfTasksSucceedIndependently.find((row) => row.service === row.role);
  assert.ok(equalArms.atTheStricterThreshold <= 0.025 / 2 && equalArms.atTheLooserThreshold <= 0.05 / 2);
  const atTheMargin = at.h2ChanceIfTasksSucceedIndependently.find((row) => Math.abs(row.literal - row.service - 0.1) < 1e-12);
  assert.ok(atTheMargin.atTheStricterThreshold <= 0.025 && atTheMargin.atTheLooserThreshold <= 0.05);
  // More tasks never make a true non-inferiority harder to show in these scenarios.
  const larger = operating({ alpha: 0.05, margin: 0.1 }, 70);
  assert.ok(larger.h2ChanceIfTasksSucceedIndependently[0].atTheLooserThreshold > at.h2ChanceIfTasksSucceedIndependently[0].atTheLooserThreshold);
});

test('a reviewer\'s sheet shows the case and the inventory and none of the answers', () => {
  const sheet = sheetOf(design, 3);
  assert.equal(sheet.items.length, 6);
  assert.deepEqual(sheetOf(design, 3), sheet);
  assert.equal(sheetOf(design).items.length, 72);
  // The tasks of a smaller sheet are drawn by the seed, and they are the first of any larger one.
  assert.deepEqual(sheetOf(design, 5).items.slice(0, 6), sheet.items);
  assert.notDeepEqual(sheetOf({ ...design, seed: `${design.seed}-other` }, 3).items.map((item) => item.id), sheet.items.map((item) => item.id));
  for (const item of sheet.items) {
    assert.deepEqual(Object.keys(item), ['id', 'case', 'positions', 'inventory', 'allowed', 'clarify']);
    assert.deepEqual([item.allowed, item.clarify], [null, null]);
    assert.ok(!JSON.stringify(item.inventory).includes('ordinal'));
  }
  assert.deepEqual(agreement(design, sheet), { items: 6, unfilled: 6, same: 0, different: [] });
  const labels = labelsOf(tasksOf(design));
  const filled = { items: sheet.items.map((item) => ({ ...item, allowed: [...labels[item.id].allowed].reverse(), clarify: labels[item.id].clarify })) };
  assert.deepEqual(agreement(design, filled), { items: 6, unfilled: 0, same: 6, different: [] });
  const item = filled.items.find((entry) => !entry.clarify);
  item.allowed = [{ ...item.allowed[0], u1: '192.0.2.99' }];
  const disagreed = agreement(design, filled);
  assert.deepEqual([disagreed.same, disagreed.different.length, disagreed.different[0].id], [5, 1, item.id]);
  assert.throws(() => agreement(design, { items: [{ id: 'payload-99__a', allowed: [], clarify: true }] }), DesignError);
});

const run = (script, ...args) => {
  const { [KEY_VARIABLE]: studyKey, ANTHROPIC_API_KEY, ...env } = process.env; // no test may reach a model, with or without a key in the environment
  return spawnSync(process.execPath, [join(root, 'compile', script), ...args], { cwd: root, encoding: 'utf8', env });
};

test('the command line: plan, requests, stand-in answers, score, usage, sheet and agreement, with nothing sent anywhere', () => {
  const work = mkdtempSync(join(tmpdir(), 'circle-doc-compile-'));
  const file = (name) => join(work, name);
  writeFileSync(file('design.json'), JSON.stringify({ ...design, tasksPerFamily: 1, model: { id: 'claude-opus-5-5', effort: 'medium', maxTokens: 8000, expectedOutputTokens: 3000 } }));
  const ok = (script, ...args) => {
    const result = run(script, ...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const refused = (script, ...args) => {
    const result = run(script, ...args);
    assert.equal(result.status, 2, result.stdout);
    return result.stderr;
  };
  assert.equal(ok('study.mjs', 'plan', file('design.json')).trials, 90);
  // The model request command now checks the current Hub; this pure test makes an in-memory
  // request fixture to exercise the dry-run request parser without a Hub checkout.
  refused('study.mjs', 'requests', file('design.json'), file('requests.jsonl'));
  const fixture = requestsOf(JSON.parse(readFileSync(file('design.json'), 'utf8')));
  writeFileSync(file('requests.jsonl'), fixture.map((row) => JSON.stringify(row)).join('\n') + '\n');
  assert.equal(readFileSync(file('requests.jsonl'), 'utf8').trim().split('\n').length, 90);
  assert.deepEqual(ok('study.mjs', 'fake', file('design.json'), 'oracle', file('responses.jsonl')), { written: file('responses.jsonl'), answers: 90, policy: 'oracle' });
  assert.match(refused('study.mjs', 'score', file('design.json'), file('responses.jsonl')), /circle-hub checkout/);
  // Stand-in answers carry no usage, so they used nothing.
  const used = ok('study.mjs', 'usage', file('design.json'), file('responses.jsonl'));
  assert.deepEqual([used.trials, used.answers, used.missing, used.inputTokens, used.cutOffAtTheLimit], [90, 90, 0, 0, 0]);
  assert.equal(ok('study.mjs', 'sheet', file('design.json'), file('sheet.json'), '2').items, 4);
  assert.deepEqual(ok('study.mjs', 'agree', file('design.json'), file('sheet.json')), { items: 4, unfilled: 4, same: 0, different: [] });
  // With no count the sheet holds every task, or as many as the design sets aside for the audit.
  assert.equal(ok('study.mjs', 'sheet', file('design.json'), file('sheet.json')).items, 18);
  writeFileSync(file('audited.json'), JSON.stringify({ ...design, tasksPerFamily: 1, labelAudit: { tasks: 3 } }));
  assert.equal(ok('study.mjs', 'sheet', file('audited.json'), file('sheet.json')).items, 6);
  assert.match(refused('study.mjs', 'record', file('design.json'), 'compile/pilot.json', file('plan.json')), /budget/);

  // Input the scripts refuse, each with exit status 2.
  const lines = readFileSync(file('responses.jsonl'), 'utf8').trim().split('\n');
  writeFileSync(file('twice.jsonl'), `${lines[0]}\n${lines[0]}\n`);
  assert.match(refused('study.mjs', 'score', file('design.json'), file('twice.jsonl')), /两次/);
  writeFileSync(file('broken.jsonl'), `${lines[0]}\nnot json\n`);
  assert.match(refused('study.mjs', 'score', file('design.json'), file('broken.jsonl')), /第 2 行/);
  writeFileSync(file('untexted.jsonl'), '{"id":"x"}\n');
  refused('study.mjs', 'score', file('design.json'), file('untexted.jsonl'));
  refused('study.mjs', 'score', file('design.json'), file('missing.jsonl'));
  refused('study.mjs', 'fake', file('design.json'), 'perfect', file('out.jsonl'));
  refused('study.mjs', 'sheet', file('design.json'), file('sheet.json'), 'two');
  refused('study.mjs', 'plan', file('missing.json'));
  refused('study.mjs', 'plan');
  refused('study.mjs', 'publish', file('design.json'));

  // The batch runner without --send says what it would send and needs no key.
  const dry = ok('anthropic.mjs', 'submit', file('design.json'), file('requests.jsonl'), file('batch.json'));
  assert.deepEqual([dry.sent, dry.wouldSend, dry.model.id], [false, 90, 'claude-opus-5-5']);
  assert.throws(() => readFileSync(file('batch.json')), { code: 'ENOENT' });
  writeFileSync(file('bad-id.jsonl'), '{"id":"a b","system":"s","user":"u"}\n');
  assert.match(refused('anthropic.mjs', 'submit', file('design.json'), file('bad-id.jsonl'), file('batch.json')), /custom_id/);
  assert.match(refused('anthropic.mjs', 'submit', file('design.json')), /用法/);
  assert.match(refused('anthropic.mjs'), /用法/);
});

test('the committed designs: the pilot can run, the confirmatory design has no seed yet or a commit hash', () => {
  const pilot = JSON.parse(readFileSync(join(root, 'compile/pilot.json'), 'utf8'));
  const confirmatory = JSON.parse(readFileSync(join(root, 'compile/confirmatory.json'), 'utf8'));
  assert.equal(validateDesign(pilot), pilot);
  // The two designs differ in the seed and the size and in nothing that touches a request.
  const { note: n1, seed: s1, tasksPerFamily: t1, ...sharedPilot } = pilot;
  const { note: n2, seed: s2, tasksPerFamily: t2, labelAudit, budget, ...sharedConfirmatory } = confirmatory;
  assert.deepEqual(sharedPilot, sharedConfirmatory);
  assert.deepEqual([t1, t2], [1, 10]);
  // The size is the largest of those laid side by side whose worst case, pilots included, the budget covers.
  const { sizes } = JSON.parse(readFileSync(join(root, 'compile/plan.json'), 'utf8'));
  assert.equal(Math.max(...sizes.filter((size) => size.withinBudget).map((size) => size.tasksPerFamily)), t2);
  for (const size of sizes) assert.equal(size.withinBudget, size.usdAtTheLimitWithPilots <= budget.usd);
  assert.ok(labelAudit.tasks <= t2 * 9);
  const sized = run('study.mjs', 'plan', 'compile/confirmatory.json', pilot.seed);
  assert.equal(sized.status, 0, sized.stderr);
  assert.deepEqual([JSON.parse(sized.stdout).standInSeed, JSON.parse(sized.stdout).trials], [true, 900]);
  // Before the seed exists the design cannot produce a single task. Afterwards the seed is a full commit hash.
  const planned = run('study.mjs', 'plan', 'compile/confirmatory.json');
  if (confirmatory.seed === null) {
    assert.throws(() => validateDesign(confirmatory), DesignError);
    assert.equal(planned.status, 2);
    assert.match(planned.stderr, /种子/);
  } else {
    assert.match(confirmatory.seed, /^[0-9a-f]{40}$/);
    assert.equal(planned.status, 0, planned.stderr);
    assert.equal(JSON.parse(planned.stdout).trials, 900);
  }
});

test('compile/plan.json is what study.mjs record writes today', () => {
  const work = mkdtempSync(join(tmpdir(), 'circle-doc-compile-'));
  const result = run('study.mjs', 'record', 'compile/confirmatory.json', 'compile/pilot.json', join(work, 'plan.json'));
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    JSON.parse(readFileSync(join(work, 'plan.json'), 'utf8')),
    JSON.parse(readFileSync(join(root, 'compile/plan.json'), 'utf8')),
    'A prompt, the skill text, the generator or a design changed. Run: node compile/study.mjs record compile/confirmatory.json compile/pilot.json compile/plan.json',
  );
});
