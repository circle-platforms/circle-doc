import { readFileSync } from 'node:fs';

export class InputError extends Error {}

export function readCases(path) {
  if (!path) throw new InputError('Provide a readable UTF-8 JSON file path.');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
  let parsedKeys = 0;
  const result = JSON.parse(text, (_key, value, context) => {
    if (
      typeof value === 'number' &&
      (!Number.isSafeInteger(value) || context.source !== String(value))
    ) {
      throw new InputError('Numbers must be decimal safe integers. Encode exact identifiers, decimals, exponents, or signed zero as strings.');
    }
    if (value && typeof value === 'object' && !Array.isArray(value))
      parsedKeys += Object.keys(value).length;
    return value;
  });
  // In valid JSON each colon outside a string corresponds to exactly one object member.
  let sourceKeys = 0;
  for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"|:/gu)) if (token[0] === ':') sourceKeys++;
  if (sourceKeys !== parsedKeys) throw new InputError('Input contains duplicate JSON object keys; keep every object key unique.');
  return result;
}
