// Independent expectations for the synthetic address-rename contrast in workbook.mjs.
import { isDeepStrictEqual } from 'node:util';

export function renameObservation(split, distinct) {
  for (const group of [split, distinct]) {
    if (!Array.isArray(group) || group.length !== 2 || !group.every((row) => row &&
        (row.rejected === true ? Array.isArray(row.problems) : row.rejected === false &&
          Array.isArray(row.targets) && Array.isArray(row.replacements) &&
          (row.rebindings === null || Array.isArray(row.rebindings)))))
      throw new Error('Incomplete address rename comparisons.');
  }
  const expectedTargets = ['192.0.2.31', '192.0.2.32'];
  const expectedRebindings = (shared) => expectedTargets.map((to, i) => ({
    slot: `/steps/${i}/args/0#0`,
    from: shared || i === 0 ? '198.51.100.9' : '198.51.100.10',
    to,
    source_of_value: 'backend_server',
  }));
  const expectedReplacements = expectedRebindings(false).map(({ from, to }) => ({ case: from, bed: to }));
  const targetsMatch = (row) => !row.rejected && isDeepStrictEqual(row.targets, expectedTargets);
  const distinctMatched = distinct.every((row) => targetsMatch(row) &&
    isDeepStrictEqual(row.replacements, expectedReplacements));
  const distinctOccurrenceMatched = distinct.every((row) => !row.rejected &&
    isDeepStrictEqual(row.rebindings, expectedRebindings(false)));
  const positional = split.every((row) => targetsMatch(row) && row.replacements.length === 0 &&
    isDeepStrictEqual(row.rebindings, expectedRebindings(true)));
  const rejected = split.every((row) => row.rejected && row.problems.length === 1 &&
    row.problems[0].code === 'address_binding_unresolved' &&
    row.problems[0].pointer?.endsWith('/author_case_literal'));
  const sameArguments = split.every(targetsMatch);
  return {
    sameArguments,
    sameMapping: sameArguments && isDeepStrictEqual(split[0].replacements, split[1].replacements),
    kept: split.map((row) => row.rejected ? 0 : row.replacements.length),
    rejected: split.filter((row) => row.rejected).length,
    strategy: positional ? 'positional_rebindings' : rejected ? 'conflict_refusal' : 'incomplete',
    matched: distinctMatched && ((positional && distinctOccurrenceMatched) || rejected),
    distinctMatched,
    distinctOccurrenceMatched,
    split,
    distinct,
  };
}
