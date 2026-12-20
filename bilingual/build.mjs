// Build the parallel Chinese–English pages of the skill in bilingual/ from each source page and its translation,
// and hold every Chinese sibling (*.zh.md) of the documentation to its English page.
//   node bilingual/build.mjs                    write every page
//   node bilingual/build.mjs --check            exit 1 if a page is stale, a translation no longer fits its source,
//                                               or a Chinese sibling no longer follows its English page
//   node bilingual/build.mjs --outline <page>   list the source blocks that the translation of <page> must follow
// A translation is written block for block: its n-th block (heading, paragraph, list, table, quote or fence)
// renders the n-th block of the source. A pair is refused when the two sides differ in the number or kind of
// blocks, in a table's shape, in a list's length, in the numbers a block contains or in the places it links to,
// and when a command, a data sample or a formula is not copied exactly (the words of a command's <placeholder>
// and of a formula's \text{} may be translated). A count therefore cannot change on one side only. The checks
// compare structure and numbers; they cannot tell whether a translation is faithful.
// Standard library only. Nothing here calls a model or a network service.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const folder = 'bilingual';

// Each page pairs one source with one translation kept next to the generated page. The study pages are not here:
// each has a Chinese sibling at its own path, and the sibling check below holds those.
export const pages = [
  { page: 'skill', source: 'skills/parameter-binding/SKILL.md', translation: 'skill.zh-CN.md' },
  { page: 'skill-changes', source: 'skills/parameter-binding/references/changes.md', translation: 'skill-changes.zh-CN.md' },
  { page: 'skill-design', source: 'skills/parameter-binding/references/design.md', translation: 'skill-design.zh-CN.md' },
  { page: 'skill-replay', source: 'skills/parameter-binding/references/replay.md', translation: 'skill-replay.zh-CN.md' },
  { page: 'skill-writing', source: 'skills/parameter-binding/references/writing.md', translation: 'skill-writing.zh-CN.md' },
];

const fromRepository = (path) => readFileSync(join(root, path), 'utf8');

const kindOf = (line) =>
  /^#{1,6}\s/.test(line) ? 'heading' : line.startsWith('|') ? 'table' : /^(-|\d+\.)\s/.test(line) ? 'list' : line.startsWith('>') ? 'quote' : 'text';

// Split Markdown into blocks. A fence or a display formula is one block whatever it contains. Front matter is
// shown after the title as a fenced block, so the page that quotes a skill is not itself read as a skill.
export function blocks(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let front = null;
  let index = 0;
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1);
    if (end < 0) throw new Error('front matter is not closed');
    front = { kind: 'frontmatter', text: ['```yaml', ...lines.slice(1, end), '```'].join('\n') };
    index = end + 1;
  }
  let open = null;
  const close = () => {
    if (open) out.push({ kind: open.kind, text: open.lines.join('\n') });
    open = null;
  };
  for (; index < lines.length; index++) {
    const line = lines[index];
    const mark = line.startsWith('```') ? '```' : line.trim() === '$$' ? '$$' : null;
    if (mark) {
      close();
      const body = [line];
      while (++index < lines.length) {
        body.push(lines[index]);
        if (lines[index].trim() === mark) break;
      }
      if (index === lines.length) throw new Error('a fence is not closed');
      out.push({ kind: mark === '$$' ? 'math' : 'code', text: body.join('\n') });
    } else if (!line.trim()) close();
    else if (/^<!--.*-->$/.test(line.trim()) && !open) continue;
    else {
      open ??= { kind: kindOf(line), lines: [] };
      open.lines.push(line);
    }
  }
  close();
  if (front) out.splice(out[0]?.kind === 'heading' ? 1 : 0, 0, front);
  return out;
}

const heading = (text) => /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(text);
const rows = (text) => text.split('\n').map((line) => line.split(/(?<!\\)\|/).length);
const items = (text) => text.split('\n').filter((line) => /^(-|\d+\.)\s/.test(line)).length;
const label = (block, i) => `block ${i + 1} (${block.kind}: ${block.text.split('\n')[0].slice(0, 40)})`;
// A diagram carries prose in its labels, so it is the one kind of fence a translation may reword. A page of the
// documentation may also reword an annotated text sample, whose numbers are still compared.
const diagram = (block) => block.kind === 'code' && block.text.startsWith('```mermaid');
const sample = (block) => diagram(block) || (block.kind === 'code' && block.text.startsWith('```text'));
// A command is copied exactly. The words of its <placeholder> and of a formula's \text{} belong to the language.
const unworded = (text) => text.replace(/\\text\{[^}]*\}/g, '\\text{}').replace(/<[^<>\n]*>/g, '<>');
const verbatim = (block) => block.kind === 'code' || block.kind === 'math' || block.kind === 'frontmatter';
const targets = (text) => [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]).sort();
// Digits are compared as written, once link targets are set aside. Headings are left out: one side may count
// its sections in words.
export const numbers = (text) =>
  (text.replace(/\]\([^)\s]+\)/g, ']').match(/\d{1,3}(?:,\d{3})+(?![\d,])|\d+(?:\.\d+)?/g) ?? [])
    .map((n) => n.replace(/,/g, ''))
    .sort();

