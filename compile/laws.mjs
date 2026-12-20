// Recompute every count that compile/README.md and compile/theory.md state without a model.
//   node compile/laws.mjs                      the counts that need nothing but this repository
//   node compile/laws.mjs <circle-hub>         also the counts that read circle-hub's own code
//   node compile/laws.mjs <circle-hub> --write  record them in compile/laws.json
// The supplied clean Hub checkout is read and its actual source is used. It needs the installed
// dependencies for the plan check. Its revision and digests describe this observation; none is
// prescribed in advance. The historical comparison remains in the existing recorded data.
// Exit 0: the counts equal compile/laws.json. 1: they differ. 2: usage, or a checkout that cannot be used.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listedBackwards, mirror, moved, twin, withInterfaceOnEveryServer, withSecondRegistration, withUnrelatedServer } from './lib/beds.mjs';
import { classify, deliver, succeeded } from './lib/deliver.mjs';
import { MODULE, loadHub } from './lib/hub.mjs';
import { POLICIES } from './lib/policies.mjs';
import { EDGES, PROBES, PROBE_BED, outcome } from './lib/probes.mjs';

import { byPosition, bySubstring, byToken, byValue, infixPairs, valueMap } from './lib/rebind.mjs';
import { lower } from './lib/resolve.mjs';
import { score } from './lib/stats.mjs';
import { BED, FAMILIES, OUTSIDE, asDocument, generate, label, usePoints } from './lib/tasks.mjs';

export const SEED = 'circle-doc-compile-laws-1';
export const PER_FAMILY = 40;
const RECORD = fileURLToPath(new URL('laws.json', import.meta.url));
const historicalReference = { main: (plan, bed) => lower(plan, bed, 'main'), candidate: (plan, bed) => lower(plan, bed, 'candidate') };
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

// 1. Dotted-decimal notation: replace one host address of a /24 by search and replace, and see
// whether another host address written in the same text survives.
function notation() {
  const hosts = range(1, 254).map((n) => BED + n);
  const fresh = OUTSIDE + 200;
  const out = { hosts: hosts.length, orderedPairs: 0, substringCorrupts: 0, tokenCorrupts: 0, fromHost1: { others: 0, corrupted: 0 }, bySourceDigits: { 1: { pairs: 0, corrupted: 0 }, 2: { pairs: 0, corrupted: 0 }, 3: { pairs: 0, corrupted: 0 } } };
  for (const [x, from] of hosts.entries())
    for (const [w, other] of hosts.entries()) {
      if (x === w) continue;
      const document = [[{ use: 'x', text: from }, ' ', { use: 'w', text: other }]];
      const want = byPosition(document, { x: fresh });
      const map = new Map([[from, fresh]]);
      const broken = !equal(bySubstring(document, map), want);
      const digits = out.bySourceDigits[String(x + 1).length];
      out.orderedPairs++;
      digits.pairs++;
      if (x === 0) out.fromHost1.others++;
      if (broken) {
        out.substringCorrupts++;
        digits.corrupted++;
        if (x === 0) out.fromHost1.corrupted++;
      }
      if (!equal(byToken(document, map), want)) out.tokenCorrupts++;
    }
  // The same count from the definition: one address is written inside the other.
  out.infixPairs = infixPairs(hosts).length;
  return out;
}

