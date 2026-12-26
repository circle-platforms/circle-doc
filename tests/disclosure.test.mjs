// engineering/disclosure.md quotes counts in English and in Chinese. Each topic below names every figure its markers
// carry (tests/figures.mjs) and holds both pages to engineering/disclosure.json and to what engineering/disclosure.mjs
// derives from it. The words around a figure are free.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MEASURES, derive, recorded } from '../engineering/disclosure.mjs';
import { linkTargets, pagesChecker } from './figures.mjs';

const PAGE = 'engineering/disclosure.md';
const PAGES = [PAGE, PAGE.replace(/\.md$/, '.zh.md')];
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const check = pagesChecker({ read, pages: [PAGE] });

const { model, asOf, thought, trial, reading, audits, confusions } = recorded;
const derived = derive(recorded);
const { totals } = derived.trial;
const causes = confusions.projectTexts;
// A cell of words: the empty list refuses a number there, where null would let one pass unread.
const words = [];

const topics = {
  thought: { figures: { characters: thought.characters, tokens: thought.nextRequestLongerByTokens } },
  trial: {
    figures: {
      tasks: trial.tasks.length,
      runs: trial.runsPerArm,
      passed: trial.passedFormCheck,
      lower: derived.trial.lowerOnEveryMeasure,
      measures: MEASURES.length,
      secondNotSentBack: trial.secondRoundMinutes.notSentBack,
      secondSentBack: trial.secondRoundMinutes.sentBack,
      secondLess: derived.trial.secondRound.lessPercent,
      secondSlower: trial.secondRoundMinutes.slowerTasks,
      secondRestNotSentBack: trial.secondRoundMinutes.withoutLongest.notSentBack,
      secondRestSentBack: trial.secondRoundMinutes.withoutLongest.sentBack,
      blindRounds: trial.blindReview.rounds,
      blindPairs: derived.trial.blindPairs,
      notSentBackPreferred: trial.blindReview.notSentBackPreferred,
      sentBackPreferred: trial.blindReview.sentBackPreferred,
      blindSame: trial.blindReview.same,
    },
    tables: {
      arms: [
        ...trial.tasks.map((task) => [words, ...MEASURES.map((measure) => [task.notSentBack[measure], task.sentBack[measure]])]),
        [words, ...MEASURES.map((measure) => [totals[measure].notSentBack, totals[measure].sentBack])],
        [words, ...MEASURES.map((measure) => totals[measure].lessPercent)],
      ],
    },
  },
  reading: {
    figures: {
      characters: reading.charactersAbout,
      requirements: reading.requirements,
      command: reading.commandMaterial.charactersOnAverage,
      used: reading.commandMaterial.usedPercent,
      tasks: reading.briefLengthAndThinking.tasks,
      correlation: reading.briefLengthAndThinking.correlation,
    },
  },
  audits: {
    figures: {
      total: audits.total,
      sentBack: audits.sentBack,
      notShown: audits.expectedFactNotShown.sentBack,
      notShownRight: audits.expectedFactNotShown.right,
      notWritten: audits.stepNotWritten.sentBack,
      notWrittenWrong: audits.stepNotWritten.wrongAtLeast,
      other: derived.audits.otherReasons,
      extra: audits.thinkingPercent.extraStepsExemptionsUndo,
      shows: audits.thinkingPercent.assertionShowsFact,
    },
  },
  confusions: {
    figures: {
      readers: confusions.readers,
      compiles: confusions.compiles,
      places: confusions.places,
      kinds: Object.keys(causes).length,
      projectTexts: derived.confusions.projectTexts,
      theOthers: derived.confusions.theOthers,
      share: derived.confusions.projectTextsPercent,
      ability: confusions.refutation.theOthers.heldAsAbility,
      fully: confusions.refutation.projectTexts.heldFully,
      partly: confusions.refutation.projectTexts.heldPartly,
    },
    tables: { causes: [...Object.values(causes), confusions.nobodyCouldKnow, confusions.model].map((places) => [words, places]) },
  },
  // The middle column of each proposal quotes the observation it answers.
  proposals: {
    tables: {
      rows: [
        [totals.minutes.lessPercent, totals.thinkingCharacters.lessPercent],
        audits.expectedFactNotShown.sentBack,
        reading.requirements,
        [causes.contradiction, audits.stepNotWritten.wrongAtLeast],
        causes.misleadingToolAnswer,
        causes.missingFact,
        reading.commandMaterial.usedPercent,
        [audits.expectedFactNotShown.right, audits.thinkingPercent.assertionShowsFact],
        reading.charactersAbout,
      ].map((figures) => [words, figures, words]),
    },
  },
};