// GitHub's heading ids, as .github/checks/docs.test.mjs computes them.
function ids(headings) {
  const seen = new Map();
  return headings.map((text) => {
    const base = text.replace(/`/g, '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  });
}

// Compare a source and its translation block by block. Returns the problems found; an empty list means the
// two can be merged. `rewordable` says which fences the translation may reword, `names` how the two are called.
export function compare(source, translation, { rewordable = diagram, names = ['the source', 'the translation'] } = {}) {
  const problems = [];
  if (source.length !== translation.length) {
    const first = source.findIndex((block, i) => block.kind !== translation[i]?.kind && !(block.kind === 'frontmatter' && translation[i]?.kind === 'text'));
    problems.push(`${names[0]} has ${source.length} blocks and ${names[1]} ${translation.length}; they first differ in kind at block ${first < 0 ? Math.min(source.length, translation.length) + 1 : first + 1}`);
    return problems;
  }
  source.forEach((block, i) => {
    const other = translation[i];
    const at = label(block, i);
    if (block.kind === 'frontmatter') {
      if (other.kind !== 'text') problems.push(`${at}: the translation of the front matter is a paragraph`);
    } else if (block.kind !== other.kind) problems.push(`${at}: the translation is a ${other.kind}`);
    else if (block.kind === 'heading' && heading(block.text)[1] !== heading(other.text)[1]) problems.push(`${at}: the heading level differs`);
    else if (block.kind === 'table' && rows(block.text).join() !== rows(other.text).join()) problems.push(`${at}: the table has another shape`);
    else if (block.kind === 'list' && items(block.text) !== items(other.text)) problems.push(`${at}: the list has another number of items`);
    else if (block.kind === 'math' && unworded(block.text) !== unworded(other.text)) problems.push(`${at}: a formula is copied, not translated`);
    else if (block.kind === 'code' && !rewordable(block) && unworded(block.text) !== unworded(other.text)) problems.push(`${at}: a code block is copied, not translated`);
    if (block.kind !== 'heading' && numbers(block.text).join() !== numbers(other.text).join())
      problems.push(`${at}: the numbers differ, source [${numbers(block.text).join(' ')}] translation [${numbers(other.text).join(' ')}]`);
  });
  return problems;
}

function load(table, read) {
  return table.map((entry) => {
    const empty = { ...entry, blocks: [], rendered: [], anchors: new Map() };
    let source;
    let translation;
    try {
      source = blocks(read(entry.source));
      translation = blocks(read(posix.join(folder, entry.translation)));
    } catch (error) {
      return { ...empty, problems: [`${entry.page}: ${error.message}`] };
    }
    const problems = compare(source, translation).map((problem) => `${entry.page}: ${problem}`);
    // The ids of the source headings, and of the joined headings that stand in their place on the parallel page.
    const titles = source.flatMap((block, i) => (block.kind === 'heading' ? [[heading(block.text)[2], translation[i]?.kind === 'heading' ? heading(translation[i].text)[2] : undefined]] : []));
    const from = ids(titles.map(([own]) => own));
    const to = ids(titles.map(([own, other]) => (other && other !== own ? `${own} / ${other}` : own)));
    return { ...empty, blocks: source, rendered: translation, problems, anchors: new Map(from.map((id, i) => [id, to[i]])) };
  });
}

// A relative link in a source is written from the source's own folder. On the parallel page it leads to the
// parallel page of its target when there is one, and to the original file otherwise.
function relink(text, entry, all) {
  return text.replace(/\]\(([^)\s]+)\)/g, (whole, link) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return whole;
    const [path, anchor] = link.split('#');
    const target = path ? posix.normalize(posix.join(posix.dirname(entry.source), decodeURI(path))) : entry.source;
    const hit = all.find((other) => other.source === target);
    if (!hit) return `](${posix.relative(folder, target)}${anchor ? '#' + anchor : ''})`;
    const id = anchor ? hit.anchors.get(decodeURIComponent(anchor)) : undefined;
    if (anchor && !id) throw new Error(`${entry.source} links to a heading ${hit.source} does not have: ${anchor}`);
    return `](${hit.page}.md${id ? '#' + id : ''})`;
  });
}

// A translation writes its links as they stand on the parallel page. Each of its blocks must lead to the same
// places as the source block does once the source's links are rewritten.
function linkProblems(entry, all) {
  const problems = [];
  entry.blocks.forEach((block, i) => {
    if (verbatim(block)) return;
    try {
      const own = targets(relink(block.text, entry, all)).join(' ');
      const other = targets(entry.rendered[i].text).join(' ');
      if (own !== other) problems.push(`${entry.page}: ${label(block, i)}: the links differ, source [${own}] translation [${other}]`);
    } catch (error) {
      problems.push(`${entry.page}: ${label(block, i)}: ${error.message}`);
    }
  });
  return problems;
}

export function render(entry, all) {
  const out = [`<!-- Generated by ${folder}/build.mjs from ${entry.source} and ${folder}/${entry.translation}. Edit those two files, then run \`node ${folder}/build.mjs\`. -->`];
  const original = posix.relative(folder, entry.source);
  entry.blocks.forEach((block, i) => {
    const other = entry.rendered[i];
    const own = verbatim(block) ? block.text : relink(block.text, entry, all);
    if (block.kind === 'heading') {
      const [, level, title] = heading(own);
      const second = heading(other.text)[2];
      out.push(second === title ? `${level} ${title}` : `${level} ${title} / ${second}`);
      if (i === 0)
        out.push(
          `> 中英对照版，由 \`${folder}/build.mjs\` 从[原文](${original})和[译文](${entry.translation})逐块合成。两种文字有出入时以原文为准。\n>\n` +
            `> Parallel edition, merged block by block by \`${folder}/build.mjs\` from the [source](${original}) and its [translation](${entry.translation}). Where the two differ, the source is authoritative.`,
        );
    } else if (own === other.text) out.push(own);
    // Two lists in a row would otherwise be read as one.
    else out.push(own, ...(block.kind === 'list' ? ['<!-- -->'] : []), other.text);
  });
  return out.join('\n\n') + '\n';
}