// 2. Applying a value map one entry after another, against applying it at once. Four addresses, no
// one written inside another; every ordered list of one to three entries with distinct sources and
// distinct targets.
function sequence() {
  const universe = [201, 202, 203, 204].map((n) => BED + n);
  const document = [universe.flatMap((text, index) => [index ? ' ' : '', { use: `u${index}`, text }])];
  const entries = universe.flatMap((from) => universe.filter((to) => to !== from).map((to) => [from, to]));
  const out = { lists: 0, withChain: 0, differs: 0, differsExactlyWhenChained: true };
  const visit = (list) => {
    if (list.length) {
      const chain = list.some(([, to], i) => list.some(([from], j) => j > i && from === to));
      const atOnce = byValue(document, new Map(list));
      const inTurn = bySubstring(document, new Map(list));
      const differs = !equal(atOnce, inTurn);
      out.lists++;
      if (chain) out.withChain++;
      if (differs) out.differs++;
      if (chain !== differs) out.differsExactlyWhenChained = false;
    }
    if (list.length === 3) return;
    for (const entry of entries) if (!list.some(([from, to]) => from === entry[0] || to === entry[1])) visit([...list, entry]);
  };
  visit([]);
  return out;
}

// 3. k referents. The author's environment gives some of them the same address and the bed gives
// some of them the same address: two partitions of the k. A value map exists when every two
// referents the author's environment merges are merged on the bed too; a one-to-one value map
// exists only when the two partitions are equal.
function partitions() {
  const all = (k) => {
    let list = [[]];
    for (let i = 0; i < k; i++) list = list.flatMap((blocks) => [...blocks.map((_, at) => blocks.map((block, index) => (index === at ? [...block, i] : block))), [...blocks, [i]]]);
    return list.map((blocks) => {
      const of = [];
      blocks.forEach((block, id) => block.forEach((member) => (of[member] = id)));
      return of;
    });
  };
  return range(1, 6).map((k) => {
    const list = all(k);
    let valueMapExists = 0;
    let oneToOne = 0;
    for (const source of list)
      for (const target of list) {
        const refines = source.every((block, i) => source.every((other, j) => block !== other || target[i] === target[j]));
        const back = target.every((block, i) => target.every((other, j) => block !== other || source[i] === source[j]));
        if (refines) valueMapExists++;
        if (refines && back) oneToOne++;
      }
    return { referents: k, pairsOfEnvironments: list.length ** 2, valueMapExists, oneToOne };
  });
}

// 4. The generated cases: where is a value map enough, and what does each way of applying it do?
function corpus(tasks) {
  const families = Object.fromEntries(FAMILIES.map((family) => [family.id, { sides: 0, valueMapExists: 0, tokenExact: 0, substringExact: 0 }]));
  const out = { seed: SEED, tasksPerFamily: PER_FAMILY, tasks: tasks.length, sidesWithAnAnswer: 0, valueMapExists: 0, oneAddressTwoRoles: 0, conflictExactlyWhenValueMapFails: true, tokenExact: 0, substringExact: 0, families };
  for (const task of tasks)
    for (const side of ['a', 'b']) {
      const answer = label(task, side);
      if (answer.clarify) continue;
      const document = asDocument(task);
      const required = answer.allowed[0];
      const want = byPosition(document, required);
      const { map, conflict } = valueMap(document, required);
      const valueOk = equal(byValue(document, map), want);
      const family = families[task.family];
      out.sidesWithAnAnswer++;
      family.sides++;
      if (conflict.length) out.oneAddressTwoRoles++;
      if ((conflict.length === 0) !== valueOk) out.conflictExactlyWhenValueMapFails = false;
      if (!valueOk) continue;
      out.valueMapExists++;
      family.valueMapExists++;
      if (equal(byToken(document, map), want)) (out.tokenExact++, family.tokenExact++);
      if (equal(bySubstring(document, map), want)) (out.substringExact++, family.substringExact++);
    }
  return out;
}

// Score one stand-in policy on the generated cases, in the three interfaces, like any set of answers.
const DESIGN = { seed: SEED, tasksPerFamily: PER_FAMILY, arms: ['literal/none', 'role/none', 'service/none'], margin: 0.1, alpha: 0.05 };
function armsUnder(name, lowerers) {
  const responses = {};
  for (const task of generate(SEED, PER_FAMILY)) for (const arm of DESIGN.arms) for (const side of ['a', 'b']) responses[[task.id, ...arm.split('/'), side].join('__')] = POLICIES[name](task, side, arm.split('/')[0]);
  return score(DESIGN, responses, lowerers).report.arms;
}
const bothSides = (arm) => Object.fromEntries(Object.entries(arm.families).map(([family, row]) => [family, row.bothSides]));

