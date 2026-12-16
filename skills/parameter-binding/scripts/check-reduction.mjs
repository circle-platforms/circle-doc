// Finite decision tables only. A shared choice must satisfy the entire group.
import { InputError, readCases } from './input.mjs';
import { pathToFileURL } from 'node:url';

function canonical(value) {
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || Object.is(value, -0))) {
    throw new Error('请把高精度数值、小数和带符号的零写成原始字符串。');
  }
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(value[k]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

// In a declared experiment, derive the reduced key from the input, never the answer.
// A repeated trial can contradict a choice, but cannot stand in for a different input.
function projectMatrix(matrix) {
  const { domains, retain, observations } = matrix ?? {};
  if (
    !domains ||
    typeof domains !== 'object' ||
    Array.isArray(domains) ||
    !Array.isArray(retain) ||
    !Array.isArray(observations)
  ) {
    throw new InputError('请提供样本数组，或同时提供 domains、retain 和 observations。');
  }
  const names = Object.keys(domains);
  if (
    !names.length ||
    retain.length >= names.length ||
    new Set(retain).size !== retain.length ||
    retain.some((k) => typeof k !== 'string' || !Object.hasOwn(domains, k))
  ) {
    throw new InputError('retain 只能列出不重复的已声明字段，至少留出一个字段供删除检查。');
  }
  let expected = 1;
  const axes = new Map();
  for (const name of names) {
    const values = domains[name];
    if (
      !Array.isArray(values) ||
      !values.length ||
      new Set(values.map(canonical)).size !== values.length
    )
      throw new InputError('每个字段的候选值都要非空且不重复。');
    axes.set(name, new Map(values.map((v, i) => [canonical(v), i])));
    expected *= values.length;
    if (!Number.isSafeInteger(expected)) throw new InputError('组合总数超出精确计数范围。');
  }
  const inputs = new Set();
  const rows = observations.map((row, i) => {
    const input = row?.input;
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.hasOwn(row, 'key') ||
      Object.keys(input).length !== names.length ||
      names.some((k) => !Object.hasOwn(input, k) || !axes.get(k).has(canonical(input[k])))
    ) {
      throw new InputError('/observations/' + i + ' 应提供完整的域内输入，不能自行填写 key。');
    }
    const id = names.reduce((n, k) => n * axes.get(k).size + axes.get(k).get(canonical(input[k])), 0);
    inputs.add(id);
    return { ...row, key: retain.map((name) => input[name]), id };
  });
  const coverage = {
    expected,
    distinct: inputs.size,
    repeats: rows.length - inputs.size,
    missing: expected - inputs.size,
  };
  if (coverage.missing) {
    // Mixed-radix indices let us find one missing tuple in at most observed + 1 lookups.
    let first = 0;
    while (inputs.has(first)) first++;
    coverage.firstMissingIndices = names.map(() => 0);
    for (let i = names.length - 1; i >= 0; i--) {
      const size = axes.get(names[i]).size;
      coverage.firstMissingIndices[i] = first % size;
      first = Math.floor(first / size);
    }
  }
  return { rows, coverage };
}

function verdict(group, distinct) {
  if (group.empty.length) return 'no_legal_output';
  if (group.common?.size === 0) return 'conflict';
  if (group.choices.size > 1) return 'inconsistent_choice';
  if (group.common && group.choices.size === 1 && !group.common.has(group.choices.values().next().value))
    return 'choice_outside_intersection';
  if (group.missing.length) return 'unknown';
  if (distinct < 2) return 'single_observation';
  if (group.unchecked.length) return 'choice_unchecked';
  return 'compatible_on_sample';
}

export function checkReduction(input) {
  const { rows, coverage } = Array.isArray(input) ? { rows: input } : projectMatrix(input);
  if (!rows.length) throw new Error('需要非空的样本数组。');
  const groups = new Map();
  for (const [index, row] of rows.entries()) {
    if (row === null || typeof row !== 'object' || !Object.hasOwn(row, 'key') || row.key === null)
      throw new Error('/' + index + '/key 应列出作决定时已知的字段。');
    if (row.allowed !== null && !Array.isArray(row.allowed))
      throw new Error('/' + index + '/allowed 需要完整结果数组，缺少依据时填 null。');
    const key = canonical(row.key);
    if (!groups.has(key))
      groups.set(key, {
        indices: [],
        missing: [],
        empty: [],
        unchecked: [],
        violations: [],
        inputs: new Set(),
        choices: new Set(),
        common: null,
      });
    const group = groups.get(key);
    group.indices.push(index);
    if (coverage) group.inputs.add(row.id);
    const measured = Object.hasOwn(row, 'chosen');
    const choice = measured ? canonical(row.chosen) : undefined;
    if (measured) group.choices.add(choice);
    else group.unchecked.push(index);
    if (row.allowed === null) {
      group.missing.push(index);
      continue;
    }
    const values = new Set(row.allowed.map(canonical));
    if (!values.size) group.empty.push(index);
    if (measured && !values.has(choice)) group.violations.push(index);
    if (group.common === null) group.common = values;
    else for (const value of group.common) if (!values.has(value)) group.common.delete(value);
  }
  const results = [];
  const counts = {};
  for (const g of groups.values()) {
    const distinct = coverage ? g.inputs.size : g.indices.length;
    const status = verdict(g, distinct);
    const { indices, missing, empty, violations, unchecked } = g;
    results.push({
      indices,
      status,
      common: g.common?.size ?? null,
      missing,
      empty,
      violations,
      unchecked,
      ...(coverage ? { distinct } : {}),
    });
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return {
    rows: rows.length,
    groups: results.length,
    counts,
    results,
    ...(coverage ? { coverage } : {}),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (process.argv.length !== 3) throw new Error('请指定一个 UTF-8 JSON 文件。');
    const audit = checkReduction(readCases(process.argv[2]));
    console.log(JSON.stringify(audit, null, 2));
    if (audit.coverage?.missing || audit.counts.compatible_on_sample !== audit.groups)
      process.exitCode = 1;
  } catch (error) {
    console.error(
      error instanceof InputError || (error.constructor === Error && !error.code)
        ? error.message
        : '样本不可读或 JSON 格式不正确。',
    );
    process.exitCode = 2;
  }
}
