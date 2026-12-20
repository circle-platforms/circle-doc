// compile/README.md, compile/theory.md and compile/prereg.md quote counts, and each is written twice: English at the usual
// path and Chinese as a .zh.md sibling. A figure a page states is marked where it stands, and a table of figures by its first
// line (<!--n:topic.name--> and <!--table:topic.name-->, read by tests/figures.mjs). Each test below recomputes the figures
// of one topic from the file that records them (laws.json, plan.json, the two designs) or from the code that defines them
// and holds both editions to it: a number that moves in the data fails here until the pages of both languages follow. The
// words around a figure are free and no sentence is matched. Closed forms and small recounts guard the data too.
// compile/laws.mjs holds laws.json to the code, and compile-study.test.mjs does the same for plan.json.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { KEY_VARIABLE } from '../compile/anthropic.mjs';
import { EDGES, PROBES, PROBE_BED } from '../compile/lib/probes.mjs';
import { ARMS, skill } from '../compile/lib/prompt.mjs';
import { GAMMA, tasksOf } from '../compile/lib/stats.mjs';
import { AUTHOR, BED, FAMILIES, OUTSIDE, caseText, generate, label, usePoints } from '../compile/lib/tasks.mjs';
import { SCENARIOS, SIZES } from '../compile/study.mjs';
import { codeSpans, itemsIn, pagesChecker } from './figures.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(read(path));
const laws = json('compile/laws.json');
const plan = json('compile/plan.json');
const pilot = json('compile/pilot.json');
const confirmatory = json('compile/confirmatory.json');
const zh = (path) => path.replace(/\.md$/, '.zh.md');

const THEORY = 'compile/theory.md';
const PRACTICE = 'compile/README.md';
const PREREG = 'compile/prereg.md';
// The pages that can carry the markers of a topic; each is read in English and in Chinese.
const check = pagesChecker({ read, pages: [THEORY, PRACTICE, PREREG, 'practice/README.md', 'paper/README.md'] });

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const sum = (values) => values.reduce((total, value) => total + value, 0);
const ids = FAMILIES.map((family) => family.id);
const cells = (counts) => ids.map((id) => counts[id]);
// A table whose cells are not read but whose rows are counted.
const rowsOnly = (count) => Array(count).fill(null);

test('groupings: the three columns are the closed forms the page names', () => {
  const stirling = (k, j) => (k === j ? 1 : j === 0 || j > k ? 0 : j * stirling(k - 1, j) + stirling(k - 1, j - 1));
  const bell = (k) => sum(range(0, k).map((j) => stirling(k, j)));
  assert.deepEqual(range(1, 6).map(bell), [1, 2, 5, 15, 52, 203]);
  assert.deepEqual(laws.partitions.map((row) => row.referents), range(1, 6));
  for (const { referents: k, pairsOfEnvironments, valueMapExists, oneToOne } of laws.partitions) {
    assert.equal(pairsOfEnvironments, bell(k) ** 2);
    // The author's grouping must sit inside the bed's: a grouping into j blocks has B_j coarsenings.
    assert.equal(valueMapExists, sum(range(1, k).map((j) => stirling(k, j) * bell(j))));
    assert.equal(oneToOne, bell(k));
  }
  const six = laws.partitions.at(-1);
  check('groupings', {
    [THEORY]: { tables: { table: laws.partitions.map((row) => [row.referents, row.pairsOfEnvironments, row.valueMapExists, row.oneToOne]) } },
    [PRACTICE]: { figures: { identities: six.referents, pairs: six.pairsOfEnvironments, valueTable: six.valueMapExists, oneToOne: six.oneToOne } },
  });
});

test('notation: which addresses of a /24 are written inside which', () => {
  const { hosts, orderedPairs, substringCorrupts, tokenCorrupts, fromHost1, bySourceDigits, infixPairs } = laws.notation;
  const address = (host) => `192.0.2.${host}`;
  const inside = (host) => range(1, hosts).filter((other) => other !== host && address(other).includes(address(host)));
  const digits = (count) => range(1, hosts).filter((host) => String(host).length === count);
  assert.equal(hosts, 254);
  assert.equal(orderedPairs, hosts * (hosts - 1));
  for (const count of [1, 2, 3]) assert.deepEqual(bySourceDigits[count], { pairs: digits(count).length * (hosts - 1), corrupted: sum(digits(count).map((host) => inside(host).length)) });
  assert.equal(substringCorrupts, sum(range(1, hosts).map((host) => inside(host).length)));
  assert.equal(infixPairs, substringCorrupts);
  assert.deepEqual(fromHost1, { others: hosts - 1, corrupted: inside(1).length });
  assert.deepEqual(inside(1), [...range(10, 19), ...range(100, 199)]);
  // The direct count the page gives: one host number after another.
  const [hostOne, hostTwo, shortFrom, shortTo, longFrom, longTo, last] = [1, 2, 3, 9, 10, 24, 25];
  assert.deepEqual(range(shortFrom, shortTo).map((host) => inside(host).length), Array(7).fill(10));
  assert.deepEqual(range(longFrom, longTo).map((host) => inside(host).length), Array(15).fill(10));
  assert.deepEqual(range(last + 1, hosts).map((host) => inside(host).length), Array(hosts - last).fill(0));
  assert.equal('192.0.2.100'.replaceAll('192.0.2.10', '192.0.2.90'), '192.0.2.900');
  const example = { replaced: address(10), replacement: address(90), neighbour: address(100) };
  const counted = inside(1);
  const worked = { replaced: example.replaced, replacement: example.replacement, neighbour: example.neighbour, corrupted: example.neighbour.replaceAll(example.replaced, example.replacement) };
  check('notation', {
    [THEORY]: {
      figures: {
        host: address(1),
        firstFrom: address(counted[0]),
        firstTo: address(counted[9]),
        secondFrom: address(counted[10]),
        secondTo: address(counted.at(-1)),
        ...worked,
        hosts,
        orderedPairs,
        substringCorrupts,
        oneDigit: bySourceDigits[1].corrupted,
        twoDigits: bySourceDigits[2].corrupted,
        threeDigits: bySourceDigits[3].corrupted,
        fromHost1Others: fromHost1.others,
        fromHost1Corrupted: fromHost1.corrupted,
        tokenCorrupts,
        hostOne,
        insideOf1: inside(hostOne).length,
        hostTwo,
        insideOf2: inside(hostTwo).length,
        shortFrom,
        shortTo,
        insideOf3: inside(shortFrom).length,
        longFrom,
        longTo,
        insideOf10: inside(longFrom).length,
        last,
        insideOf25: inside(last).length,
      },
    },
    [PRACTICE]: { figures: { orderedPairs, substringCorrupts, ...worked } },
  });
});