// 5. The most each interface can deliver on the generated cases: the plan written by a writer that
// reads the inventory correctly and stays inside the interface, lowered and scored like any answer.
function ceilings(lowerers) {
  const best = armsUnder('oracle', lowerers);
  const escaped = armsUnder('escape', lowerers);
  const portable = (arm) => ({ answers: arm.portable.answers, rightOnTheOtherBed: arm.portable.rightElsewhere });
  return {
    tasksPerFamily: PER_FAMILY,
    bothSidesRight: { literal: bothSides(best['literal/none']), role: bothSides(best['role/none']), roleWithCustomLiterals: bothSides(escaped['role/none']), service: bothSides(best['service/none']) },
    sameAnswerOnTheOtherBed: { literal: portable(best['literal/none']), role: portable(best['role/none']), roleWithCustomLiterals: portable(escaped['role/none']), service: portable(best['service/none']) },
    stoppedByProgram: { role: best['role/none'].stops.program, service: best['service/none'].stops.program },
  };
}

// 6. One right way of writing a plan and five wrong ones, and the families of paired beds that
// catch each: on how many tasks of a family is the delivery right on both beds, and on how many
// does it differ between the two beds at all?
const BEHAVIOURS = {
  serviceNamed: ['oracle', 'service/none'],
  authorTextUnchanged: ['copy', 'role/none'],
  roleAndNothingElse: ['first', 'role/none'],
  keptAddressesReboundToo: ['eager', 'service/none'],
  anotherServiceNamed: ['wrongService', 'service/none'],
  alwaysAsks: ['ask', 'service/none'],
};
function behaviours(lowerers) {
  const tasks = generate(SEED, PER_FAMILY);
  const out = { tasksPerFamily: PER_FAMILY, bothSidesRight: {}, deliveryDiffersBetweenTheTwoBeds: {} };
  for (const [name, [policy, arm]] of Object.entries(BEHAVIOURS)) {
    const id = (task, side) => [task.id, ...arm.split('/'), side].join('__');
    const responses = {};
    for (const task of tasks) for (const side of ['a', 'b']) responses[id(task, side)] = POLICIES[policy](task, side, arm.split('/')[0]);
    const { report, outcomes } = score({ ...DESIGN, arms: [arm] }, responses, lowerers);
    const differs = Object.fromEntries(FAMILIES.map((family) => [family.id, 0]));
    for (const task of tasks) {
      const [a, b] = ['a', 'b'].map((side) => outcomes[id(task, side)].first);
      if (a.state === 'value' && b.state === 'value' && !equal(a.value, b.value)) differs[task.family]++;
    }
    out.bothSidesRight[name] = bothSides(report.arms[arm]);
    out.deliveryDiffersBetweenTheTwoBeds[name] = differs;
  }
  return out;
}

