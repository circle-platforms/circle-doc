import { readFileSync } from 'node:fs';

export class InputError extends Error {}

export function readCases(path) {
  if (!path) throw new InputError('请指定一个可读取的 UTF-8 JSON 文件。');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
  let parsedKeys = 0;
  const result = JSON.parse(text, (_key, value, context) => {
    if (
      typeof value === 'number' &&
      (!Number.isSafeInteger(value) || context.source !== String(value))
    ) {
      throw new InputError('数值只接受十进制安全整数。精确编号、小数、指数或带符号的零请写成字符串。');
    }
    if (value && typeof value === 'object' && !Array.isArray(value))
      parsedKeys += Object.keys(value).length;
    return value;
  });
  // In valid JSON each colon outside a string corresponds to exactly one object member.
  let sourceKeys = 0;
  for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"|:/gu)) if (token[0] === ':') sourceKeys++;
  if (sourceKeys !== parsedKeys) throw new InputError('样本包含重复的 JSON 字段，请保留唯一的字段名。');
  return result;
}
