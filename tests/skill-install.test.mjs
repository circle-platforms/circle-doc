import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// The README tells users to install skills/parameter-binding on its own. Copy only that directory
// and the example inputs, so a script that reaches back into the repository fails here.
const repository = join(dirname(fileURLToPath(import.meta.url)), '..');

test('the installed skill runs both checkers without the rest of the repository', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'skill-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const skill = join(home, 'parameter-binding');
  cpSync(join(repository, 'skills/parameter-binding'), skill, { recursive: true });
  for (const name of ['service-move.json', 'reduction.json', 'change-matrix.json'])
    cpSync(join(repository, 'examples', name), join(home, name));
  const run = (script, input) =>
    spawnSync(process.execPath, [join('scripts', script), join('..', input)], { cwd: skill, encoding: 'utf8' });

  const pairs = run('check-pairs.mjs', 'service-move.json');
  assert.equal(pairs.status, 0, pairs.stderr);
  const reduction = run('check-reduction.mjs', 'reduction.json');
  assert.equal(reduction.status, 1, reduction.stderr);
  const matrix = run('check-reduction.mjs', 'change-matrix.json');
  assert.equal(matrix.status, 1, matrix.stderr);
  assert.equal(JSON.parse(matrix.stdout).counts.conflict, 1);
});
