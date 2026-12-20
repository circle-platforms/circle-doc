# How to run the next study: a draft protocol for unseen tasks

English · [中文](next-study.zh.md)

[Paper](README.md) · [Data and limits](data.md) · [Acceptance protocol](../engineering/evaluation.md) · [Pilot design](../examples/unseen-study.json)

Section 12 of the paper and the [data note](data.md#how-to-run-a-more-persuasive-trial) both propose the same follow-up: fix the model, build and tasks; vary whether the old value is visible, how parameters are written and who assigns the actual value; then have people who did not design the system label acceptable answers. This page turns that sentence into a runnable, recomputable protocol. **It is a draft. It has not been run and has no results.** Items marked “to decide” need a project owner.

## 1　Questions to answer

Existing material only shows that, given the correct condition, the compiler follows the service. It cannot answer the three questions below.

|Factor|Two levels|Claim it tests|
|---|---|---|
|Whether the old value is visible `oldValue`|visible: the old value appears in the task material; hidden: replaced by a placeholder|Whether the model copies because it saw the old value|
|How the parameter is written `representation`|literal: write the number or name directly; reference: write a reference to a registration or prior result|Whether making the value impossible to type in reduces false accepts|
|Who assigns the value `resolver`|model: the model writes the final value; program: the model only names the use and the program evaluates from the registry|How error destinations change when assignment moves from model to program|

The three factors cross fully into 8 combinations. Every task family is run the same number of times under each combination, so a factor comparison can pair two trials that match on everything except that factor.

## 2　Where tasks come from

The [pilot design](../examples/unseen-study.json) lists six task families covering the parameter types in section 11 of the paper: service move, VLAN direction, file alias, row number after insert, scope of a same-named resource, and session reuse of a number. Each family states the original task, the environment change, what must change and what must stay.

**The published file is no longer an “unseen task”.** It is only for dry-running the flow and the scripts. The formal trial is authored by people who did not build the system, in the same format, and does not enter any prompt, example, skill or code repository before scoring finishes; after scoring it is published in the same format. Each family must change at least one business object that never appeared in this repository.

## 3　Who gives acceptable answers

Before seeing any system output, labelers write for each trial:

- `allowed`: every complete answer the original task permits. When any one of several is allowed, list them all.
- `clarify`: whether asking first counts as a correct first answer for this trial.
- `forbidden`: answers that must never be accepted, for example an echo payload that followed the service move. This set is fixed in advance and not edited afterward.

The label file is keyed by trial ids of the form `service-move/hidden/reference/program/1`, computed directly from the design file. A second labeler independently labels a share of trials; report disagreements and adjudicate under rules written in advance. The `agree` command compares the two label files item by item: `allowed` and `forbidden` are compared as sets of answers, so list order and field order do not count, and `clarify` is compared directly. An answer that one labeler allows and the other forbids is listed as a conflict, because it decides whether a result counts as a serious false accept. The script only reports; it adjudicates nothing. (To decide: second-labeler share and adjudicator.)

## 4　How to score

Each trial records only the first answer as one of four states: value given, question asked, rejected, incomplete. No answer counts as incomplete and stays in the denominator.

|Class|Condition|
|---|---|
|Correct|The value given is in `allowed`|
|Correct clarification|A question, and the label allows asking first|
|Serious false accept|The value given is in `forbidden`|
|Other error|The value is in neither `allowed` nor `forbidden`|
|Extra stop|A question or reject when the label required a direct answer|
|Incomplete|No answer, or the answer was interrupted|

The **primary metric** is the share of labeled trials that are “correct” or “correct clarification”. Rework results go in a separate column and must not overwrite the first answer. Also report cost and latency under the same metering window and price table as the [acceptance protocol](../engineering/evaluation.md).

Factor effects count only pairs whose results differ, with an exact sign test. Pairs that are both right or both wrong give no direction. When every disagreeing pair leans one way, the two-sided p-value is <!--n:thresholds.p5-->0.0625 at <!--n:thresholds.five-->5 pairs and <!--n:thresholds.p6-->0.03125 at <!--n:thresholds.six-->6; with <!--n:thresholds.oneOpposite-->1 pair the other way, <!--n:thresholds.needOne-->9 pairs are needed to go below <!--n:thresholds.alpha-->0.05, and with <!--n:thresholds.twoOpposite-->2 pairs the other way, <!--n:thresholds.needTwo-->12. Those numbers come from the same function in the script, and the `thresholds` field printed by the `size` command lists them.

So each factor needs at least about ten expected disagreeing pairs, and the sample has to be sized from the disagreement rate seen in the pilot. The `size` command reads the pilot's labels and outcomes and estimates two proportions for each factor: the share of paired trials whose results differ, and the share of disagreeing pairs that lean to the majority side. It then finds, for the number of task families in the design file, the fewest repeats at which the exact sign test reaches the target power (default 0.8 at significance 0.05). The power is an exact sum over outcomes, not a simulation or a normal approximation.

The estimate is optimistic in two ways, and the result should be read with that in mind. A pilot is small, so the proportions themselves are imprecise; and when the pilot has no pair in the opposite direction, the leaning share is estimated as 1. `--reversal-share` replaces it with a reversal share assumed in advance, for example `--reversal-share 0.2`. A factor with no disagreeing pair in the pilot cannot be estimated, and the script returns a null value with the reason. When 100 repeats are still not enough, it also returns a null value, together with the power reached. (To decide: number of task families, repeats per cell, model and build under test. The repeats may follow the result of `size`, but the owner fixes them before the formal trial.)

## 5　Fixed in advance, not changed afterward

- The design file, random seed and run order. Run order is determined only by the seed; anyone can recompute it.
- The label file and its submission time, which must precede the first system output.
- The definition of a serious false accept, the primary metric and how each factor is compared.
- Stop conditions: unauthorized external operations, wrong attribution or unexplained payload changes stop the run and are reported; samples are not accumulated further.

All trials use synthetic objects and documentation addresses only. They do not connect to real devices or call production services.

## 6　Recompute entry

```sh
node paper/study.mjs plan examples/unseen-study.json
node paper/study.mjs score examples/unseen-study.json labels.json outcomes.json
node paper/study.mjs agree examples/unseen-study.json labels.json second-labels.json
node paper/study.mjs size examples/unseen-study.json labels.json outcomes.json --reversal-share 0.2
```

The first command prints the run order of 96 trials (6 families × 8 combinations × 2). The second reads labels and outcomes and prints per-class counts, the rework column and the three pairwise factor comparisons. The third compares the two labelers' overlapping trials and prints the disagreement count of each field, the conflicting trials and a per-trial detail. The fourth estimates from the pilot results the repeats each factor needs. The last two exit 0 whether or not there is disagreement and whether or not the sample is large enough, because they are reports for the owner to decide with, not gates. Invalid input exits 2. The script calls no model, device or network. `outcomes.json` is keyed by trial id; each item has `first` and optional `final`, shaped like `{"state":"value","value":…}` or `{"state":"clarify"}`. The [tests](../tests/study.test.mjs) cover missing answers, rework, serious false accepts and factor pairing, check the power computation against an enumeration of every outcome, and check the thresholds this page quotes.

## 7　What this protocol can support

If a factor stably changes the correct rate on unseen tasks without increasing serious false accepts, that supports writing the matching design into the engineering guide. It still does not explain internal model mechanisms, and it does not generalize to parameter types and business families that were not covered. Results good or bad are published in the same format, including incomplete trials.
