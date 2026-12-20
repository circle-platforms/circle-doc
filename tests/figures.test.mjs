import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockIn, figuresIn, itemIn, listIn, pagesChecker, tableIn, tokensOf } from './figures.mjs';

const english = [
  '# A page',
  '',
  'There are <!--n:demo.pairs-->41,209 pairs, <!--n:demo.share-->0.486 of them, <!--n:demo.lower-->−0.052 below, and <!--n:demo.kinds-->Nine kinds in the <!--n:demo.revision-->`39fff84` revision.',
  '',
  '## Seven sections',
  '',
  '<!--table:demo.sizes-->',
  '|Kind|Size|Cost|',
  '|---|---:|---:|',
  '|`a/none`|<!--n:demo.first-->8|3.20 USD / 7.70 USD|',
  '|Another|1,080|—|',
  '',
  '<!--list:demo.files-->',
  '- `one.mjs` and `two.mjs`',
  '- `three.mjs`',
  '',
  '<!--block:demo.case-->',
  '```text',
  'step 1',
  '```',
  '',
  '- <!--item:demo.entry-->2026-12-20 an entry',
  '  continued under it',
  '- another entry',
  '',
  '```sh',
  '<!--n:demo.inside-->999',
  '```',
].join('\n');
// The Chinese page says the same figures in other words.
const chinese = english.replace('There are', '共有').replace('Nine kinds', '九类').replace('Seven sections', '七节').replace(' pairs, ', ' 对，');

test('a figure is read where its marker stands: digits, number words and code spans', () => {
  assert.deepEqual(figuresIn(english, 'en'), [
    { name: 'demo.pairs', value: 41209 },
    { name: 'demo.share', value: 0.486 },
    { name: 'demo.lower', value: -0.052 },
    { name: 'demo.kinds', value: 9 },
    { name: 'demo.revision', value: '39fff84' },
    { name: 'demo.first', value: 8 },
  ]);
  assert.deepEqual(figuresIn(chinese, 'zh').map((figure) => figure.value), [41209, 0.486, -0.052, 9, '39fff84', 8]);
  assert.deepEqual(figuresIn('<!--n:a.b-->十二 <!--n:a.c-->两 <!--n:a.d-->七 <!--n:a.e-->二十', 'zh').map((figure) => figure.value), [12, 2, 7, 20]);
  assert.throws(() => figuresIn('<!--n:a.b-->not a figure', 'en'), /a\.b: no figure follows/);
});

test('a table is read by row and column; a block, a list and an item by their marker', () => {
  assert.deepEqual(tableIn(english, 'demo.sizes'), [['`a/none`', '8', '3.20 USD / 7.70 USD'], ['Another', '1,080', '—']]);
  assert.deepEqual(tokensOf('`a/none` 3.20 USD / 7.70 USD <!--n:x.y-->4'), ['a/none', 3.2, 7.7, 4]);
  assert.equal(blockIn(english, 'demo.case'), 'step 1');
  assert.equal(listIn(english, 'demo.files'), '- `one.mjs` and `two.mjs`\n- `three.mjs`');
  assert.equal(itemIn(english, 'demo.entry'), '- <!--item:demo.entry-->2026-12-20 an entry\n  continued under it');
  assert.throws(() => tableIn(english, 'demo.missing'), /stands on 0 lines/);
});

test('the checker names a wrong figure, a missing marker, an unnamed marker, a wrong cell and a wrong row count', () => {
  const pages = new Map([['page.md', english], ['page.zh.md', chinese]]);
  const check = pagesChecker({ read: (path) => pages.get(path), pages: ['page.md'] });
  const spec = () => ({
    'page.md': {
      figures: { pairs: 41209, share: 0.486, lower: -0.052, kinds: 9, revision: '39fff84', first: 8 },
      tables: { sizes: { rows: [['a/none', 8, [3.2, 7.7]], [null, 1080, null]], classes: { 2: ['priced', 'unpriced'] } } },
      blocks: { case: (body) => (body === 'step 1' ? [] : ['is not step 1']) },
      lists: { files: (text) => (text.includes('three.mjs') ? [] : ['three.mjs is not listed']) },
      items: { entry: (text) => (text.includes('continued') ? [] : ['the indented line is missing']) },
    },
  });
  check('demo', spec());
  const changed = (change) => {
    const copy = spec();
    change(copy['page.md']);
    return copy;
  };
  assert.throws(() => check('demo', changed((page) => (page.figures.pairs = 41210))), /page\.md says 41209 for demo\.pairs; the scripts recompute 41210/);
  assert.throws(() => check('demo', changed((page) => delete page.figures.pairs)), /marks demo\.pairs, which demo does not name/);
  assert.throws(() => check('demo', changed((page) => page.tables.sizes.rows.push(null))), /page\.md demo\.sizes has 2 rows; the scripts recompute 3/);
  assert.throws(() => check('demo', changed((page) => (page.tables.sizes.classes[2] = ['same', 'same']))), /page\.md demo\.sizes column 3: rows 1 and 2 differ, the scripts recompute the opposite/);
  pages.set('page.zh.md', chinese.replace('<!--n:demo.pairs-->41,209', '41,209'));
  assert.throws(() => check('demo', spec()), /page\.zh\.md marks no figure demo\.pairs/);
  pages.set('page.zh.md', chinese.replace('1,080', '1,081'));
  assert.throws(() => check('demo', spec()), /page\.zh\.md demo\.sizes row 2 column 2 says \[1081\]; the scripts recompute \[1080\]/);
  pages.set('page.zh.md', chinese);
  // The markers of another topic are not this topic's business.
  check('other', { 'page.md': {} });
});