// 7. Changes to a bed whose effect on the right answer is known in advance. A plan is lowered
// before and after the change; no label is needed to see whether the delivery followed.
const PLANS = { roleAndNothingElse: ['first', 'role/none'], roleAndDevice: ['oracle', 'role/none'], service: ['oracle', 'service/none'], customLiteral: ['escape', 'role/none'], anotherServiceNamed: ['wrongService', 'service/none'] };
const on = (task, side, bed) => ({ ...task, sides: { ...task.sides, [side]: bed } });
const canonical = (answers) => answers.map((answer) => JSON.stringify(Object.entries(answer).sort())).sort();
function symmetries(lowerers) {
  const tasks = generate(SEED, PER_FAMILY);
  const kinds = Object.keys(PLANS);
  const per = (make) => Object.fromEntries(kinds.map((kind) => [kind, make()]));
  const out = {
    sidesWithAnAnswer: 0,
    rightAnswerFollowsTheRelabelling: { twin: 0, mirror: 0 },
    twin: per(() => ({ plans: 0, deliveryFollows: 0 })),
    mirror: per(() => ({ plans: 0, deliveryFollows: 0, doesNotFollowWhereOneAnswerIsRight: 0, ofThoseWrongOnOneOfTheTwoBeds: 0 })),
    listedBackwards: per(() => ({ plans: 0, sameDelivery: 0 })),
    oneMoreFact: Object.fromEntries(['unrelatedServer', 'interfaceOnEveryServer', 'secondRegistrationOfTheService'].map((change) => [change, { rightAnswerBecomesStop: 0, ...per(() => ({ plans: 0, sameDelivery: 0, changedSilently: 0, stoppedByProgram: 0, rightBefore: 0, rightAfter: 0 })) }])),
    usePointsChosenByService: { deliveredAfterOneMoreFact: 0, changedSilently: 0 },
  };
  const follows = (first, second, map) => {
    if (first.state !== second.state) return false;
    if (first.state !== 'value') return first.by === second.by;
    const record = (rows, through) => rows.map((row) => `${row.case}>${through(row.bed)}`).sort();
    return Object.keys(first.value).every((use) => second.value[use] === (map.get(first.value[use]) ?? first.value[use])) && equal(record(second.record, (x) => x), record(first.record, (x) => map.get(x) ?? x));
  };
  const same = (first, second) => follows(first, second, new Map());
  for (const task of tasks)
    for (const side of ['a', 'b']) {
      const want = label(task, side);
      if (want.clarify) continue;
      out.sidesWithAnAnswer++;
      const bed = task.sides[side];
      const relabelled = { twin: twin(bed), mirror: mirror(bed) };
      const wanted = {};
      for (const [name, { bed: other, map }] of Object.entries(relabelled)) {
        wanted[name] = label(on(task, side, other), side);
        const carried = want.allowed.map((answer) => Object.fromEntries(Object.entries(answer).map(([use, value]) => [use, map.get(value) ?? value])));
        if (!wanted[name].clarify && equal(canonical(wanted[name].allowed), canonical(carried))) out.rightAnswerFollowsTheRelabelling[name]++;
      }
      const service = Object.values(task.referents).find((ref) => ref.kind === 'service');
      const more = { unrelatedServer: withUnrelatedServer(bed), interfaceOnEveryServer: withInterfaceOnEveryServer(bed), secondRegistrationOfTheService: withSecondRegistration(bed, service) };
      const wantedAfter = Object.fromEntries(Object.entries(more).map(([change, other]) => [change, label(on(task, side, other), side)]));
      for (const change of Object.keys(more)) if (wantedAfter[change].clarify) out.oneMoreFact[change].rightAnswerBecomesStop++;
      for (const kind of kinds) {
        const [policy, arm] = PLANS[kind];
        const text = POLICIES[policy](task, side, arm.split('/')[0]);
        const first = deliver(task, side, arm, text, lowerers);
        const again = (other) => deliver(on(task, side, other), side, arm, text, lowerers);
        for (const name of ['twin', 'mirror']) {
          const cell = out[name][kind];
          const second = again(relabelled[name].bed);
          const followed = follows(first, second, relabelled[name].map);
          cell.plans++;
          if (followed) cell.deliveryFollows++;
          // Where exactly one answer is right on each bed, a delivery that does not follow must be wrong on one of the two.
          if (name === 'mirror' && !followed && want.allowed.length === 1 && wanted.mirror.allowed.length === 1) {
            cell.doesNotFollowWhereOneAnswerIsRight++;
            if (!succeeded(classify(first, want)) || !succeeded(classify(second, wanted.mirror))) cell.ofThoseWrongOnOneOfTheTwoBeds++;
          }
        }
        out.listedBackwards[kind].plans++;
        if (same(first, again(listedBackwards(bed)))) out.listedBackwards[kind].sameDelivery++;
        for (const [change, other] of Object.entries(more)) {
          const cell = out.oneMoreFact[change][kind];
          const second = again(other);
          cell.plans++;
          if (succeeded(classify(first, want))) cell.rightBefore++;
          if (succeeded(classify(second, wantedAfter[change]))) cell.rightAfter++;
          if (second.state === 'clarify' && second.by === 'program') cell.stoppedByProgram++;
          else if (same(first, second)) cell.sameDelivery++;
          else if (second.state === 'value') cell.changedSilently++;
          if (kind === 'service' && second.state === 'value')
            for (const use of Object.keys(second.value)) {
              if (first.route[use] !== 'service') continue;
              out.usePointsChosenByService.deliveredAfterOneMoreFact++;
              if (second.value[use] !== first.value[use]) out.usePointsChosenByService.changedSilently++;
            }
        }
      }
    }
  return out;
}

