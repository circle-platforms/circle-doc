// Run the two Hub probes of practice/limits.md against a circle-hub checkout and compare them with
// what that page says they report. Usage:
//   node .github/checks/hub-snapshot.mjs <circle-hub checkout> [--watch]
// The checkout must have its dependencies installed and must also hold commit 0abe2ca (cell_probe
// reads two blobs from it). Without --watch the checkout is the pinned revision 0dad682 and the
// documented result is required: workbook.mjs exits 1 with exactly RESTORE_FROM and
// ambiguous_mapping, cell_probe.py exits 0. With --watch the checkout is circle-hub's main and the
// script only reports whether those two failures are still there; it exits 0 either way unless a
// probe could not run.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [hub, mode] = process.argv.slice(2);
if (!hub) {
  console.error('usage: node .github/checks/hub-snapshot.mjs <circle-hub checkout> [--watch]');
  process.exit(2);
}
const watch = mode === '--watch';
const documented = ['RESTORE_FROM', 'ambiguous_mapping'];

const workbook = spawnSync(process.execPath, ['practice/workbook.mjs', hub], { cwd: root, encoding: 'utf8' });
let unexpected;
try {
  unexpected = JSON.parse(workbook.stdout).unexpected;
} catch {
  console.error(workbook.stderr || workbook.stdout);
  console.error('workbook.mjs did not print its report.');
  process.exit(2);
}
const cell = spawnSync('python3', ['-I', '-S', '-B', 'practice/cell_probe.py', hub], { cwd: root, encoding: 'utf8' });

const report = {
  hub: watch ? 'main' : 'pinned',
  workbook: { status: workbook.status, unexpected },
  cellProbe: { status: cell.status },
  documentedFailuresRemain: documented.filter((name) => unexpected.includes(name)),
};
console.log(JSON.stringify(report, null, 2));

if (watch) {
  const lines = [
    '### circle-hub main against practice/limits.md',
    '',
    `- workbook.mjs exit ${workbook.status}, unexpected: ${unexpected.join(', ') || 'none'}`,
    `- cell_probe.py exit ${cell.status}`,
    report.documentedFailuresRemain.length
      ? `- Still open on main: ${report.documentedFailuresRemain.join(', ')}`
      : '- Neither documented failure appears on main: update practice/limits.md and the pinned revision.',
  ];
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  }
  process.exit(cell.status === null ? 2 : 0);
}

const same = workbook.status === 1 && JSON.stringify([...unexpected].sort()) === JSON.stringify(documented);
if (!same || cell.status !== 0) {
  if (cell.status !== 0) console.error(cell.stderr || cell.stdout);
  console.error('The pinned Hub no longer gives the result practice/limits.md documents.');
  process.exit(1);
}
