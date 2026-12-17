// Four ways to move a value from the author's environment to the test bed, each a model of a class
// of implementation, small enough to enumerate. None is copied from a product.
//
// A document is a list of fields; a field is a list of segments; a segment is literal text or an
// occurrence { use, text }: the author's value at one use point. The requirement gives, for each
// use point, the value the compiled artifact must carry there.

// An IPv4-looking token that is not part of a longer address-like word.
export const ADDRESS = /(?<![0-9A-Za-z.])\d{1,3}(?:\.\d{1,3}){3}(?![0-9A-Za-z]|\.\d)/g;

export const flatten = (document) =>
  document.map((field) => field.map((segment) => (typeof segment === 'string' ? segment : segment.text)).join(''));

// The reference: each occurrence gets the value required at its own use point.
export function byPosition(document, required) {
  return document.map((field) =>
    field.map((segment) => (typeof segment === 'string' ? segment : (required[segment.use] ?? segment.text))).join(''),
  );
}

// One value map for the whole document, applied to occurrences. Same author value, same result.
export function byValue(document, map) {
  return document.map((field) =>
    field.map((segment) => (typeof segment === 'string' ? segment : (map.get(segment.text) ?? segment.text))).join(''),
  );
}

// The same value map applied to the rendered text, to whole address tokens only.
export function byToken(document, map) {
  return flatten(document).map((text) => text.replace(ADDRESS, (token) => map.get(token) ?? token));
}

// The same value map applied to the rendered text as plain search and replace, entry by entry.
export function bySubstring(document, map) {
  return flatten(document).map((text) => {
    for (const [from, to] of map) text = text.replaceAll(from, to);
    return text;
  });
}

// The value map a value-level method would be given: for every author value some use point must
// change, the value required there. conflict lists the author values whose use points need two
// different results, where no single map entry can be right.
export function valueMap(document, required) {
  const wanted = new Map();
  for (const field of document)
    for (const segment of field) {
      if (typeof segment === 'string') continue;
      const value = required[segment.use] ?? segment.text;
      wanted.set(segment.text, (wanted.get(segment.text) ?? new Set()).add(value));
    }
  const map = new Map();
  const conflict = [];
  for (const [from, values] of wanted) {
    if (values.size > 1) conflict.push(from);
    const to = [...values].find((value) => value !== from);
    if (to !== undefined) map.set(from, to);
  }
  return { map, conflict };
}

// Words of the set that occur inside another word of the set. Plain search and replace is exact on
// every text over a token set only when this list is empty (the set is an infix code).
export function infixPairs(words) {
  const out = [];
  for (const inner of words) for (const outer of words) if (inner !== outer && outer.includes(inner)) out.push([inner, outer]);
  return out;
}

export const isIpv4 = (text) =>
  /^\d{1,3}(?:\.\d{1,3}){3}$/.test(text) && text.split('.').every((part) => (part === '0' || !part.startsWith('0')) && Number(part) <= 255);