// The Chinese sibling of a page of the documentation has the same name with a .zh.md suffix, and it follows its
// English page block for block as a translation does. Where the page links to another page, the sibling links to
// that page's own sibling, so links are compared by the page they lead to and not by the language it is in.
const linkedPages = (text) => targets(text).map((link) => link.split('#')[0].replace(/\.zh\.md$/, '.md')).sort().join(' ');

export const siblingPairs = (files) =>
  files.filter((path) => path.endsWith('.zh.md') && files.includes(path.replace(/\.zh\.md$/, '.md'))).map((chinese) => [chinese.replace(/\.zh\.md$/, '.md'), chinese]);

// Compare each English page with its Chinese sibling and return the problems found, each named by the sibling.
export function siblingProblems(pairs, read) {
  return pairs.flatMap(([english, chinese]) => {
    let page;
    let sibling;
    try {
      page = blocks(read(english));
      sibling = blocks(read(chinese));
    } catch (error) {
      return [`${chinese}: ${error.message}`];
    }
    const problems = compare(page, sibling, { rewordable: sample, names: [english, chinese] });
    if (!problems.length)
      page.forEach((block, i) => {
        if (!verbatim(block) && linkedPages(block.text) !== linkedPages(sibling[i].text))
          problems.push(`${label(block, i)}: the links differ, ${english} [${linkedPages(block.text)}] and ${chinese} [${linkedPages(sibling[i].text)}]`);
      });
    return problems.map((problem) => `${chinese}: ${problem}`);
  });
}

const tracked = () => execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);

// Check every pair and merge it. `table` and `read` default to the pages above and the files of this
// repository; a test passes its own to run the same steps on synthetic pages.
export function build(table = pages, read = fromRepository) {
  const all = load(table, read);
  const problems = all.flatMap((entry) => entry.problems);
  if (!problems.length) problems.push(...all.flatMap((entry) => linkProblems(entry, all)));
  const files = new Map();
  if (!problems.length) for (const entry of all) files.set(posix.join(folder, entry.page + '.md'), render(entry, all));
  return { problems, files };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, name] = process.argv.slice(2);
  if (mode === '--outline') {
    const entry = pages.find((candidate) => candidate.page === name);
    if (!entry) {
      console.error(`usage: node ${folder}/build.mjs --outline <${pages.map((candidate) => candidate.page).join('|')}>`);
      process.exit(2);
    }
    blocks(fromRepository(entry.source)).forEach((block, i) => console.log(`${String(i + 1).padStart(3)} ${block.kind.padEnd(11)} ${block.text.split('\n')[0].slice(0, 70)}`));
  } else if (mode && mode !== '--check') {
    console.error(`usage: node ${folder}/build.mjs [--check | --outline <page>]`);
    process.exit(2);
  } else {
    const { problems, files } = build();
    problems.push(...siblingProblems(siblingPairs(tracked()), fromRepository));
    for (const [path, content] of files) {
      if (mode !== '--check') writeFileSync(join(root, path), content);
      else if (content !== (() => { try { return fromRepository(path); } catch { return null; } })()) problems.push(`${path} is stale: run node ${folder}/build.mjs`);
    }
    for (const problem of problems) console.error(problem);
    if (problems.length) process.exitCode = 1;
    else console.log(`${files.size} parallel pages ${mode === '--check' ? 'are up to date' : 'written'}, and every Chinese sibling follows its English page.`);
  }
}