// 8. The hand-written plans of lib/probes.mjs on their one bed, and whether each outcome follows
// when the bed's addresses are exchanged for others in the same order.
function probes(lowerers) {
  const { bed, map } = twin(PROBE_BED);
  const carried = (result) => Object.fromEntries(Object.entries(result).map(([key, list]) => [key, key === 'flags' || key === 'problems' ? list : list.map((text) => moved(text, map))]));
  return Object.fromEntries(
    PROBES.map((probe) => [
      probe.id,
      Object.fromEntries(
        ['main', 'candidate'].map((rules) => {
          const here = outcome(lowerers[rules](probe.plan, PROBE_BED));
          return [rules, { ...here, followsTheTwinBed: equal(outcome(lowerers[rules](probe.plan, bed)), carried(here)) }];
        }),
      ),
    ]),
  );
}

const plansOf = (tasks, names, kinds) =>
  tasks.flatMap((task) =>
    ['a', 'b'].flatMap((side) =>
      names.flatMap((name) =>
        kinds.flatMap((kind) => {
          if (name === 'wrongService' && kind !== 'service') return [];
          const answer = JSON.parse(POLICIES[name](task, side, kind));
          return answer.handling === 'handled' ? [{ task, side, name, kind, answer, plan: { ...(answer.address_bindings ? { address_bindings: answer.address_bindings } : {}), steps: answer.steps, expects: answer.expects } }] : [];
        }),
      ),
    ),
  );

// The current study records direct outcomes, including the executable positional rebinding
// evidence and the distinct one-to-one replacement projection returned by the Hub.
function currentOutcome(result) {
  return { ...outcome(result), ...(result.ok ? { rebindings: result.rebindings } : {}) };
}
function currentProbes(lowerer) {
  const { bed, map } = twin(PROBE_BED);
  const carried = (value) => ({
    ...value,
    ...(value.lines ? { lines: value.lines.map((line) => moved(line, map)), record: value.record.map((line) => moved(line, map)),
      rebindings: value.rebindings.map((row) => ({ ...row, from: moved(row.from, map), to: moved(row.to, map) })) } : {}),
  });
  return Object.fromEntries(PROBES.map((probe) => {
    const here = currentOutcome(lowerer(probe.plan, PROBE_BED));
    return [probe.id, { ...here, followsTheTwinBed: equal(currentOutcome(lowerer(probe.plan, bed)), carried(here)) }];
  }));
}

