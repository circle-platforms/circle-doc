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

export function checkReduction(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error('需要非空的样本数组。');
  const groups = new Map();
  for (const [index, row] of rows.entries()) {
    if (row === null || typeof row !== 'object' || !Object.hasOwn(row, 'key') || row.key === null) {
      throw new Error('/' + index + '/key 应列出作决定时已知的字段。');
    }
    if (row.allowed !== null && !Array.isArray(row.allowed)) {
      throw new Error('/' + index + '/allowed 需要完整结果数组，缺少依据时填 null。');
    }
    const key = canonical(row.key);
    if (!groups.has(key))
      groups.set(key, { indices: [], missing: [], empty: [], choices: new Set(), common: null });
    const group = groups.get(key);
    group.indices.push(index);
    if (Object.hasOwn(row, 'chosen')) group.choices.add(canonical(row.chosen));
    if (row.allowed === null) {
      group.missing.push(index);
      continue;
    }
    const values = new Set(row.allowed.map(canonical));
    if (!values.size) group.empty.push(index);
    if (group.common === null) group.common = values;
    else for (const value of group.common) if (!values.has(value)) group.common.delete(value);
  }

  const results = [];
  for (const { indices, missing, empty, choices, common } of groups.values()) {
    const repeated = indices.length > 1;
    const status = empty.length
      ? 'no_legal_output'
      : common?.size === 0
        ? 'conflict'
        : missing.length
          ? 'unknown'
          : choices.size > 1
            ? 'inconsistent_choice'
            : choices.size === 1 && !common.has(choices.values().next().value)
              ? 'choice_outside_intersection'
              : !repeated
                ? 'single_observation'
                : choices.size === 0 || indices.some((i) => !Object.hasOwn(rows[i], 'chosen'))
                  ? 'choice_unchecked'
                  : 'compatible_on_sample';
    results.push({ indices, status, common: common?.size ?? null, missing, empty });
  }
  const counts = {};
  for (const group of results) counts[group.status] = (counts[group.status] ?? 0) + 1;
  return { rows: rows.length, groups: results.length, counts, results };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (process.argv.length !== 3) throw new Error('请指定一个 UTF-8 JSON 文件。');
    const audit = checkReduction(readCases(process.argv[2]));
    console.log(JSON.stringify(audit, null, 2));
    if (audit.counts.compatible_on_sample !== audit.groups) process.exitCode = 1;
  } catch (error) {
    console.error(
      error instanceof InputError || (error.constructor === Error && !error.code)
        ? error.message
        : '样本不可读或 JSON 格式不正确。',
    );
    process.exitCode = 2;
  }
}
