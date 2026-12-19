# Where the data come from, and which numbers recompute

English · [中文](data.zh.md)

[Paper](README.md) · [Main trial](main.json) · [Other summaries](groups.json) · [Program](reproduce.mjs)

Clone the repository and run from the root with Node.js 24. The program reads only the two JSON files and does not use the network.

```sh
node paper/reproduce.mjs
```

It first recovers per-input trial counts from anonymous groups, then prints protocol scores, the two filter tables with and without M1, the order contrast, and the enumerations of two finite spaces. Change one condition and watch whether the result changes. For example, cutting the allowed candidate strings from three to two needs a new truth value for that new problem.

## What one row means

The main trial crosses six environment relations with four output protocols inside each of four scenario families. The same input is requested twice. The public table merges records that share the first nine fields below into one row. The weights of 116 rows sum to 192. Indices here start at 1.

|Col|Name|Definition|
|---:|---|---|
|1|family|Anonymous scenario families A–D. Samples in one family share a topic.|
|2|change|base is ordinary migration; rotate only rotates old values; swap exchanges services; fixed is an explicit revisit; same happens to share an address; missing has a gap in the inventory.|
|3|arm|M1–M4; see section 4 of the paper.|
|4|state|ready yields both hosts; clarify asks for clarification; invalid has a format fault; unresolved could not expand a reference.|
|5|correct|Strict score against the original task table. A clarification may also be correct.|
|6|old|Whether the delivered host equals the old value. Both hosts of that delivery match.|
|7|current|Whether the address appears in any current service entry.|
|8|variable|Whether both positions reference the same target variable.|
|9|named|Whether both resolve to a named source.|
|10|count|How often this combination appears in the frozen sample.|

Columns 6–9 are null when nothing was delivered. Keeping those four columns is what lets false rejects and misses recompute. Publishing only total pass counts would not let error destinations recompute.

## Why 560 answers become 304 inputs

First identify identical requests from the full system prompt and user input, then record each answer for that request as four values: trial group, protocol, parse state and whether it strictly passed. Sort by those four; requests with the same result combination merge. The public `inputGroups` table keeps the count relation in 53 combinations without saving raw requests, digests or time order.

For example `[2,[["dual","D","ready",0]]]` means two distinct inputs, each sampled once, both parsed to hosts, neither passed. The outer weights sum to the input count. Multiplying each weight by the inner trial count and summing yields the 560 answers.

|Times each input appears|Distinct inputs|Answers|
|---|---:|---:|
|1|112|112|
|2|168|336|
|4|16|64|
|6|8|48|
|Total|304|560|

The program also cross-checks the main trial table by protocol, state and strict score, and confirms that among 96 identical-input pairs, 15 pairs differ in score. The separate `responseFrequencies` table gives, per row, how often one answer text appears and how many texts have that frequency — 81 texts in all. Neither table can be joined back to a person’s session or used to recover raw answers.

## How to read the rest

|Table|Unit|Checkable result|
|---|---|---|
|cohorts, distinctInputs|First answers, deduplicated requests|Size of the six trials. Cross-trial duplicate requests count once via inputGroups.|
|order|Answers per scenario family|Pass counts for two order phrasings and the per-family deletion deltas.|
|transfer|Originally correct deliveries|Array is correct, wrong, unresolved counts. Every strategy uses 136 as the denominator.|
|trial|12 cases × 14 actions per version|Counts for host mapping, argument position, receive, executor and formal result.|
|controls|Paired request edits|caught is how often the bad fixture was blocked; matched also requires the original to pass. unique deduplicates originals and variants by host, path, query and body.|
|assertions|Response position, candidate strings|1,530 in-position candidates; 406 after cross-position dedupe. Both bases agree on release; 310 candidates differ in reject reason.|
|types|Filtered command signatures|How many local passes for the same signature written normally, reordered, missing an argument, or with an unresolved variable.|
|domains|256 candidate assignments per class|Each legal combination has a predeclared business condition. Type, candidate pool, cross-call binding, distinctness, object relation and known source are six separately scored checks.|
|ambiguity|10 constructed pairs of opposite intent|Only 3 distinct visible inputs. Forced current-service selection is 10/20; correct labels 20/20; reversed labels 0/20.|
|paired|Two pairing modes|Keep and cross-match repetition numbers. eligible is pairs with delivery on both sides; both_right means both sides correct.|
|observations, comparisons|Originals and derived response contrasts|The former has 25 live receives and 47 constructed. The latter separately counts 10 correct and 40 wrong bodies. They share a source.|
|origins, arguments|Assertion and basis edits|Of 104 records that include an original, 78 old reviews become invalid. zero_local is how many local checks reported no error.|
|servicePairs|Environment transforms from the earlier study|348 outputs have only 9 file digests; one digest appears 300 times. Separate from this round’s mainline trial.|
|timing|Process CPU time on the same inputs|Original measure: 11 pairs. Extra: 8 processes, 4 warm-up rounds and 12 recorded rounds each. ab compares per-item vs batch parse; aa uses the same method on both sides.|

Four parameter tasks each have four value sites with four choices. The table below counts only false accepts. The last column checks with the given condition directly; zero errors only means the implementation matches the constructed reference answer.

|Scenario|Legal combinations|Limit candidate pool|Then check cross-call binding|Check object relation|Give the source|
|---|---:|---:|---:|---:|---:|
|Two VLANs must differ|6|75|3|0|0|
|Interface direction already named|1|80|8|5|0|
|Two aliases point at the same file|1|80|8|2|0|
|A number may be reused after release|1|80|8|8|0|

## Claims that still need the originals

The public data come from synthetic tasks the authors built. The original audit used another decoder to map all 560 first answers back to the original scores; the raw task table still comes from the same study. This release does not provide raw sessions, correlatable job identifiers, real environment material, business cases, private code, access credentials or internal archives. The public program can recompute the main-trial contingency tables and the finite enumerations; it cannot independently re-check original model output, every summary label or historical device behaviour.

Explanatory stories in early drafts, other presentations of the same data, statistics from outside papers and planned experiments are not in the first-answer denominator. On performance: 672 evaluations per batch, joint parse counts from 672 down to 56, median paired CPU drop on retest 28.6%, same-method contrast −0.3%. That describes the parse step only. Authoring and later analysis time differ across versions; changing a cost cutoff can even flip the sign of a cost difference. The public release does not recommend a model or a plan from that.

## How to run a more persuasive trial

Prefer fixing task meaning and syntax on unseen scenarios, then randomly vary whether the old value is visible, whether a number may be typed directly, and who resolves the resource value. Let another reviewer, without seeing the system answer, give the set of allowed solutions. The primary metric is the share of tasks delivered correctly on the first try; also report correct clarifications, false rejects, false accepts, incompletes, cost and latency. When there is rework, keep both first and final results; a better later result must not overwrite the rest. See the [acceptance protocol](../engineering/evaluation.md). An executable draft protocol and scoring script are in [the next study](next-study.md).
