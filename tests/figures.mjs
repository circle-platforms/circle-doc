// Read the figures a Markdown page states by marker and by position, never by matching a sentence.
//
// A page marks what a test reads with an HTML comment. A renderer does not show it, and the bilingual check skips a
// line that holds nothing else:
//   <!--n:topic.name-->41,209   the figure that follows: digits (with thousands commas, a decimal part and a
//                               minus sign), a number word of the page's language, or a `code span`
//   <!--table:topic.name-->     the table that follows; a test reads its cells by row and column
//   <!--block:topic.name-->     the fenced block that follows
//   <!--list:topic.name-->      the list that follows, bulleted or numbered
//   <!--item:topic.name-->      written inside a bullet: that bullet with the lines indented under it
// The test of a topic names every marker of that topic on each page it covers and what each must read, so a marker
// nobody checks and a figure nobody marked are both refused. The words around a figure are free: rewording a
// sentence changes nothing here, and changing a figure fails until the pages follow.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

const MARK = /<!--(n|table|block|list|item):([A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9-]*)+)-->/g;
const NUMBER = /[−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/y;
// Number words up to twenty: the pages write counts up to ten in words and everything larger in digits, and a word
// outside this list fails loudly at its marker ("no figure follows") instead of being read as another number.
const WORDS = {
  en: Object.fromEntries(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'].map((word, index) => [word, index])),
  zh: { ...Object.fromEntries(['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'].map((word, index) => [word, index])), 两: 2 },
};
const LONGEST_FIRST = Object.keys(WORDS.zh).sort((a, b) => b.length - a.length);

const numberOf = (token) => Number(token.replaceAll(',', '').replace('−', '-'));
const withoutComments = (text) => text.replace(/<!--[\s\S]*?-->/g, '');
const shown = (value) => (typeof value === 'number' ? String(value) : JSON.stringify(value));

// The text of a page outside its fenced blocks, every line kept so that line numbers still count.
function outsideFences(text) {
  let fenced = false;
  return text
    .split('\n')
    .map((line) => {
      const fence = line.startsWith('```');
      if (fence) fenced = !fenced;
      return fenced || fence ? '' : line;
    })
    .join('\n');
}

// The figure that stands at `at`: a code span as its text, a number as a number, a number word as its number.
export function figureAt(text, at, language) {
  if (text[at] === '`') {
    const end = text.indexOf('`', at + 1);
    if (end < 0) throw new RangeError('a code span is not closed');
    return text.slice(at + 1, end);
  }
  NUMBER.lastIndex = at;
  const number = NUMBER.exec(text);
  if (number) return numberOf(number[0]);
  const word = language === 'zh' ? LONGEST_FIRST.find((candidate) => text.startsWith(candidate, at)) : /^[A-Za-z]+/.exec(text.slice(at))?.[0].toLowerCase();
  if (word !== undefined && Object.hasOwn(WORDS[language], word)) return WORDS[language][word];
  throw new RangeError(`no figure follows: ${JSON.stringify(text.slice(at, at + 20))}`);
}

// Every figure marked on a page, in the order of the page.
export function figuresIn(text, language) {
  const prose = outsideFences(text);
  return [...prose.matchAll(MARK)]
    .filter((match) => match[1] === 'n')
    .map((match) => {
      try {
        return { name: match[2], value: figureAt(prose, match.index + match[0].length, language) };
      } catch (error) {
        throw new RangeError(`${match[2]}: ${error.message}`);
      }
    });
}

// The names of one kind of marker on a page.
export const namesIn = (text, kind) => [...outsideFences(text).matchAll(MARK)].filter((match) => match[1] === kind).map((match) => match[2]);

function lineOf(lines, kind, name) {
  const marker = `<!--${kind}:${name}-->`;
  const at = lines.flatMap((line, index) => (line.includes(marker) ? [index] : []));
  if (at.length !== 1) throw new RangeError(`${marker} stands on ${at.length} lines, not one`);
  return at[0];
}

const cellsOf = (line) =>
  withoutComments(line)
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((cell) => cell.trim());

// The body rows of the table after a marker, as the text of their cells. The header and the rule under it are skipped.
export function tableIn(text, name) {
  const lines = text.split('\n');
  let at = lineOf(lines, 'table', name) + 1;
  while (lines[at]?.trim() === '') at++;
  const rows = [];
  for (; lines[at]?.startsWith('|'); at++) rows.push(lines[at]);
  if (rows.length < 2 || !/^\|[\s:|-]+\|$/.test(rows[1].trim())) throw new RangeError(`no table follows <!--table:${name}-->`);
  return rows.slice(2).map(cellsOf);
}

// What a cell states, in order: each code span as its text, each number outside a code span as a number.
export function tokensOf(cell) {
  const tokens = [];
  for (const match of withoutComments(cell).matchAll(/`([^`]*)`|([−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)/g)) tokens.push(match[1] !== undefined ? match[1] : numberOf(match[2]));
  return tokens;
}

// The text of the fenced block after a marker, without its fences.
export function blockIn(text, name) {
  const lines = text.split('\n');
  let at = lineOf(lines, 'block', name) + 1;
  while (lines[at]?.trim() === '') at++;
  if (!lines[at]?.startsWith('```')) throw new RangeError(`no fenced block follows <!--block:${name}-->`);
  const body = [];
  for (at++; at < lines.length && !lines[at].startsWith('```'); at++) body.push(lines[at]);
  return body.join('\n');
}

// The items of the list after a marker, with the lines indented under them.
const ITEM = /^(?:- |\d+\. )/;
export function listIn(text, name) {
  const lines = text.split('\n');
  let at = lineOf(lines, 'list', name) + 1;
  while (lines[at]?.trim() === '') at++;
  const body = [];
  for (; at < lines.length; at++) {
    const next = lines[at + 1] ?? '';
    const continues = ITEM.test(lines[at]) || lines[at].startsWith('  ') || (lines[at].trim() === '' && (ITEM.test(next) || next.startsWith('  ')));
    if (!continues) break;
    body.push(lines[at]);
  }
  return body.join('\n');
}
export const itemsIn = (list) => list.split('\n').filter((line) => ITEM.test(line)).length;

// The bullet that holds a marker, with the lines indented under it, up to the next bullet at the margin.
export function itemIn(text, name) {
  const lines = text.split('\n');
  const at = lineOf(lines, 'item', name);
  if (!lines[at].startsWith('- ')) throw new RangeError(`<!--item:${name}--> is not inside a bullet`);
  let end = at + 1;
  while (end < lines.length && !lines[end].startsWith('- ') && !/^#{1,6}\s/.test(lines[end])) end++;
  return lines.slice(at, end).join('\n').trim();
}

export const codeSpans = (text) => [...text.matchAll(/`([^`]*)`/g)].map((match) => match[1]);
export const linkTargets = (text) => [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]);

const READERS = { tables: tableIn, blocks: blockIn, lists: listIn, items: itemIn };
const KIND = { tables: 'table', blocks: 'block', lists: 'list', items: 'item' };

function figureProblems(file, text, language, topic, figures) {
  const own = (name) => name.startsWith(`${topic}.`);
  let found;
  try {
    found = figuresIn(text, language).filter((figure) => own(figure.name));
  } catch (error) {
    return [`${file}: ${error.message}`];
  }
  const named = Object.keys(figures).map((name) => `${topic}.${name}`);
  const marked = new Set(found.map((figure) => figure.name));
  return [
    ...named.filter((name) => !marked.has(name)).map((name) => `${file} marks no figure ${name}`),
    ...[...marked].filter((name) => !named.includes(name)).map((name) => `${file} marks ${name}, which ${topic} does not name`),
    ...found.filter((figure) => named.includes(figure.name) && figure.value !== figures[figure.name.slice(topic.length + 1)]).map((figure) => `${file} says ${shown(figure.value)} for ${figure.name}; the scripts recompute ${shown(figures[figure.name.slice(topic.length + 1)])}`),
  ];
}

function tableProblems(file, topic, name, actual, rows) {
  const where = `${file} ${topic}.${name}`;
  const wanted = Array.isArray(rows) ? rows : rows.rows;
  const problems = [];
  if (actual.length !== wanted.length) problems.push(`${where} has ${actual.length} rows; the scripts recompute ${wanted.length}`);
  for (const [column, labels] of Object.entries(Array.isArray(rows) ? {} : rows.classes ?? {})) {
    const texts = actual.map((row) => row[column]);
    for (let first = 0; first < texts.length; first++)
      for (let second = first + 1; second < texts.length; second++)
        if ((texts[first] === texts[second]) !== (labels[first] === labels[second])) problems.push(`${where} column ${Number(column) + 1}: rows ${first + 1} and ${second + 1} ${texts[first] === texts[second] ? 'say the same' : 'differ'}, the scripts recompute the opposite`);
  }
  wanted.forEach((row, index) => {
    if (row === null || actual[index] === undefined) return;
    if (row.length !== actual[index].length) return problems.push(`${where} row ${index + 1} has ${actual[index].length} cells; the scripts recompute ${row.length}`);
    row.forEach((cell, column) => {
      if (cell === null) return;
      const expected = Array.isArray(cell) ? cell : [cell];
      const tokens = tokensOf(actual[index][column]);
      if (!isDeepStrictEqual(tokens, expected)) problems.push(`${where} row ${index + 1} column ${column + 1} says ${shown(tokens)}; the scripts recompute ${shown(expected)}`);
    });
  });
  return problems;
}

// What one page of one language says about a topic, against what the test says it must.
function pageProblems(file, text, language, topic, want, given) {
  const problems = figureProblems(file, text, language, topic, Object.fromEntries(Object.entries(want.figures ?? {}).map(([name, value]) => [name, given(value)])));
  for (const [key, kind] of Object.entries(KIND)) {
    const named = Object.keys(want[key] ?? {}).map((name) => `${topic}.${name}`);
    const marked = [...new Set(namesIn(text, kind).filter((name) => name.startsWith(`${topic}.`)))];
    for (const name of named.filter((name) => !marked.includes(name))) problems.push(`${file} has no <!--${kind}:${name}-->`);
    for (const name of marked.filter((name) => !named.includes(name))) problems.push(`${file} marks ${kind} ${name}, which ${topic} does not name`);
    for (const [name, expected] of Object.entries(want[key] ?? {})) {
      if (!marked.includes(`${topic}.${name}`)) continue;
      try {
        const actual = READERS[key](text, `${topic}.${name}`);
        if (key === 'tables') problems.push(...tableProblems(file, topic, name, actual, given(expected)));
        else problems.push(...expected(actual, language).map((problem) => `${file} ${topic}.${name}: ${problem}`));
      } catch (error) {
        problems.push(`${file}: ${error.message}`);
      }
    }
  }
  return problems;
}

// Hold the pages of one topic to what the scripts recompute. `pages` are the English paths that can carry markers of
// the topic; each is read in both languages, the Chinese one at the same name with a .zh.md suffix. `spec` says, per
// page, what the topic marks there and what each marker must read:
//   figures: { name: value | (language, readPage) => value }   each <!--n:topic.name--> must read the value
//   tables:  { name: rows | { rows, classes } }   rows[i] is null (skip the row) or one entry per cell: null, a number,
//            a string or a list of them. classes { column: [label per row] } holds the cells of a column to be equal
//            exactly when their labels are, whatever words the cells use.
//   blocks, lists, items: { name: (text, language) => problems }   the test reads the fenced block, the list or the
//            bullet itself and returns what it finds wrong
// Everything the topic marks on a page must be named, and everything named must be there in both languages.
export function pagesChecker({ read, pages }) {
  const fileOf = (path, language) => (language === 'zh' ? path.replace(/\.md$/, '.zh.md') : path);
  return function check(topic, spec) {
    const problems = Object.keys(spec).filter((path) => !pages.includes(path)).map((path) => `${path} is not one of the pages of this check`);
    for (const path of pages)
      for (const language of ['en', 'zh']) {
        const file = fileOf(path, language);
        const given = (value) => (typeof value === 'function' ? value(language, (other) => read(fileOf(other, language))) : value);
        problems.push(...pageProblems(file, read(file), language, topic, spec[path] ?? {}, given));
      }
    assert.deepEqual(problems, []);
  };
}