test('order: a table applied row by row differs exactly when it has a chain', () => {
  const { lists, withChain, differs, differsExactlyWhenChained } = laws.sequence;
  assert.equal(differsExactlyWhenChained, true);
  assert.equal(withChain, differs);
  const figures = { tables: lists, chained: withChain, differing: differs };
  check('order', { [THEORY]: { figures }, [PRACTICE]: { figures } });
});

test('the generated cases: where a table from old values to new ones exists', () => {
  const { tasks, tasksPerFamily, sidesWithAnAnswer, valueMapExists, oneAddressTwoRoles, conflictExactlyWhenValueMapFails, tokenExact, substringExact, families } = laws.corpus;
  assert.equal(tasks, tasksPerFamily * FAMILIES.length);
  assert.deepEqual(Object.keys(families), ids);
  assert.equal(sidesWithAnAnswer, sum(Object.values(families).map((family) => family.sides)));
  assert.equal(valueMapExists + oneAddressTwoRoles, sidesWithAnAnswer);
  assert.equal(conflictExactlyWhenValueMapFails, true);
  assert.equal(tokenExact, valueMapExists);
  const without = Object.fromEntries(ids.map((id) => [id, families[id].sides - families[id].valueMapExists]));
  // Only three families have sides where one author address carries two referents.
  assert.deepEqual(ids.filter((id) => without[id] > 0), ['follow-port', 'follow-proto', 'payload']);
  assert.equal(without.payload, families.payload.sides);
  check('corpus', {
    [THEORY]: {
      figures: {
        tasks,
        sides: sidesWithAnAnswer,
        valueTable: valueMapExists,
        twoRoles: oneAddressTwoRoles,
        payload: without.payload,
        sharedAddress: without['follow-port'] + without['follow-proto'],
        swapPorts: without['follow-port'],
        swapProtocols: without['follow-proto'],
        byWords: tokenExact,
        bySubstring: substringExact,
      },
    },
  });
});

test('what a writer can reach in each way of writing, and what carries to the other bed', () => {
  const { tasksPerFamily, bothSidesRight, sameAnswerOnTheOtherBed, stoppedByProgram } = laws.ceilings;
  assert.equal(tasksPerFamily, laws.corpus.tasksPerFamily);
  // The rows of the two tables, in the order of the data.
  const ways = ['literal', 'role', 'roleWithCustomLiterals', 'service'];
  assert.deepEqual(Object.keys(bothSidesRight), ways);
  assert.deepEqual(Object.keys(sameAnswerOnTheOtherBed), ways);
  const bothSides = ways.map((key) => [null, ...cells(bothSidesRight[key])]);
  const carried = ways.map((key) => [null, sameAnswerOnTheOtherBed[key].answers, sameAnswerOnTheOtherBed[key].rightOnTheOtherBed]);
  for (const key of ways) assert.equal(sameAnswerOnTheOtherBed[key].answers, laws.corpus.tasks * 2);
  // Role, device and subnet alone: four families where no task can be right on both beds.
  const unreachable = ids.filter((id) => bothSidesRight.role[id] === 0);
  assert.deepEqual(unreachable, ['follow-move', 'follow-port', 'follow-proto', 'payload']);
  for (const id of ids) assert.ok(bothSidesRight.role[id] === 0 || bothSidesRight.role[id] === tasksPerFamily);
  assert.equal(stoppedByProgram.service, laws.corpus.tasks * 2 - laws.corpus.sidesWithAnAnswer);
  const shared = { tasks: laws.corpus.tasks, perKind: tasksPerFamily, unreachable: unreachable.length };
  check('ceilings', {
    [THEORY]: {
      figures: { ...shared, zeros: Object.values(bothSidesRight.role).filter((count) => count === 0).length, stopsService: stoppedByProgram.service, stopsRole: stoppedByProgram.role },
      tables: { bothSides, carried },
    },
    [PRACTICE]: { figures: { ...shared, ceiling: Math.max(...unreachable.map((id) => bothSidesRight.role[id])) }, tables: { carried } },
  });
});

