import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { observationsMatch, workbookObservation } from '../.github/checks/hub-snapshot.mjs';
import { renameObservation } from '../practice/rename-observation.mjs';
import { pagesChecker } from './figures.mjs';

const recorded = JSON.parse(readFileSync(new URL('../practice/hub-observation.json', import.meta.url), 'utf8'));
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the recorded current Hub observation has its own provenance and the page figures follow it', () => {
  assert.equal(recorded.schema, 'circle-doc-hub-observation@1');
  assert.match(recorded.hub.revision, /^[0-9a-f]{40}$/);
  assert.match(recorded.hub.tree, /^[0-9a-f]{40}$/);
  const { status, summary, ...raw } = recorded.workbook;
  assert.deepEqual(workbookObservation(status, raw).summary, summary);
  const row = (counts) => [null, [counts.originalsAccepted, counts.total], [counts.editsRejected, counts.total], [counts.matched, counts.total]];
  pagesChecker({ read, pages: ['practice/limits.md'] })('hubObservation', {
    'practice/limits.md': {
      figures: { revision: recorded.hub.revision, rename: raw.rename.strategy },
      tables: { workbook: [row(summary.shapes), row(summary.blockFamilies)] },
    },
  });
  // The old cell experiment is a separate observation with reviewed source identities and exact controls.
  const cell = recorded.historicalCell;
  assert.match(cell.revision, /^[0-9a-f]{40}$/);
  assert.notEqual(cell.revision, recorded.hub.revision);
  assert.equal(cell.status, 0);
  assert.deepEqual(Object.keys(recorded.currentCellSources).sort(), Object.keys(cell.sources).sort());
  assert.ok(Object.values(cell.sources).every((digest) => /^[0-9a-f]{64}$/.test(digest)));
  assert.ok(Object.values(recorded.currentCellSources).every((present) => typeof present === 'boolean'));
  assert.ok(cell.controls.every((row) => row.reference_matches === true));
  assert.deepEqual(cell.differences, cell.controls.filter((row) => !row.matches).map((row) => row.case));
});

// Independent synthetic contrasts: changing the source variable's name leaves the targets and use-site
// evidence unchanged, even when no one-to-one replacement list can express them.
const targets = ['192.0.2.31', '192.0.2.32'];
const evidence = (from) => targets.map((to, i) => ({
  slot: `/steps/${i}/args/0#0`, from: from[i], to, source_of_value: 'backend_server',
}));
const shared = ['198.51.100.9', '198.51.100.9'];
const different = ['198.51.100.9', '198.51.100.10'];
const splitRow = () => ({ rejected: false, targets: [...targets], replacements: [], rebindings: evidence(shared) });
const distinctRow = () => ({ rejected: false, targets: [...targets],
  replacements: different.map((source, i) => ({ case: source, bed: targets[i] })), rebindings: evidence(different) });

test('the address comparison accepts complete positional records under either naming order', () => {
  const distinct = [distinctRow(), distinctRow()];
  const good = renameObservation([splitRow(), splitRow()], distinct);
  assert.equal(good.matched, true);
  assert.equal(good.strategy, 'positional_rebindings');
  const omitted = splitRow();
  omitted.rebindings.pop();
  assert.equal(renameObservation([splitRow(), omitted], distinct).matched, false);
  const oldMap = splitRow();
  oldMap.replacements.push({ case: shared[0], bed: targets[0] });
  assert.equal(renameObservation([oldMap, splitRow()], distinct).matched, false);
  const wrongPosition = distinctRow();
  wrongPosition.rebindings[1].slot = wrongPosition.rebindings[0].slot;
  assert.equal(renameObservation([splitRow(), splitRow()], [distinctRow(), wrongPosition]).matched, false);
});

test('a symmetric explicit conflict refusal is observed separately from a lost mapping', () => {
  const refused = { rejected: true, problems: [{ code: 'address_binding_unresolved', pointer: '/address_bindings/late/author_case_literal' }] };
  const distinct = [distinctRow(), distinctRow()];
  const observation = renameObservation([refused, refused], distinct);
  assert.equal(observation.matched, true);
  assert.equal(observation.strategy, 'conflict_refusal');
  assert.equal(renameObservation([refused, splitRow()], distinct).matched, false);
});

function report() {
  return {
    shapes: [{ name: 'sample', original: 'ok', edit: 'rejected', matched: true, invalidPlan: 'generate' }],
    blockFamilies: [{ name: 'restore', original: 'ok', edit: 'rejected', matched: true }],
    rename: renameObservation([splitRow(), splitRow()], [distinctRow(), distinctRow()]),
    unexpected: [],
  };
}

test('completed changed behaviour is recorded while missing or contradictory probe results refuse', () => {
  const sample = report();
  assert.equal(workbookObservation(0, sample).status, 0);
  sample.blockFamilies[0].original = 'read';
  sample.blockFamilies[0].matched = false;
  sample.unexpected.push('restore');
  assert.equal(workbookObservation(1, sample).status, 1);
  assert.throws(() => workbookObservation(0, sample));
  assert.throws(() => workbookObservation(1, { ...sample, unexpected: ['something else'] }));
  assert.throws(() => workbookObservation(1, { ...sample, shapes: [] }));
  const falseVerdict = report();
  falseVerdict.rename.split[0].rebindings.pop();
  assert.throws(() => workbookObservation(0, falseVerdict));
});


test('current observations follow behavior across revisions and require a complete record', () => {
  const current = { ...recorded, hub: { revision: 'a'.repeat(40), tree: 'b'.repeat(40) } };
  assert.ok(observationsMatch(recorded, current));
  assert.equal(observationsMatch(null, current), false);
  assert.equal(observationsMatch({ ...recorded, historicalCell: undefined }, current), false);
  const changed = structuredClone(current);
  changed.workbook.unexpected.push('synthetic');
  assert.equal(observationsMatch(recorded, changed), false);
});