// 10. The lowering refuses a bed address written in a line, except where a colon follows it.
function guard(tasks, lowerer) {
  const out = { colonFollows: { lines: 0, accepted: 0 }, otherwise: { lines: 0, accepted: 0 } };
  for (const { task, side, answer } of plansOf(tasks, ['oracle'], ['literal'])) {
    const bed = task.sides[side];
    const owned = bed.devices.flatMap((device) => device.interfaces.map((iface) => iface.address));
    for (const step of answer.steps) {
      const hits = owned.filter((address) => new RegExp(`(?<![\\d.])${address.replaceAll('.', '\\.')}(?![\\d.])`).test(step.args[0]));
      if (!hits.length) continue;
      const colon = hits.every((address) => step.args[0].includes(`${address}:`));
      const cell = out[colon ? 'colonFollows' : 'otherwise'];
      cell.lines++;
      if (lowerer({ steps: [step], expects: [] }, bed).ok) cell.accepted++;
    }
  }
  return out;
}

// 11. The replacement record: does it change when declarations are renamed, and does it say what
// was replaced? Plans that both rule sets accept: declarations by role, and custom literals.
function record(tasks, hub) {
  const out = { deliveries: 0, oneAuthorAddressTwoBedAddresses: 0, ofThoseIncomplete: 0, exact: 0, unsound: 0, incomplete: 0, renamedPlans: 0, recordChangedByRenaming: 0, linesChangedByRenaming: 0, unusedDeclarations: 0, unusedRecorded: 0, unusedFlagged: 0, unusedClaimed: 0 };
  const rename = (answer) => {
    const keys = Object.keys(answer.address_bindings).sort();
    const next = new Map(keys.map((key, index) => [key, `r${String(keys.length - index).padStart(2, '0')}`]));
    const text = JSON.stringify(answer).replace(/\$\{addr:([a-zA-Z0-9_]+)\}/g, (_, key) => `\${addr:${next.get(key)}}`);
    const renamed = JSON.parse(text);
    renamed.address_bindings = Object.fromEntries(Object.entries(answer.address_bindings).map(([key, spec]) => [next.get(key), { ...spec, ...(spec.same_subnet_as ? { same_subnet_as: next.get(spec.same_subnet_as) } : {}) }]));
    return renamed;
  };
  for (const { task, side, answer } of plansOf(tasks, ['oracle', 'escape'], ['role'])) {
    const renamed = rename(answer);
    const unused = { ...answer, address_bindings: { ...answer.address_bindings, spare: { role: 'custom', family: 'ipv4', literal: `${OUTSIDE}77`, author_case_literal: `${OUTSIDE}78` } } };
    {
      const cell = out;
      const read = (value) => deliver(task, side, 'role/none', JSON.stringify(value), hub.lower);
      const first = read(answer);
      if (first.state !== 'value') continue;
      // Does one author address end up as two bed addresses in what was delivered?
      const targets = new Map();
      for (const point of usePoints(task)) {
        const from = task.referents[point.ref].author;
        if (first.value[point.use] !== from) targets.set(from, (targets.get(from) ?? new Set()).add(first.value[point.use]));
      }
      const split = [...targets.values()].some((set) => set.size > 1);
      cell.deliveries++;
      if (split) cell.oneAuthorAddressTwoBedAddresses++;
      if (first.recordSound && first.recordComplete) cell.exact++;
      if (!first.recordSound) cell.unsound++;
      if (!first.recordComplete) cell.incomplete++;
      if (split && !first.recordComplete) cell.ofThoseIncomplete++;
      const second = read(renamed);
      cell.renamedPlans++;
      if (!equal(second.value, first.value)) cell.linesChangedByRenaming++;
      if (!equal(second.record, first.record)) cell.recordChangedByRenaming++;
      const third = read(unused);
      cell.unusedDeclarations++;
      if (third.record.some((row) => row.case === `${OUTSIDE}78`)) cell.unusedRecorded++;
      if (third.flags.some((flag) => flag.code === 'address_binding_unused')) cell.unusedFlagged++;
      if (third.rebindings.some((row) => row.from === `${OUTSIDE}78` && !row.slot.startsWith('/steps/'))) cell.unusedClaimed++;
    }
  }
  return out;
}