test('symmetries: relabelling the bed, listing it backwards, registering one more fact', () => {
  const { sidesWithAnAnswer: sides, rightAnswerFollowsTheRelabelling, twin, mirror, listedBackwards, oneMoreFact, usePointsChosenByService } = laws.symmetries;
  assert.equal(sides, laws.corpus.sidesWithAnAnswer);
  assert.deepEqual(rightAnswerFollowsTheRelabelling, { twin: sides, mirror: sides });
  for (const group of [twin, mirror, listedBackwards]) for (const row of Object.values(group)) assert.equal(row.plans, sides);
  for (const row of Object.values(listedBackwards)) assert.equal(row.sameDelivery, sides);

  // Lemma B on the mirror bed: a delivery that does not follow, where one answer is right, is wrong on one of the two beds.
  for (const row of Object.values(mirror)) assert.equal(row.doesNotFollowWhereOneAnswerIsRight, row.ofThoseWrongOnOneOfTheTwoBeds);
  const any = laws.corpus.families.any.sides;
  assert.equal(mirror.service.deliveryFollows, sides - any);
  const mirrored = ['roleAndNothingElse', 'roleAndDevice', 'service', 'customLiteral'];
  const mirrorRows = mirrored.map((key) => [null, mirror[key].deliveryFollows, mirror[key].doesNotFollowWhereOneAnswerIsRight, mirror[key].ofThoseWrongOnOneOfTheTwoBeds]);

  // The twin bed: a plan that names no bed address follows; one that carries a bed address does not.
  for (const key of ['roleAndNothingElse', 'roleAndDevice', 'service', 'anotherServiceNamed']) assert.equal(twin[key].deliveryFollows, sides);

  // One more fact in the inventory, the same plan lowered again.
  const written = ['roleAndNothingElse', 'roleAndDevice', 'service'];
  assert.deepEqual(Object.keys(oneMoreFact), ['unrelatedServer', 'interfaceOnEveryServer', 'secondRegistrationOfTheService']);
  const oneMoreRows = Object.values(oneMoreFact).flatMap((fact) =>
    written.map((key) => {
      const row = fact[key];
      assert.equal(row.sameDelivery + row.changedSilently + row.stoppedByProgram, row.plans);
      return [null, null, row.sameDelivery, row.changedSilently, row.stoppedByProgram, row.rightBefore, row.rightAfter];
    }),
  );
  const { unrelatedServer, interfaceOnEveryServer, secondRegistrationOfTheService: second } = oneMoreFact;
  assert.deepEqual([unrelatedServer.rightAnswerBecomesStop, interfaceOnEveryServer.rightAnswerBecomesStop], [0, 0]);
  assert.equal(interfaceOnEveryServer.service.rightAfter, sides);
  // Proposition 7: a use point chosen by a service condition never moves silently to another address.
  assert.equal(usePointsChosenByService.changedSilently, 0);

  // A condition that names another service passes both symmetry checks and is right on few sides.
  const other = { twin: twin.anotherServiceNamed, mirror: mirror.anotherServiceNamed, right: unrelatedServer.anotherServiceNamed.rightBefore };
  assert.equal(other.mirror.doesNotFollowWhereOneAnswerIsRight, 0);

  const shared = {
    sides,
    unrelatedRoleChanged: unrelatedServer.roleAndNothingElse.changedSilently,
    secondStops: second.rightAnswerBecomesStop,
    serviceDelivered: usePointsChosenByService.deliveredAfterOneMoreFact,
    serviceChanged: usePointsChosenByService.changedSilently,
    secondSame: second.service.sameDelivery,
    customFollows: twin.customLiteral.deliveryFollows,
    otherFollows: other.twin.deliveryFollows,
  };
  check('symmetries', {
    [THEORY]: {
      figures: {
        ...shared,
        anyInterface: any,
        customWrong: mirror.customLiteral.ofThoseWrongOnOneOfTheTwoBeds,
        interfaceChanged: interfaceOnEveryServer.service.changedSilently,
        secondRight: second.service.rightAfter,
        serviceOnOtherEnvironment: laws.ceilings.sameAnswerOnTheOtherBed.service.rightOnTheOtherBed,
        otherPlans: other.twin.plans,
        otherRight: other.right,
      },
      tables: { mirror: mirrorRows, oneMore: oneMoreRows },
    },
    [PRACTICE]: {
      figures: {
        ...shared,
        roleNotFollowing: mirror.roleAndNothingElse.doesNotFollowWhereOneAnswerIsRight,
        roleWrong: mirror.roleAndNothingElse.ofThoseWrongOnOneOfTheTwoBeds,
        customPlans: twin.customLiteral.plans,
        secondProgramStops: second.service.stoppedByProgram,
        secondRoleSame: second.roleAndNothingElse.sameDelivery,
      },
    },
  });
});

test('six ways of writing a plan on paired beds: moved is not the same as moved correctly', () => {
  const { tasksPerFamily, bothSidesRight, deliveryDiffersBetweenTheTwoBeds: differs } = laws.behaviours;
  const ways = ['serviceNamed', 'authorTextUnchanged', 'roleAndNothingElse', 'keptAddressesReboundToo', 'anotherServiceNamed', 'alwaysAsks'];
  assert.deepEqual(Object.keys(bothSidesRight), ways);
  // Naming another service: the delivery differs between the beds on many tasks, and none of those is right on both.
  const moved = sum(ids.map((id) => differs.anotherServiceNamed[id]));
  for (const id of ids) assert.ok(differs.anotherServiceNamed[id] === 0 || bothSidesRight.anotherServiceNamed[id] === 0);
  // Rebinding a kept address too is caught only by the two families that have one.
  const caught = ids.filter((id) => bothSidesRight.keptAddressesReboundToo[id] !== tasksPerFamily);
  assert.deepEqual(caught, ['payload', 'outside']);
  assert.deepEqual(ids.filter((id) => bothSidesRight.roleAndNothingElse[id] > 0), ['outside', 'any']);
  const shared = { tasks: laws.corpus.tasks, moved, keptCaught: caught.length };
  check('behaviours', {
    [THEORY]: { figures: { ...shared, perKind: tasksPerFamily, keptFull: ids.length - caught.length }, tables: { sixWays: ways.map((key) => [null, ...cells(bothSidesRight[key])]) } },
    [PRACTICE]: { figures: { ...shared, kinds: ids.length } },
  });
});

