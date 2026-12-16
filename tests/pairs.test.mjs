import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare } from '../skills/parameter-binding/scripts/check-pairs.mjs';

const samples = () => JSON.parse(readFileSync(new URL('../examples/service-move.json', import.meta.url)));
const current = value => ({ allowed: [1, 2], observed: { state: 'value', value } });

test('the preserved payload and the target are independently checked', () => {
  const rows = samples();
  assert.equal(compare(rows).matched, 5);
  rows[0].right.observed.value.body = rows[0].right.observed.value.host;
  const output = compare(rows);
  assert.equal(output.matched, 4);
  assert.equal(output.sides.wrong, 1);
  assert.ok(!JSON.stringify(output).includes('192.0.2.'));
});

test('two allowed values alone cannot establish invariance', () => {
  const result = compare([{ id: 'a', relation: 'preserve', left: current(1), right: current(2) }]);
  assert.equal(result.sides.correct, 2);
  assert.equal(result.matched, 0);
});

test('pending, missing and refused are separate from a wrong value', () => {
  const rows = samples().slice(0, 3);
  for (const [i, state] of ['unobserved','unresolved','rejected'].entries()) rows[i].right.observed = { state };
  const result = compare(rows);
  assert.equal(result.matched, 0);
  assert.deepEqual(result.sides, {correct:3, wrong:0, unobserved:1, unresolved:1, rejected:1});
});

test('reject contradictory expectations and duplicate experiment keys', () => {
  assert.throws(() => compare([{id:'a',relation:'change',left:current(1),right:current(2)}]));
  const [row] = samples();
  assert.throws(() => compare([row, row]));
  row.left.observed = {state:'value'};
  assert.throws(() => compare([row]));
  assert.throws(() => compare([]));
});

test('the CLI exits distinctly on match, mismatch and malformed input', t => {
  const script = fileURLToPath(new URL('../skills/parameter-binding/scripts/check-pairs.mjs', import.meta.url));
  const folder = mkdtempSync(join(tmpdir(), 'binding-'));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  const file = join(folder, 'pairs.json');
  const run = input => {
    writeFileSync(file, input);
    return spawnSync(process.execPath, [script, file], {encoding:'utf8'});
  };
  const rows = samples();
  assert.equal(run(JSON.stringify(rows)).status, 0);
  rows[0].right.observed = {state:'unobserved'};
  assert.equal(run(JSON.stringify(rows)).status, 1);
  assert.equal(run('[').status, 2);
});
