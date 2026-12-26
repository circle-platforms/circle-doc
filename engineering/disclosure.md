# What to give a model, and what to ask it

English · [中文](disclosure.zh.md)

[Flow overview](README.md) · [English instructions and Chinese disclosure](writing.md) · [Acceptance and release](evaluation.md) · [Recorded counts](disclosure.json) · [Recompute script](disclosure.mjs)

A model writes <!--n:thought.characters-->7,947 characters of thinking and then calls a tool. The next request from its client is only <!--n:thought.tokens-->160 tokens longer, and the thinking is not in it. Is this model slow, or does it have to think the same thing twice?

Before you call a model too weak, look at what it was given and what it was asked. The counts on this page come from one project that compiles written test cases into plans. The writer and the auditor are both models. The writer drafts a plan, a program checks its form, and the auditor reviews the plan independently. Observations, interpretation and proposals have a section each, and the last section says what happened next and what remains open.

## Observed

**The thinking was not sent back.** The model belongs to the Qwen 3.8 family and thinks before each tool call. The [documentation of its provider](https://help.aliyun.com/en/model-studio/qwen-api-via-openai-chat-completions) says that the model keeps earlier thinking by default, provided that the client returns each assistant message in full. At the time of the trial, this client did not send the earlier thinking back after a tool call.

A trial changed only that. <!--n:trial.tasks-->Four real rework tasks had <!--n:trial.runs-->one run in each arm, with the same input and the same texts. Each cell reads “not sent back / sent back”.

<!--table:trial.arms-->
|Task|Minutes|Characters of thinking|Output tokens|
|---|---:|---:|---:|
|A|12.6 / 10.4|218,802 / 137,819|79,912 / 53,247|
|B|18.5 / 13.4|278,927 / 176,740|94,147 / 65,722|
|C|15.8 / 7.0|225,710 / 82,162|81,164 / 39,010|
|D|21.6 / 9.8|359,745 / 159,475|112,867 / 59,581|
|Total|68.5 / 40.6|1,083,184 / 556,196|368,090 / 217,560|
|Less when sent back|41%|49%|41%|

All <!--n:trial.passed-->eight results passed the automatic check of their form. A second round on the same tasks fell from <!--n:trial.secondNotSentBack-->43.6 to <!--n:trial.secondSentBack-->32.6 minutes, <!--n:trial.secondLess-->25% less; <!--n:trial.secondSlower-->one task was slower when thinking was sent back, and without the longest task the two ways took almost the same time (<!--n:trial.secondRestNotSentBack-->25.4 and <!--n:trial.secondRestSentBack-->24.9 minutes). Across all <!--n:trial.blindPairs-->eight pairs of the <!--n:trial.blindRounds-->two rounds, blind readers who did not know which was which preferred the result without earlier thinking in <!--n:trial.notSentBackPreferred-->five pairs, the result with it in <!--n:trial.sentBackPreferred-->two, and judged <!--n:trial.blindSame-->one alike: where they differed, replayed thinking carried an early misreading further, while faults shared by both came from facts missing in the task brief. Those <!--n:trial.blindPairs-->eight pairs come from only <!--n:trial.tasks-->four tasks, so the difference in the blind review may be chance and does not show which way writes better. With <!--n:trial.runs-->one run per arm in each round, service speed was not controlled. The client now sends every model its own earlier thinking back by default.

**What a writer reads first.** Before its own first step, the writer of one plan reads about <!--n:reading.characters-->143,000 characters with <!--n:reading.requirements-->118 requirements. Of the section with command material, <!--n:reading.command-->38,000 characters on average, writers used <!--n:reading.used-->37%. Over <!--n:reading.tasks-->21 tasks, the length of the writer’s task brief and the amount of its thinking hardly go together: the correlation is <!--n:reading.correlation-->0.19.

**What the audits sent back.** Of <!--n:audits.total-->423 independent audits of plans, <!--n:audits.sentBack-->15 sent the plan back. In <!--n:audits.notShown-->9 the reason was that no assertion showed an expected fact, and all <!--n:audits.notShownRight-->9 audits were right. In <!--n:audits.notWritten-->2 it was a step the author had not written, and at least <!--n:audits.notWrittenWrong-->1 of those audits was wrong. The reasons for the other <!--n:audits.other-->4 are not recorded here. Of the auditors’ thinking, <!--n:audits.extra-->55% went to extra steps, exemptions and undo steps, and <!--n:audits.shows-->34% to whether an assertion shows a fact.

**Where a model was confused.** <!--n:confusions.readers-->Seven readers, models themselves, went through the thinking of <!--n:confusions.compiles-->two compilation runs. They wrote down <!--n:confusions.places-->98 places where a model was confused, each with its cause.

<!--table:confusions.causes-->
|Cause|Places|
|---|---:|
|The project’s texts leave out a fact|28|
|The project’s texts contradict each other|19|
|The project’s texts are wrong|13|
|The project’s texts are hard to read|13|
|The project’s texts are ambiguous|7|
|The answer of a tool misleads|5|
|Nobody could know it beforehand|6|
|The model itself|7|

The first <!--n:confusions.kinds-->six rows, <!--n:confusions.projectTexts-->85 places, were attributed to what the project gave the model to read. A second reader tried to refute the other <!--n:confusions.theOthers-->13: <!--n:confusions.ability-->1 held up as a matter of the model’s ability. Another tried to refute the <!--n:confusions.projectTexts-->85: <!--n:confusions.fully-->74 held up fully and <!--n:confusions.partly-->11 partly. This is a judgement by models about models, made with the texts in hand, and not a controlled experiment.

## Interpretation

- **The model may have thought the same thing twice.** Without its earlier thinking, it would have to work out again what it had already settled. In the trial, all <!--n:trial.lower-->four tasks took less on all <!--n:trial.measures-->three measures once the thinking came back. That fits this reading and does not prove it.
- **Length alone does not explain the thinking.** The two largest groups in the table are missing facts and contradictions, and the length of a text shows neither.
- **The auditors may have thought most where they found least.** Whether an assertion shows a fact took <!--n:audits.shows-->34% of the thinking and was the reason in <!--n:audits.notShown-->9 of the <!--n:audits.sentBack-->15 audits that sent a plan back, all of them rightly. Extra steps, exemptions and undo steps took <!--n:audits.extra-->55%. A step the author had not written was the reason in <!--n:audits.notWritten-->2, at least <!--n:audits.notWrittenWrong-->1 of them wrongly. This record holds neither the reasons for the other <!--n:audits.other-->4 nor whether the audits let faulty plans through, and either could change this reading.
- **Most of the confusion may come from the texts.** The readers attributed <!--n:confusions.share-->87% of the places to what the project gave the model to read. That says where to look first. It does not measure what the model can do.

## Proposed

These proposals were drawn from the observations above; the last section states how the ones tried so far turned out.

<!--table:proposals.rows-->
|Proposal|Observation behind it|A result that would show it wrong|
|---|---|---|
|Send the thinking back where the provider asks for it|41% less time and 49% less thinking in the trial|More runs show no difference, the content is worse, or the added input costs more than it saves|
|Put the goal first, in the words of the author|In 9 audits no assertion showed an expected fact|As many plans still have this gap|
|Do not tell the writer beforehand what a program checks, and let the check say what is wrong|118 requirements before the writer’s own first step|Failed checks cost more than the shorter text saves|
|Give the writer and the auditor one set of rules|19 contradictions in the texts, and at least 1 audit that wrongly sent a plan back|Auditors still send back what the writer was allowed to do|
|Let tools state facts, such as “the device refused this command”, and give no orders, such as “do not send it again”|5 misleading answers of tools|Models still take the same wrong step after reading the plain fact|
|Let the program fill in the facts it holds|28 missing facts|Models still work out or guess a value that was filled in|
|Keep long texts in files of their own|37% of the command material was used|Writers read every file anyway, or miss a fact they used to find|
|Ask small questions with structured answers, such as “find a device that would still pass”|9 audits that rightly sent a plan back, for 34% of the thinking|The small question lets through a plan that the full audit rightly sent back|
|Take a sentence out before one goes in, and compare on the same real tasks|About 143,000 characters before the writer’s own first step|Texts that only grow do as well on the same tasks|

Asked on its own, the audit question and its answer can be this short.

```text
Expected fact  The client receives the file that the file service holds.
Assertion      The response status is 200.
Question       Name a device that breaks the expected fact and still passes the assertion, or null.
Answer         {"device": "It returns 200 with an empty body."}
```

The device in the answer would be the reason to send the plan back. The [criteria review](writing.md#criteria-review) asks this among other things; the proposal was to ask only this.

## What happened next, and what remains open

- As of 2026-12-26, three of these proposals have been put into practice or tested. The client now sends every model its own earlier thinking back by default. Checklists and word lists that a program can check have been removed from the writer’s task brief and checked by the program on submission instead. The one-question structured audit was tried on held-out real cases, proved not accurate enough, and was not adopted. The independent audit stays in place. Its remarks go back to the writer, who writes the test again; when the rounds are used up, the last version still runs on the devices with the open remarks in the report, so an audit alone never drops a case.
- The trial above ran outside the real process. Neither arm could reach the services and test hosts that a real run uses, and neither had the notes of earlier runs, so both were faster than real work. Their minutes serve only to compare the two arms.
- Input tokens are not in this record. The documentation linked above says that thinking sent back is billed as input, so the trial does not show what a task costs.
- The sessions, texts and plans behind the counts are not published. `node engineering/disclosure.mjs` recomputes the totals and shares and refuses parts that do not add up. It cannot check the counts themselves.