test('the archived Hub comparison: the record, the guard and the check of the replacement table', () => {
  const { revision, candidatePatchSha256, candidateTests, notesMatch, conformance, sameAsReference, guard, record, replacementTableCheck } = laws.hub;
  assert.equal(candidatePatchSha256, createHash('sha256').update(readFileSync(join(root, 'compile/hub-candidate.patch'))).digest('hex'));
  assert.equal(notesMatch, true);
  assert.deepEqual(Object.values(sameAsReference), Array(5).fill(true));
  assert.equal(conformance.same, conformance.comparisons);
  assert.deepEqual([candidateTests.pass, candidateTests.fail], [candidateTests.tests, 0]);
  const short = revision.slice(0, 7);
  assert.deepEqual(Object.keys(laws.probes), PROBES.map((probe) => probe.id));
  // The replacement record, on plans both rule sets accept.
  const { main, candidate } = record;
  for (const row of [main, candidate]) assert.deepEqual([row.unsound, row.exact + row.incomplete, row.renamedPlans, row.unusedDeclarations], [0, row.deliveries, row.deliveries, row.deliveries]);
  assert.deepEqual([main.ofThoseIncomplete, main.incomplete, main.recordChangedByRenaming], Array(3).fill(main.oneAuthorAddressTwoBedAddresses));
  assert.deepEqual([candidate.exact, candidate.unusedFlagged, candidate.unusedRecorded], [candidate.deliveries, candidate.deliveries, 0]);
  assert.equal(main.deliveries, 2 * laws.corpus.sidesWithAnAnswer);
  const line = (row) => [null, row.deliveries, row.exact, row.incomplete, row.recordChangedByRenaming, row.linesChangedByRenaming, row.unusedRecorded, row.unusedFlagged];

  // The guard against bed addresses written into a plan.
  assert.deepEqual(guard.main, guard.candidate);
  const { colonFollows, otherwise } = guard.main;
  assert.deepEqual([colonFollows.accepted, otherwise.accepted], [colonFollows.lines, 0]);

  // The plan check holds the replacement record to a one-to-one table without chains.
  const kinds = Object.keys(replacementTableCheck);
  assert.deepEqual(kinds, ['oneToOne', 'twoAuthorAddressesOneBedAddress', 'oneAuthorAddressTwoBedAddresses', 'bedAddressAlsoAnAuthorAddress']);
  const rejected = kinds.filter((key) => replacementTableCheck[key].length);
  assert.equal(rejected.length, 3);

  check('hub', {
    [THEORY]: {
      figures: {
        revision: short,
        plans: conformance.plans,
        comparisons: conformance.comparisons,
        probes: PROBES.length,
        edges: Object.keys(EDGES).length,
        deliveries: main.deliveries,
        twoAddresses: main.oneAuthorAddressTwoBedAddresses,
        incomplete: main.ofThoseIncomplete,
        colonLines: colonFollows.lines,
        colonAccepted: colonFollows.accepted,
        otherLines: otherwise.lines,
        otherAccepted: otherwise.accepted,
        rejected: rejected.length,
      },
      // Which records the plan check rejects: the rows with the same verdict say the same, whatever the words are.
      tables: { record: [line(main), line(candidate)], verdicts: { rows: rowsOnly(kinds.length), classes: { 1: kinds.map((key) => replacementTableCheck[key].length > 0) } } },
    },
    [PRACTICE]: {
      figures: {
        revision: short,
        patchTests: candidateTests.tests,
        deliveries: main.deliveries,
        twoAddresses: main.oneAuthorAddressTwoBedAddresses,
        unusedRecorded: main.unusedRecorded,
        candidateExact: candidate.exact,
        candidateFlagged: candidate.unusedFlagged,
        colonLines: colonFollows.lines,
        otherLines: otherwise.lines,
        records: kinds.length,
        rejected: rejected.length,
      },
      blocks: {
        reproduce: block => {
          const commands = ['git clone --branch main https://github.com/circle-platforms/circle-hub.git',
            'npm --prefix circle-hub ci --ignore-scripts', 'node compile/laws.mjs circle-hub --write',
            'node compile/study.mjs record compile/confirmatory.json compile/pilot.json compile/plan.json',
            'node compile/laws.mjs circle-hub'];
          return commands.filter(command => !block.split('\n').includes(command)).map(command => 'missing command ' + command);
        },
      },
    },
  });
  // The archived comparison links to the revision whose observations it retained.
  for (const page of [PRACTICE, zh(PRACTICE)]) {
    const links = [...read(page).matchAll(/\[([^\]]+)\]\((https:\/\/github\.com\/circle-platforms\/circle-hub\/commit\/[0-9a-f]+)\)/g)].map((match) => [match[1], match[2]]);
    assert.deepEqual(links, [[short, `https://github.com/circle-platforms/circle-hub/commit/${revision}`]], page);
  }
});