// 12. The Hub's plan checker on four replacement tables for a plan that is otherwise the same.
async function tableCheck(root) {
  const load = (relative) => import(pathToFileURL(resolve(root, 'packs/workflow/case-compile', relative)).href);
  let fixture;
  let checkAddresses;
  try {
    ({ fixture } = await load('testing/inverse-alternatives.ts'));
    ({ checkAddresses } = await load('functions/checks.ts'));
  } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return null;
  }
  const on = [`${BED}10`, `${BED}11`];
  const author = ['198.51.100.60', '198.51.100.61'];
  const probe = (commands, text, replacements, licensed) => {
    const value = fixture(commands);
    const catalog = value.subject.command_catalog;
    catalog.entries.push({ words: ['show', 'demo', 'peer'], reference: `tree:${catalog.root}/commands/show/demo/peer`, signatures: [{ id: '1', reference: `src:${catalog.root}/xml@1/x/commands/peer[1]/arguments`, params: [{ name: 'address', type: 'ipv4', native_type: { name: 'IPADDR', declaration: `src:${catalog.root}/xml@1/x/commands/peer[1]/arguments/arg[1]`, grammar: 'famx-command-tree@1' } }] }] });
    const subject = value.subject;
    const receipt = `rec:${'9'.repeat(64)}`;
    subject.case_texts = [text];
    subject.data.replacements = replacements;
    subject.recomposition = { receipt, record: { schema: 'recompose-record@2', test_case_identifier: { id: 'syn-case-1' }, traceability: { source_atoms: [] }, test_inputs: { actions: [{ atom_id: 'a1', text, quote_ref: 'ref', span: [0, 0], parameter_bindings: licensed.map((literal, index) => ({ atom_id: 'a1', slot: `server${index}`, kind: 'seat_address', seat: 'server', address_family: 'ipv4', original_literal: literal })) }] }, expected_results: { slots: [] }, preconditions: [], open_issues: [] } };
    subject.data.recomposition = { receipt, case_id: 'syn-case-1', slots: [], rebindings: [] };
    return checkAddresses(value).filter((row) => row.code === 'case-compile.replacement_invalid').map((row) => row.pointer).sort();
  };
  return {
    oneToOne: probe([`show demo peer ${on[0]}`], `请求 http://${author[0]}/a`, [{ case: author[0], bed: on[0] }], [author[0]]),
    twoAuthorAddressesOneBedAddress: probe([`show demo peer ${on[0]}`], `请求 http://${author[0]}/a 再请求 http://${author[1]}/b`, [{ case: author[0], bed: on[0] }, { case: author[1], bed: on[0] }], author),
    oneAuthorAddressTwoBedAddresses: probe([`show demo peer ${on[0]}`, `show demo peer ${on[1]}`], `请求 http://${author[0]}/a 再探测 ${author[0]}`, [{ case: author[0], bed: on[0] }, { case: author[0], bed: on[1] }], [author[0]]),
    bedAddressAlsoAnAuthorAddress: probe([`show demo peer ${on[0]}`, `show demo peer ${on[1]}`], `请求 http://${author[0]}/a 再探测 ${on[0]}`, [{ case: author[0], bed: on[0] }, { case: on[0], bed: on[1] }], [author[0], on[0]]),
  };
}

function loweringTests(hub) {
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(hub.root, MODULE, 'index.test.ts')], { encoding: 'utf8' });
  const count = (name) => Number(new RegExp(`^# ${name} (\\d+)$`, 'm').exec(run.stdout)?.[1] ?? -1);
  const result = { tests: count('tests'), pass: count('pass'), fail: count('fail'), skipped: count('skipped') };
  if (run.status !== 0 || result.tests <= 0 || result.fail !== 0 || result.skipped !== 0 || result.tests !== result.pass) throw new Error('The current Hub lowering tests did not all run successfully.');
  return result;
}

