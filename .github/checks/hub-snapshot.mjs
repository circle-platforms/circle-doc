// Observe the workbook contrasts on a trusted, clean Hub checkout and reproduce the separately
// reviewed historical Python cell-reader experiment. No current Hub revision is prescribed.
// Usage: node .github/checks/hub-snapshot.mjs <circle-hub checkout> [--write]
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { renameObservation } from '../../practice/rename-observation.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const observationPath = join(root, 'practice', 'hub-observation.json');

export function summarizeWorkbook(report) {
  const pairs = (rows) => ({
    total: rows.length,
    originalsAccepted: rows.filter((row) => row.original === 'ok').length,
    editsRejected: rows.filter((row) => row.edit === 'rejected').length,
    matched: rows.filter((row) => row.matched === true).length,
  });
  return { shapes: pairs(report.shapes), blockFamilies: pairs(report.blockFamilies) };
}

/** A completed experiment is an observation, including when the workbook's independent comparisons fail. */
export function workbookObservation(status, report) {
  if (!report || ![0, 1].includes(status) || !Array.isArray(report.unexpected) ||
      !report.unexpected.every((name) => typeof name === 'string') ||
      status !== (report.unexpected.length ? 1 : 0))
    throw new Error('The workbook probe did not produce a completed observation.');
  const stages = ['slots', 'generate', 'read', 'ok'];
  for (const [kind, rows] of Object.entries({ shapes: report.shapes, blockFamilies: report.blockFamilies })) {
    if (!Array.isArray(rows) || rows.length === 0 || new Set(rows.map((row) => row?.name)).size !== rows.length ||
        !rows.every((row) => row && typeof row.name === 'string' && stages.includes(row.original) &&
          ['accepted', 'rejected', 'unmeasured'].includes(row.edit) &&
          row.matched === (row.original === 'ok' && row.edit === 'rejected') &&
          (kind !== 'shapes' || stages.includes(row.invalidPlan))))
      throw new Error(`Incomplete workbook ${kind} comparisons.`);
  }
  const rename = report.rename;
  if (!rename || !isDeepStrictEqual(rename, renameObservation(rename.split, rename.distinct)))
    throw new Error('Incomplete workbook rename comparisons.');
  const unmatched = [...report.shapes, ...report.blockFamilies].filter((row) => !row.matched).map((row) => row.name);
  const invalid = report.shapes.filter((row) => row.invalidPlan === 'ok').map((row) => `invalid-${row.name}`);
  const unexpected = [...unmatched, ...invalid, ...(rename.matched ? [] : ['ambiguous_mapping'])];
  if (!isDeepStrictEqual([...report.unexpected].sort(), unexpected.sort()))
    throw new Error('The workbook probe omitted a failed comparison.');
  return { ...report, status, summary: summarizeWorkbook(report) };
}

function git(hub, ...args) {
  const result = spawnSync('git', ['-C', hub, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Cannot read the Hub checkout (${args[0]}).`);
  return result.stdout.trim();
}

function runReport(description, command, args) {
  const run = spawnSync(command, args, { cwd: root, encoding: 'utf8' });
  if (run.status === null || run.signal) throw new Error(`${description} could not run: ${run.error?.message ?? run.signal}`);
  try {
    return { status: run.status, report: JSON.parse(run.stdout) };
  } catch {
    throw new Error(`${description} did not print its report.\n${run.stderr || run.stdout}`);
  }
}

function historicalCellObservation(hub) {
  // The Python script verifies the two previously reviewed source blob digests before taking the
  // selected definitions. It never imports current runner modules or executes arbitrary new blobs.
  const cell = runReport('Historical cell probe', 'python3', ['-I', '-S', '-B', 'practice/cell_probe.py', hub]);
  if (cell.status !== 0 || !/^[0-9a-f]{40}$/.test(cell.report.revision ?? '') ||
      !cell.report.sources || !Array.isArray(cell.report.controls) || cell.report.controls.length === 0 ||
      !cell.report.controls.every((row) => row.reference_matches === true) || !Array.isArray(cell.report.differences))
    throw new Error('The reviewed historical cell-reader experiment was not reproduced.');
  return { status: cell.status, ...cell.report };
}

function snapshot(hub) {
  const top = realpathSync(git(hub, 'rev-parse', '--show-toplevel'));
  if (top !== realpathSync(hub) || git(hub, 'status', '--porcelain') !== '')
    throw new Error('Give a clean, trusted Hub checkout with its dependencies installed.');
  const revision = git(hub, 'rev-parse', 'HEAD');
  const tree = git(hub, 'rev-parse', 'HEAD^{tree}');
  const workbook = runReport('Workbook probe', process.execPath, ['practice/workbook.mjs', hub]);
  const result = workbookObservation(workbook.status, workbook.report);
  const historicalCell = historicalCellObservation(hub);
  // Presence alone says nothing about a current reader's behavior. A new Python experiment needs
  // separate review and its own source digests, even if a future Hub again includes these files.
  const currentCellSources = Object.fromEntries(Object.keys(historicalCell.sources).map((name) => [name,
    spawnSync('git', ['-C', hub, 'cat-file', '-e', `${revision}:scripts/real/bed-side/${name}`]).status === 0]));
  if (revision !== git(hub, 'rev-parse', 'HEAD') || tree !== git(hub, 'rev-parse', 'HEAD^{tree}') || git(hub, 'status', '--porcelain') !== '')
    throw new Error('The Hub checkout changed while the probes ran.');
  return { schema: 'circle-doc-hub-observation@1', hub: { revision, tree }, workbook: result, historicalCell, currentCellSources };
}

// Compare observations, including the historical controls. The current commit is provenance.
export function observationsMatch(previous, current) {
  if (!previous || !current) return false;
  const { hub: oldHub, ...baseline } = previous;
  const { hub: newHub, ...observed } = current;
  return Boolean(oldHub?.revision && oldHub.tree && newHub?.revision && newHub.tree && isDeepStrictEqual(baseline, observed));
}

function main(args) {
  const [hubArg, option] = args;
  if (!hubArg || args.length > 2 || option !== undefined && option !== '--write') {
    console.error('usage: node .github/checks/hub-snapshot.mjs <circle-hub checkout> [--write]');
    return 2;
  }
  try {
    const report = snapshot(resolve(hubArg));
    const previous = existsSync(observationPath) ? JSON.parse(readFileSync(observationPath, 'utf8')) : null;
    const changed = !observationsMatch(previous, report);
    console.log(JSON.stringify(report, null, 2));
    if (option === '--write') writeFileSync(observationPath, JSON.stringify(report, null, 2) + '\n');
    if (process.env.GITHUB_STEP_SUMMARY) {
      const lines = [
        '### Current circle-hub and reviewed historical experiment', '',
        `- Hub revision: ${report.hub.revision}`,
        `- Workbook probe exit ${report.workbook.status}, unmatched comparisons: ${report.workbook.unexpected.join(', ') || 'none'}`,
        `- Rename observation: ${report.workbook.rename.strategy}`,
        `- Historical cell probe at ${report.historicalCell.revision}: reproduced. Current cell-reader behavior was not measured.`,
        previous === null ? '- No previous observation has been recorded.' : changed ? '- The observations differ from the last recorded research result. Refresh the study using this checkout.' : '- No observation differs from the last recorded research result.',
      ];
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
    }
    if (changed && option !== '--write') {
      console.error('The Hub probe differs from the recorded observation or the record is missing.');
      return 1;
    }
    return 0;
  } catch (error) {
    console.error(error.message);
    return 2;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