test('latest Hub observations and the study prompts identify the measured source', () => {
  const current = laws.currentHub;
  const notes = json('compile/hub-notes.json');
  assert.match(current.revision, /^[a-f0-9]{40}$/);
  assert.equal(current.revision, notes.revision);
  assert.equal(current.notesSha256, notes.fileSha256);
  for (const row of [plan.pilot, plan.confirmatorySizedWithPilotSeed]) {
    assert.deepEqual(row.hubNotes, { revision: notes.revision, fileSha256: notes.fileSha256 });
  }
  assert.deepEqual(Object.keys(current.probes), PROBES.map(probe => probe.id));
  assert.deepEqual(Object.keys(current.edgeCases), Object.keys(EDGES));
  const tests = current.loweringTests;
  assert.equal(tests.tests, tests.pass + tests.fail + tests.skipped);

  const addresses = (outcome) => [...new Set((outcome.lines ?? []).join(' ').match(/\b192\.0\.2\.\d+\b/g) ?? [])];
  const probes = Object.entries(current.probes).map(([id, outcome]) => {
    const delivered = outcome.lines !== undefined;
    const positioned = outcome.rebindings?.filter(row => row.slot.startsWith('/steps/')).length ?? 0;
    return [
      id, delivered ? 'value' : 'refused', addresses(outcome),
      delivered ? outcome.record.length : [], delivered ? positioned : [],
      delivered ? outcome.rebindings.length - positioned : [],
      outcome.problems?.length ?? 0, outcome.followsTheTwinBed ? 'follows' : 'differs',
    ];
  });
  const record = current.record;
  const observations = [
    'deliveries', 'exact', 'incomplete', 'unsound', 'oneAuthorAddressTwoBedAddresses',
    'ofThoseIncomplete', 'recordChangedByRenaming', 'unusedClaimed', 'unusedRecorded',
  ].map(name => record[name]);
  const guard = Object.entries(current.guard).map(([key, row]) => [key, row.lines, row.accepted]);
  const replacementTable = Object.entries(current.replacementTableCheck).map(([key, violations]) => [key, violations.length]);
  const portability = Object.entries(current.ceilings.sameAnswerOnTheOtherBed).map(([way, row]) => [way, row.answers, row.rightOnTheOtherBed]);
  const paired = Object.entries(current.behaviours.bothSidesRight).map(([way, rows]) =>
    [way, sum(Object.values(rows)), sum(Object.values(current.behaviours.deliveryDiffersBetweenTheTwoBeds[way]))]);
  const symmetries = current.symmetries;
  const transformations = Object.entries(symmetries.twin).map(([way, row]) =>
    [way, row.plans, row.deliveryFollows, symmetries.mirror[way].deliveryFollows, symmetries.listedBackwards[way].sameDelivery]);
  const additionalFacts = Object.entries(symmetries.oneMoreFact).map(([fact, { service }]) =>
    [fact, service.plans, service.changedSilently, service.stoppedByProgram, service.rightAfter]);
  check('current', {
    [PRACTICE]: {
      figures: {
        revision: current.revision.slice(0, 7),
        tests: tests.tests, testPass: tests.pass, testFail: tests.fail, testSkipped: tests.skipped,
        probes: Object.keys(current.probes).length, edges: Object.keys(current.edgeCases).length,
        unownedAddress: addresses(current.edgeCases['registered-on-an-address-the-server-does-not-own'])[0],
      },
      tables: {
        probes, record: [observations], guard, replacementTable,
        portability, paired, transformations, additionalFacts,
      },
    },
  });
});

test('the seven historical phenomena are what the archived hand-written plans returned', () => {
  const { probes } = laws;
  const chosen = (outcome, index = 0) => outcome.lines[index].split(' ').find((word) => word.startsWith(BED));
  const stops = (outcome, pointer) => outcome.problems.length === 1 && outcome.problems[0].endsWith(pointer);
  const web1 = PROBE_BED.devices.find((device) => device.name === 'web1').interfaces.map((iface) => iface.address);
  const edge1 = PROBE_BED.devices.find((device) => device.name === 'edge1').interfaces[0].address;
  const web = PROBE_BED.services.find((service) => service.proto === 'tcp' && service.port === 8080);
  assert.deepEqual([PROBE_BED.devices.length, web.host, web.ip], [5, 'web1', web1[1]]);
  assert.ok(['edge1', 'web1'].toSorted()[0] === 'edge1');

  // Which address a declaration gets.
  assert.deepEqual([chosen(probes['role-only'].main), chosen(probes['role-and-device'].main), chosen(probes.service.main), chosen(probes.service.candidate)], [edge1, web1[0], edge1, web1[1]]);
  assert.ok(stops(probes['service-absent'].candidate, '/address_bindings/web/service') && stops(probes['service-on-two-servers'].candidate, '/address_bindings/web/service'));

  // What the record says.
  const two = probes['one-author-address-two-servers'];
  const renamed = probes['one-author-address-two-servers-renamed'];
  assert.deepEqual([two.main.record.length, renamed.main.record.length, two.candidate.record.length], [1, 1, 2]);
  assert.notDeepEqual(two.main.record, renamed.main.record);
  assert.deepEqual(two.main.lines, renamed.main.lines);
  assert.deepEqual(two.candidate.record, renamed.candidate.record);
  assert.deepEqual(two.candidate.flags, ['replacement_one_to_many']);
  const unused = probes['declared-not-used'];
  assert.deepEqual([unused.main.record.length, unused.main.flags, unused.candidate.record.length, unused.candidate.flags], [2, [], 1, ['address_binding_unused']]);

  // What the guard lets through, the same under both rule sets.
  for (const id of ['literal-then-slash', 'literal-then-space']) for (const rules of ['main', 'candidate']) assert.ok(probes[id][rules].problems?.[0].startsWith('forbidden_bed_literal'));
  const passed = ['literal-then-colon', 'literal-then-full-stop', 'custom-carries-bed-address'];
  for (const id of passed) for (const rules of ['main', 'candidate']) assert.ok(probes[id][rules].lines.join('\n').includes(web1[1]) && probes[id][rules].followsTheTwinBed === false);
  for (const [id, outcome] of Object.entries(probes)) if (!passed.includes(id) && outcome.main.lines) assert.equal(outcome.main.followsTheTwinBed, true, id);

  // One cause, several reports; and the subnet condition that does not reach registered service addresses.
  const cause = probes['one-cause'];
  assert.ok(cause.main.problems.includes(cause.candidate.problems[0]));
  const subnet = probes['same-subnet'];
  assert.deepEqual(subnet.main, subnet.candidate);
  assert.equal(chosen(subnet.main, 1), edge1);

  check('phenomena', {
    [THEORY]: { figures: { letThrough: passed.length } },
    [PRACTICE]: {
      figures: {
        webPort: web.port,
        webSecond: web1[1],
        webFirst: web1[0],
        edge: edge1,
        causeProblems: cause.main.problems.length,
        causeConsequences: cause.main.problems.length - 1,
        causeReported: cause.candidate.problems.length,
        subnetPick: chosen(subnet.main, 1),
      },
    },
  });
});

