// What was run against a model, held to the design it is said to follow.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateDesign } from '../compile/lib/stats.mjs';
import { planOf } from '../compile/study.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const json = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const runs = readdirSync(join(root, 'compile/results'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

test('a pilot on a candidate model differs from compile/pilot.json in the model and its price, and sends the same requests', () => {
  const pilot = json('compile/pilot.json');
  const pilots = runs.filter((name) => name.startsWith('pilot-'));
  assert.deepEqual(pilots, ['pilot-haiku-5-5', 'pilot-sonnet-5-5']);
  const { note: pilotNote, price: pilotPrice, model: { id: pilotId, ...pilotSettings }, ...pilotRest } = pilot;
  for (const name of pilots) {
    const design = json(`compile/results/${name}/design.json`);
    assert.equal(validateDesign(design), design);
    assert.equal(name, `pilot-${design.model.id.replace(/^claude-/, '')}`);
    const { note, price, model: { id, ...settings }, ...rest } = design;
    assert.deepEqual([rest, settings], [pilotRest, pilotSettings]);
    assert.notEqual(id, pilotId);
    assert.equal(price.batchFactor, pilotPrice.batchFactor);
    assert.equal(planOf(design).requestsSha256, planOf(pilot).requestsSha256);
  }
});
