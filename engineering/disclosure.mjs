// Recompute the totals and shares that disclosure.md states from the counts recorded in disclosure.json, and refuse
// counts whose parts do not give their whole.
//   node engineering/disclosure.mjs    print them
// The sessions, texts and plans behind the counts are not published, so this checks the arithmetic, not the observations.
// Standard library only. Nothing here calls a model or a network service.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const recorded = JSON.parse(readFileSync(new URL('disclosure.json', import.meta.url), 'utf8'));
export const MEASURES = ['minutes', 'thinkingCharacters', 'outputTokens'];
const ARMS = ['notSentBack', 'sentBack'];

const sum = (values) => values.reduce((total, value) => total + value, 0);
const percent = (part, whole) => Math.round((part / whole) * 100);

export function derive({ trial, audits, confusions }) {
  const results = trial.tasks.length * ARMS.length * trial.runsPerArm;
  assert.equal(trial.passedFormCheck, results, 'the page says that all results of the trial passed the check of their form');
  // Minutes are recorded to one decimal, so their total is too.
  const total = (arm, measure) => Number(sum(trial.tasks.map((task) => task[arm][measure])).toFixed(1));
  const totals = Object.fromEntries(
    MEASURES.map((measure) => {
      const [notSentBack, sentBack] = ARMS.map((arm) => total(arm, measure));
      return [measure, { notSentBack, sentBack, lessPercent: percent(notSentBack - sentBack, notSentBack) }];
    }),
  );
  const lowerOnEveryMeasure = trial.tasks.filter((task) => MEASURES.every((measure) => task.sentBack[measure] < task.notSentBack[measure])).length;
  const { secondRoundMinutes, blindReview } = trial;
  assert.ok(
    secondRoundMinutes.slowerTasks >= 0 && secondRoundMinutes.slowerTasks <= trial.tasks.length,
    'more tasks were slower in the second round than were run',
  );
  assert.ok(
    secondRoundMinutes.withoutLongest.notSentBack > 0 &&
      secondRoundMinutes.withoutLongest.notSentBack < secondRoundMinutes.notSentBack &&
      secondRoundMinutes.withoutLongest.sentBack > 0 &&
      secondRoundMinutes.withoutLongest.sentBack < secondRoundMinutes.sentBack,
    'the second-round total without the longest task must be smaller than the full second-round total',
  );
  const secondRound = {
    ...secondRoundMinutes,
    lessPercent: percent(secondRoundMinutes.notSentBack - secondRoundMinutes.sentBack, secondRoundMinutes.notSentBack),
  };
  const blindPairs = trial.tasks.length * blindReview.rounds;
  assert.equal(
    blindReview.notSentBackPreferred + blindReview.sentBackPreferred + blindReview.same,
    blindPairs,
    'the blind review preferences do not add up to the pairs',
  );

  const { expectedFactNotShown, stepNotWritten, thinkingPercent } = audits;
  const otherReasons = audits.sentBack - expectedFactNotShown.sentBack - stepNotWritten.sentBack;
  assert.ok(audits.sentBack <= audits.total && otherReasons >= 0, 'the reasons count more audits than were sent back');
  assert.ok(expectedFactNotShown.right <= expectedFactNotShown.sentBack && stepNotWritten.wrongAtLeast <= stepNotWritten.sentBack, 'more audits are judged than have that reason');
  assert.ok(sum(Object.values(thinkingPercent)) <= 100, 'the shares of the thinking exceed the whole');

  const projectTexts = sum(Object.values(confusions.projectTexts));
  const theOthers = confusions.nobodyCouldKnow + confusions.model;
  const { refutation } = confusions;
  assert.equal(projectTexts + theOthers, confusions.places, 'the causes do not add up to the places');
  assert.deepEqual([refutation.projectTexts.tried, refutation.theOthers.tried], [projectTexts, theOthers], 'the attempts to refute did not cover every place');
  assert.equal(refutation.projectTexts.heldFully + refutation.projectTexts.heldPartly, projectTexts, 'what held does not add up to what was tried');
  assert.ok(refutation.theOthers.heldAsAbility <= theOthers, 'more places held as ability than were tried');

  return {
    trial: { results, totals, lowerOnEveryMeasure, secondRound, blindPairs },
    audits: { otherReasons },
    confusions: { projectTexts, theOthers, projectTextsPercent: percent(projectTexts, confusions.places) },
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { trial, audits, confusions } = derive(recorded);
  console.table(trial.totals);
  console.log(JSON.stringify({ results: trial.results, tasksLowerOnEveryMeasure: trial.lowerOnEveryMeasure, audits, confusions }, null, 2));
  console.log('Totals and shares recomputed. The observations themselves are outside this check.');
}