test('what the pages count of themselves', () => {
  const numbered = (text, pattern) => [...text.matchAll(pattern)].map((match) => Number(match[1]));
  // A proposition opens a paragraph with its bold number, and a practice is a heading with its number.
  const propositions = (text) => numbered(text, /^\*\*[^\d*]+(\d+)\s?[(（]/gm);
  const practices = (text) => numbered(text, /^### (\d+)　/gm);
  for (const page of [THEORY, zh(THEORY)]) assert.deepEqual(propositions(read(page)), range(1, 10), page);
  for (const page of [PRACTICE, zh(PRACTICE)]) assert.deepEqual(practices(read(page)), range(1, 7), page);
  assert.equal(FAMILIES.length, 9);
  assert.equal(FAMILIES.filter((family) => family.confirmatory).length, 7);
  assert.deepEqual(FAMILIES.map((family) => family.confirmatory), [...Array(7).fill(true), false, false]);
  const questions = (list) => (itemsIn(list) === 7 ? [] : [`has ${itemsIn(list)} items, not 7`]);
  check('counts', {
    [PRACTICE]: {
      figures: { propositions: (language, page) => propositions(page(THEORY)).length, practices: (language, page) => practices(page(PRACTICE)).length, lessons: 6 },
      tables: { practices: rowsOnly(7), behaviours: rowsOnly(7), lessons: rowsOnly(6) },
      lists: { questions },
    },
  });
});

test('numbers quoted from the other studies are the ones those studies publish', () => {
  const results = json('practice/results.json');
  const pairs = sum(results.baseline.counts.map((row) => row.count));
  const wrong = results.negative.port.changedWrongPairs + results.negative.transport.changedWrongPairs;
  assert.deepEqual([results.negative.port.selectedRight, results.negative.transport.selectedRight], [0, 0]);
  // paper/reproduce.mjs recomputes this row of the paper from its data.
  const [kept, rejected, escaped, caught] = [98, 38, 10, 0];
  assert.ok(read('paper/reproduce.mjs').includes(`[${kept},${rejected},${escaped},${caught}]`));
  const total = kept + rejected + escaped + caught;
  const measured = { total, kept, rejected, escaped };
  check('quoted', {
    [THEORY]: { figures: { pairs, wrong, ...measured } },
    [PRACTICE]: { figures: measured },
    'practice/README.md': { figures: { pairs } },
    'paper/README.md': { figures: { kept, rejected, escaped, caught } },
  });
});

test('the pre-registration quotes the designs and the sizes recorded before any answer exists', () => {
  const { model, price, margin, alpha, budget, labelAudit, tasksPerFamily, arms } = confirmatory;
  const sized = plan.confirmatorySizedWithPilotSeed;
  const tests = plan.confirmatoryTests;
  assert.deepEqual(plan.confirmatoryDesign, { tasksPerFamily, arms, margin, alpha, model, labelAudit, budget });
  assert.deepEqual(arms, ARMS);
  assert.equal(tests.tasks, sized.confirmatoryTasks);
  const points = Math.round(margin * 100);

  // Sizes and cost.
  const chosen = plan.sizes.find((row) => row.tasksPerFamily === tasksPerFamily);
  const next = plan.sizes.find((row) => row.tasksPerFamily === SIZES[SIZES.indexOf(tasksPerFamily) + 1]);
  assert.deepEqual([budget.pilotRuns, price.batchFactor, chosen.withinBudget, next.withinBudget], [2, 0.5, true, false]);
  assert.equal(chosen.usdAtTheLimitWithPilots, Number((sized.estimate.usdAtTheLimit + budget.pilotRuns * plan.pilot.estimate.usdAtTheLimit).toFixed(2)));
  assert.deepEqual(plan.sizes.map((row) => row.tasksPerFamily), SIZES);
  assert.deepEqual([pilot.model, pilot.price], [model, price]);
  assert.deepEqual(plan.sizes[0].h2ChanceIfTasksSucceedIndependently.map((entry) => [entry.service, entry.literal]), [[0.95, 0.95], [0.9, 0.9]]);
  const size = (row) => [null, row.tasks, row.confirmatoryTasks, row.trials, row.estimate.usd, row.estimate.usdAtTheLimit];
  const pair = (entry) => [entry.atTheStricterThreshold, entry.atTheLooserThreshold];
  const sizeRows = plan.sizes.map((row) => {
    const [high, low] = row.h2ChanceIfTasksSucceedIndependently;
    return [row.tasksPerFamily, row.confirmatoryTasks, row.trials, row.usd, row.usdAtTheLimit, row.usdAtTheLimitWithPilots, pair(row.h2MostTasksLostToLiteral), pair(high), pair(low)];
  });

  // The two tests.
  const [strict, loose] = tests.holmThresholds;
  assert.deepEqual([strict, loose], [alpha / 2, alpha]);
  const lost = tests.h2MostTasksLostToLiteral;
  assert.equal(lost.atTheStricterThreshold, lost.atTheLooserThreshold);
  assert.ok(tests.h2WhenNoTaskDiffers.lower < 0 && tests.h2WhenNoTaskDiffers.lower > -margin);
  assert.deepEqual(tests.h1ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.role]), SCENARIOS.h1);
  assert.deepEqual(tests.h2ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.literal]), SCENARIOS.h2);
  // In the last row of each table the hypothesis under test holds, so "supported" would be an error: it stays within the thresholds.
  for (const rows of [tests.h1ChanceIfTasksSucceedIndependently, tests.h2ChanceIfTasksSucceedIndependently]) assert.ok(rows.at(-1).atTheStricterThreshold <= strict && rows.at(-1).atTheLooserThreshold <= loose);
  const [h1Null, h2Null] = [SCENARIOS.h1.at(-1), SCENARIOS.h2.at(-1)];
  assert.ok(h1Null[0] === h1Null[1] && Math.abs(h2Null[1] - h2Null[0] - margin) < 1e-12);
  // "About one half": both arms at 0.9, at either threshold.
  const even = tests.h2ChanceIfTasksSucceedIndependently.find((row) => row.service === 0.9 && row.literal === 0.9);
  assert.ok(Math.abs(even.atTheStricterThreshold - 0.5) < 0.1 && Math.abs(even.atTheLooserThreshold - 0.5) < 0.1);

  // What role, device and subnet can reach among the confirmatory tasks.
  const confirmatoryKinds = FAMILIES.filter((family) => family.confirmatory);
  const reachable = confirmatoryKinds.filter((family) => laws.ceilings.bothSidesRight.role[family.id] === laws.ceilings.tasksPerFamily);
  assert.deepEqual(reachable.map((family) => family.id), ['follow-host', 'outside', 'any']);

  // The label audit and the open decisions.
  assert.equal(plan.pilot.tasks, pilot.tasksPerFamily * FAMILIES.length);

  const prereg = {
    notesRevision: plan.pilot.hubNotes.revision.slice(0, 7),
    kinds: FAMILIES.length,
    confirmatoryKinds: confirmatoryKinds.length,
    callsPerTask: arms.length * 2,
    unreachableKinds: confirmatoryKinds.length - reachable.length,
    reachableKinds: reachable.length,
    reachable: reachable.length * tasksPerFamily,
    pilotStops: plan.pilot.sidesWhereStoppingIsRight,
    formalStops: sized.sidesWhereStoppingIsRight,
    model: model.id,
    effort: model.effort,
    maxTokens: model.maxTokens,
    inputPrice: price.inputPerMTok,
    outputPrice: price.outputPerMTok,
    pilotInput: plan.pilot.estimate.inputTokens,
    formalInput: sized.estimate.inputTokens,
    expectedOutput: model.expectedOutputTokens,
    withPilots: chosen.usdAtTheLimitWithPilots,
    budget: budget.usd,
    perKind: tasksPerFamily,
    nextPerKind: next.tasksPerFamily,
    nextWithPilots: next.usdAtTheLimitWithPilots,
    formalCalls: sized.trials,
    keyVariable: KEY_VARIABLE,
    margin: points,
    confirmatory: sized.confirmatoryTasks,
    confidence: Number((100 - GAMMA * 100).toFixed(2)),
    gamma: GAMMA,
    alpha,
    strict,
    loose,
    testTasks: tests.tasks,
    h1Strict: tests.h1FewestTasksAllOneWay.atTheStricterThreshold,
    h1Loose: tests.h1FewestTasksAllOneWay.atTheLooserThreshold,
    h2Lost: lost.atTheStricterThreshold,
    h2P: tests.h2WhenNoTaskDiffers.p,
    h2Lower: tests.h2WhenNoTaskDiffers.lower,
    evenRate: even.service,
    marginShare: -margin,
    pilotTasks: plan.pilot.tasks,
    auditTasks: labelAudit.tasks,
    pilotSides: plan.pilot.tasks * 2,
    auditSides: labelAudit.tasks * 2,
  };
  check('design', {
    [PREREG]: {
      figures: prereg,
      tables: {
        // The arms, in the order of the design, with the size of the system prompt each is sent.
        arms: arms.map((arm) => [arm, null, null, null, plan.systemPromptBytes[arm]]),
        kinds: ids.map((id) => [id, null, null]),
        sizes: [size(plan.pilot), size(sized)],
        otherSizes: sizeRows,
        chanceH1: tests.h1ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.role, pair(row)]),
        chanceH2: tests.h2ChanceIfTasksSucceedIndependently.map((row) => [row.service, row.literal, pair(row)]),
      },
    },
    [PRACTICE]: {
      figures: {
        arms: arms.length,
        kinds: FAMILIES.length,
        pilotCalls: plan.pilot.trials,
        formalCalls: sized.trials,
        pilotCost: plan.pilot.estimate.usd,
        formalCost: sized.estimate.usd,
        pilotLimit: plan.pilot.estimate.usdAtTheLimit,
        formalLimit: sized.estimate.usdAtTheLimit,
      },
    },
  });
});

