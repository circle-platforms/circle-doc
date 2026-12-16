// Repository rules for the Markdown set: every relative link and heading anchor resolves, the skill
// stays usable once its directory is installed on its own, and no address or local path leaves the
// documentation ranges. Run with `node --test ".github/checks/*.test.mjs"`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);
const markdown = tracked.filter((path) => path.endsWith('.md'));

// GitHub's heading ids: lower case, punctuation removed, each space a hyphen, repeats numbered.
function anchors(text) {
  const seen = new Map();
  const ids = new Set();
  for (const line of text.split('\n')) {
    const match = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const base = match[1]
      .replace(/`/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
      .replace(/ /g, '-');
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    ids.add(count ? `${base}-${count}` : base);
  }
  return ids;
}

function links(text) {
  const out = [];
  const prose = text.replace(/```[\s\S]*?```/g, '');
  for (const match of prose.matchAll(/\]\(([^)\s]+)\)/g)) out.push(match[1]);
  return out;
}

test('relative links and anchors resolve', () => {
  const broken = [];
  for (const file of markdown) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const link of links(text)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
      const [path, anchor] = link.split('#');
      const target = path ? normalize(join(dirname(file), decodeURI(path))) : file;
      if (!existsSync(join(root, target))) {
        broken.push(`${file}: ${link}`);
        continue;
      }
      if (anchor && target.endsWith('.md') && !anchors(readFileSync(join(root, target), 'utf8')).has(decodeURIComponent(anchor)))
        broken.push(`${file}: ${link} (no such heading)`);
    }
  }
  assert.deepEqual(broken, []);
});

test('the skill links only to files inside its own directory', () => {
  const skill = 'skills/parameter-binding';
  const outside = [];
  for (const file of tracked.filter((path) => path.startsWith(skill + '/') && path.endsWith('.md'))) {
    for (const link of links(readFileSync(join(root, file), 'utf8'))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(link) || link.startsWith('#')) continue;
      const target = normalize(join(dirname(file), link.split('#')[0]));
      if (relative(skill, target).startsWith('..')) outside.push(`${file}: ${link}`);
    }
  }
  assert.deepEqual(outside, []);
});

test('addresses stay in the documentation ranges and no local path is committed', () => {
  const found = [];
  const documentation = /^(192\.0\.2|198\.51\.100|203\.0\.113)\./;
  for (const file of tracked) {
    if (statSync(join(root, file)).size > 2_000_000) continue;
    const text = readFileSync(join(root, file), 'utf8');
    for (const match of text.matchAll(/(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?![\d.])/g))
      if (!documentation.test(match[1])) found.push(`${file}: ${match[1]}`);
    for (const match of text.matchAll(/(?:\/Users\/|\/home\/|[A-Z]:\\Users\\)[^\s"')]+/g))
      found.push(`${file}: ${match[0]}`);
  }
  assert.deepEqual(found, []);
});