for (const [topic, spec] of Object.entries(topics))
  test(`disclosure: both pages state the ${topic} figures as recorded`, () => check(topic, { [PAGE]: spec }));

test('disclosure: every marker has a topic above, and no digit stands outside a marker, a table it opens or a sample', () => {
  for (const page of PAGES) {
    const text = read(page);
    const marked = new Set([...text.matchAll(/<!--[a-z]+:([A-Za-z0-9]+)\./g)].map((match) => match[1]));
    assert.deepEqual([...marked].sort(), Object.keys(topics).sort(), page);
    let rest = text
      .replace(/```[\s\S]*?```/g, '')
      .replace(/^<!--table:[^>]*-->\n(?:\|.*\n)+/gm, '')
      .replace(/<!--n:[^>]*-->[\d,.]+/g, '')
      .replace(/\]\([^)]*\)/g, ']');
    // The two names with digits, as the data records them.
    for (const name of [model.family, asOf]) {
      assert.ok(rest.includes(name), `${page} does not name ${name}`);
      rest = rest.replaceAll(name, '');
    }
    assert.deepEqual(rest.match(/.{0,30}\d.{0,30}/g) ?? [], [], page);
    assert.ok(linkTargets(text).includes(model.documentation), page);
  }
});

// The digit check above cannot see a number word that lost its marker while the same marker stands elsewhere on the page.
test('disclosure: both pages carry the same markers the same number of times', () => {
  const [english, chinese] = PAGES.map((page) => [...read(page).matchAll(/<!--[a-z]+:[^>]*-->/g)].map((match) => match[0]).sort());
  assert.deepEqual(chinese, english);
});

test('disclosure: missing facts and contradictions are the two largest groups, as the interpretation says', () => {
  const largest = Object.entries({ ...causes, nobodyCouldKnow: confusions.nobodyCouldKnow, model: confusions.model }).sort((a, b) => b[1] - a[1]);
  assert.deepEqual(largest.slice(0, 2).map(([cause]) => cause), ['missingFact', 'contradiction']);
  assert.ok(largest[1][1] > largest[2][1]);
});

test('disclosure: counts whose parts do not give their whole are refused', () => {
  const refused = (change, message) => {
    const copy = structuredClone(recorded);
    change(copy);
    assert.throws(() => derive(copy), message);
  };
  refused((copy) => copy.trial.passedFormCheck--, /all results of the trial passed/);
  refused((copy) => copy.trial.tasks.pop(), /all results of the trial passed/);
  refused((copy) => copy.trial.blindReview.notSentBackPreferred++, /blind review preferences do not add up/);
  refused((copy) => (copy.trial.secondRoundMinutes.withoutLongest.notSentBack = 50), /without the longest task/);
  refused((copy) => (copy.audits.sentBack = 10), /more audits than were sent back/);
  refused((copy) => copy.audits.expectedFactNotShown.right++, /more audits are judged/);
  refused((copy) => (copy.audits.thinkingPercent.assertionShowsFact = 46), /exceed the whole/);
  refused((copy) => copy.confusions.projectTexts.missingFact++, /do not add up to the places/);
  refused((copy) => copy.confusions.refutation.theOthers.tried--, /did not cover every place/);
  refused((copy) => copy.confusions.refutation.projectTexts.heldPartly--, /what held does not add up/);
});

test('disclosure: the command the pages name runs and prints the totals', () => {
  const command = 'node engineering/disclosure.mjs';
  for (const page of PAGES) assert.ok(read(page).includes(`\`${command}\``), page);
  const run = spawnSync(process.execPath, command.split(' ').slice(1), { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  for (const { notSentBack, sentBack } of Object.values(totals)) assert.ok(run.stdout.includes(String(notSentBack)) && run.stdout.includes(String(sentBack)));
});