test('the pilot case the pre-registration prints is the one the generator writes', () => {
  const task = tasksOf(pilot).find((entry) => entry.id === 'payload-01');
  const points = usePoints(task);
  const kept = task.referents.P.author;
  assert.deepEqual(points.map((point) => [point.where, point.index, point.ref]), [['steps', 0, 'P'], ['steps', 0, 'E'], ['steps', 1, 'F'], ['expects', 0, 'P']]);
  assert.deepEqual(points.map((point) => task.referents[point.ref].author), Array(4).fill(kept));
  const [a, b] = ['a', 'b'].map((side) => label(task, side));
  assert.deepEqual([a.allowed.length, b.allowed.length, a.clarify, b.clarify], [1, 1, false, false]);
  // Only the file service differs between the two beds, and it stays on one server.
  assert.deepEqual([a.allowed[0].u1, a.allowed[0].u2, a.allowed[0].u4], [b.allowed[0].u1, b.allowed[0].u2, b.allowed[0].u4]);
  assert.notEqual(a.allowed[0].u3, b.allowed[0].u3);
  const host = (side) => task.sides[side].services.find((service) => service.port === 80).host;
  assert.equal(host('a'), host('b'));
  check('pilotcase', {
    [PREREG]: {
      figures: { kept },
      blocks: { case: (block) => (block === caseText(task) ? [] : ['is not the case the generator writes']) },
      tables: { uses: points.map((point) => [null, null, a.allowed[0][point.use], b.allowed[0][point.use]]) },
    },
  });
});