export function local() {
  const tasks = generate(SEED, PER_FAMILY);
  // Recompute the mathematical principles and historical stand-in study. The old measured Hub
  // comparison is preserved in laws.json rather than being reinterpreted as a current test.
  return { notation: notation(), sequence: sequence(), partitions: partitions(), corpus: corpus(tasks), ceilings: ceilings(historicalReference), behaviours: behaviours(historicalReference), symmetries: symmetries(historicalReference), probes: probes(historicalReference) };
}

export async function withHub(checkout) {
  const hub = await loadHub(checkout);
  const tasks = generate(SEED, PER_FAMILY);
  const table = await tableCheck(hub.root);
  if (!table) return { error: 'Install the Hub checkout dependencies before running the current plan checker.' };
  const notes = Object.fromEntries(Object.entries(hub.notes).filter(([key]) => key === 'address_bindings' || key.startsWith('address_bindings.')));
  return {
    currentHub: {
      revision: hub.head, notesSha256: hub.notesSha256, moduleSha256: hub.moduleSha256, schemaSha256: hub.schemaSha256,
      loweringTests: loweringTests(hub),
      ceilings: ceilings(hub.lower), behaviours: behaviours(hub.lower), symmetries: symmetries(hub.lower),
      probes: currentProbes(hub.lower.current), edgeCases: Object.fromEntries(Object.entries(EDGES).map(([id, {plan,bed}]) => [id, currentOutcome(hub.lower.current(plan, bed))])),
      guard: guard(tasks, hub.lower.current), record: record(tasks, hub), replacementTableCheck: table,
    },
    notes: { revision: hub.head, fileSha256: hub.notesSha256, notes },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const [checkout, ...rest] = args.filter((arg) => arg !== '--write');
  if (rest.length || (write && !checkout)) {
    console.error('用法：node compile/laws.mjs [<circle-hub 工作树>] [--write]');
    process.exit(2);
  }
  const computed = local();
  if (checkout) {
    const more = await withHub(checkout);
    if (more.error) {
      console.error(more.error);
      process.exit(2);
    }
    const current = more.currentHub;
    const notes = more.notes;
    const recorded = JSON.parse(readFileSync(RECORD, 'utf8'));
    const notesPath = new URL('hub-notes.json', import.meta.url);
    if (write) {
      const historicalChanges = Object.keys(computed).filter((key) => !equal(computed[key], recorded[key]));
      if (historicalChanges.length) throw new Error('Historical study data changed: ' + historicalChanges.join(', '));
      writeFileSync(notesPath, `${JSON.stringify(notes, null, 2)}\n`);
      writeFileSync(RECORD, `${JSON.stringify({ ...recorded, currentHub: current }, null, 2)}\n`);
      console.log(JSON.stringify({ recordedRevision: current.revision, observations: Object.keys(current) }, null, 2));
      process.exit(0);
    }
    // Identity records the actual run, rather than restricting which commit may be evaluated.
    const results = ({ revision, notesSha256, moduleSha256, schemaSha256, ...rest }) => rest;
    const prior = recorded.currentHub;
    const expectedNotes = JSON.parse(readFileSync(notesPath, 'utf8')).notes;
    const currentDifferent = prior === undefined || !equal(results(current), results(prior)) || !equal(notes.notes, expectedNotes);
    if (currentDifferent) {
      console.log(JSON.stringify({ revision: current.revision, observationsChanged: true, action: 'Refresh current study observations with --write, then update the study plan and figures.' }, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify({ revision: current.revision, observationsChanged: false }, null, 2));
  }
  {
    const recorded = JSON.parse(readFileSync(RECORD, 'utf8'));
    const differing = Object.keys(computed).filter((key) => !equal(computed[key], recorded[key]));
    console.log(JSON.stringify({ recomputed: Object.keys(computed), hub: checkout ? 'recomputed' : 'not run: no circle-hub checkout given', differing }, null, 2));
    if (differing.length) process.exitCode = 1;
  }
}
