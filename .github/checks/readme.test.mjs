// The README promises an exit status for each command it lists. Run every one of them from the
// repository root and hold the README to it: 0 for the reproductions and the tests, 1 for the two
// deliberate counterexamples. A README edit that adds a command must add it here too.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const expected = new Map([
  ['node paper/reproduce.mjs', 0],
  ['node practice/reproduce.mjs', 0],
  ['node compile/laws.mjs', 0],
  ['node skills/parameter-binding/scripts/check-pairs.mjs examples/service-move.json', 0],
  ['node --test tests/*.test.mjs', 0],
  ['node skills/parameter-binding/scripts/check-reduction.mjs examples/reduction.json', 1],
  ['node skills/parameter-binding/scripts/check-reduction.mjs examples/change-matrix.json', 1],
]);

function readmeCommands() {
  const text = readFileSync(join(root, 'README.md'), 'utf8');
  const commands = [];
  for (const block of text.matchAll(/```sh\n([\s\S]*?)```/g))
    for (const line of block[1].split('\n')) if (line.trim()) commands.push(line.trim());
  return commands;
}

test('every command in the README is listed here with its exit status', () => {
  assert.deepEqual(readmeCommands().sort(), [...expected.keys()].sort());
});

for (const [command, status] of expected) {
  test(`${command} exits ${status}`, () => {
    const [program, ...args] = command.split(' ');
    assert.equal(program, 'node');
    // node --test expands the quoted glob itself, so no shell is involved.
    const run = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
    assert.equal(run.status, status, run.stderr || run.stdout.slice(-2000));
  });
}