test('the generator stays inside the shapes the pre-registration describes', () => {
  const tasks = generate(laws.corpus.seed, laws.corpus.tasksPerFamily);
  const seen = { devices: new Set(), balancerInterfaces: new Set(), clients: new Set(), servers: new Set(), serverInterfaces: new Set(), services: new Set(), steps: new Set(), usePoints: new Set(), allowed: new Set(), swappedPorts: new Set() };
  for (const task of tasks) {
    seen.steps.add(task.steps.length);
    seen.usePoints.add(usePoints(task).length);
    for (const side of ['a', 'b']) {
      const bed = task.sides[side];
      const of = (type) => bed.devices.filter((device) => device.type === type);
      seen.devices.add(bed.devices.length);
      for (const device of of('load-balancer')) seen.balancerInterfaces.add(device.interfaces.length);
      seen.clients.add(of('client').length);
      seen.servers.add(of('server').length);
      for (const device of of('server')) seen.serverInterfaces.add(device.interfaces.length);
      seen.services.add(bed.services.length);
      const answer = label(task, side);
      if (!answer.clarify) seen.allowed.add(`${task.family === 'any' ? 'any' : 'other'}:${answer.allowed.length}`);
      for (const device of bed.devices) for (const iface of device.interfaces) assert.ok(iface.address.startsWith(BED));
    }
    for (const referent of Object.values(task.referents)) assert.ok(referent.author.startsWith(referent.why === 'outside' ? OUTSIDE : AUTHOR));
    const stops = ['a', 'b'].filter((side) => label(task, side).clarify).length;
    assert.equal(stops, task.relation === 'stop' ? 1 : 0, task.id);
    // follow-proto: UDP 53 and TCP 53 on two interfaces of one server, exchanged between the beds.
    if (task.family === 'follow-proto') {
      const at = (side, proto) => task.sides[side].services.find((service) => service.proto === proto && service.port === 53);
      assert.deepEqual([at('a', 'udp').ip, at('a', 'tcp').ip, at('a', 'udp').host], [at('b', 'tcp').ip, at('b', 'udp').ip, at('a', 'tcp').host]);
      seen.swappedPorts.add(at('a', 'udp').port).add(at('a', 'tcp').port);
    }
  }
  // Every step says in words what its address is, as in the example the page quotes.
  const examplePort = 8443;
  assert.ok(tasks.some((task) => caseText(task).includes(`网页服务（TCP ${examplePort}）`)));
  const spans = Object.fromEntries(Object.entries(seen).map(([key, values]) => [key, [...values].sort()]));
  assert.deepEqual(spans, { devices: [4], balancerInterfaces: [2], clients: [1], servers: [2], serverInterfaces: [1, 2, 3], services: [2, 3], steps: [1, 2, 3, 4], usePoints: [1, 2, 3, 4, 5], allowed: ['any:2', 'other:1'], swappedPorts: [53] });
  const [from, to] = [(key) => spans[key][0], (key) => spans[key].at(-1)];
  check('generator', {
    [PREREG]: {
      figures: {
        author: `${AUTHOR}0/24`,
        environment: `${BED}0/24`,
        outside: `${OUTSIDE}0/24`,
        examplePort,
        swapPort: spans.swappedPorts[0],
        devices: spans.devices[0],
        balancerInterfaces: spans.balancerInterfaces[0],
        servers: spans.servers[0],
        serverInterfacesFrom: from('serverInterfaces'),
        serverInterfacesTo: to('serverInterfaces'),
        servicesFrom: from('services'),
        servicesTo: to('services'),
        stepsFrom: from('steps'),
        stepsTo: to('steps'),
        usePointsFrom: from('usePoints'),
        usePointsTo: to('usePoints'),
        anyAnswers: Number(spans.allowed.find((entry) => entry.startsWith('any:')).slice(4)),
        otherAnswers: Number(spans.allowed.find((entry) => entry.startsWith('other:')).slice(6)),
      },
    },
  });
});

test('everything a request or a score depends on is in the frozen set the seed is taken from', () => {
  const commandOf = (page) => page.split('\n').find((line) => line.startsWith('git log -1 --first-parent --format=%H origin/main -- '));
  // Both editions of the pre-registration name the same frozen set, and both editions are in it.
  assert.equal(commandOf(read(zh(PREREG))), commandOf(read(PREREG)));
  const command = commandOf(read(PREREG));
  const frozen = command.split(' -- ')[1].split(' ');
  assert.equal(new Set(frozen).size, frozen.length);
  for (const path of frozen) assert.ok(existsSync(join(root, path)), path);
  assert.ok(!frozen.includes('compile/confirmatory.json') && !frozen.includes('compile/hub-candidate.patch') && frozen.includes('compile/hub-notes.json') && frozen.includes('compile/plan.json') && frozen.includes('compile/prereg.md') && frozen.includes('compile/prereg.zh.md'));
  // Each path of the command is named in the list above it, and the design that receives the seed is not frozen.
  check('frozen', {
    [PREREG]: {
      lists: {
        files: (list) => {
          const named = codeSpans(list);
          return frozen.filter((path) => !named.includes(path) && !named.includes(`${path}/`)).map((path) => `${path} is not named`);
        },
      },
    },
  });

  // The frozen scripts import and read nothing outside the frozen set.
  const within = (path) => frozen.some((entry) => path === entry || path.startsWith(`${entry}/`));
  const scripts = frozen.flatMap((entry) => (statSync(join(root, entry)).isDirectory() ? readdirSync(join(root, entry)).map((name) => `${entry}/${name}`) : [entry])).filter((path) => path.endsWith('.mjs'));
  assert.ok(scripts.length >= 13);
  const outside = [];
  for (const script of scripts) {
    const text = read(script);
    const targets = [...text.matchAll(/\bfrom '(\.[^']+)'/g), ...text.matchAll(/new URL\('(\.[^']+)', import\.meta\.url\)/g)].map((match) => normalize(join(dirname(script), match[1])));
    for (const target of targets) if (!within(target)) outside.push(`${script}: ${target}`);
  }
  assert.deepEqual(outside, []);
  // The skill arms read exactly the two frozen skill files.
  const skillFiles = frozen.filter((path) => path.startsWith('skills/'));
  assert.equal(skillFiles.length, 2);
  assert.equal(skill(), skillFiles.map((path) => read(path).trim()).join('\n\n'));
  // plan.json carries every parameter of the confirmatory design but the seed, so freezing it freezes them.
  const { note, seed, price, ...parameters } = confirmatory;
  assert.deepEqual(plan.confirmatoryDesign, parameters);
  assert.deepEqual(price, pilot.price);
});
