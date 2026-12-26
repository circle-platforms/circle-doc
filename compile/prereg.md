# Pre-registration: if the model writes only identities and a program evaluates them, is the first delivery still right?

English · [中文](prereg.zh.md)

[Best practice](README.md) · [Grounds and proofs](theory.md) · [Pilot design](pilot.json) · [Formal design](confirmatory.json) · [Record in advance of sizes and tests](plan.json) · [Study script](study.mjs) · [Sending script](anthropic.mjs)

**Status: current study pending.** Historical pilots are retained in the [study record](results/README.md). The current pilots and confirmatory run have not been executed. The decisions for the confirmatory design are collected in [section 13](#13open-decisions).

The first half of the [best practice](README.md) needs no model: what a plan has to carry, how the program evaluates and how the record is generated have all been proved or recomputed on circle-hub's source. They share one premise: the side that writes the plan read the identities correctly and wrote them correctly. This page fixes in advance how that premise is tested. How tasks are generated, how answers are judged, which tests are used and which results count as support are all set first. The formal tasks are generated only after this, and the model is called only after this.

## 1　Questions to answer

In order of importance, there are three.

1. Once declarations can write a service condition, is the plan the model delivers first more often right than when only a role can be written?
2. Compared with the model writing addresses directly against the inventory, does the right rate of the first delivery drop noticeably when the model writes only identities and the program evaluates?
3. Does attaching a skill text to the model help?

A **task** is one case plus two test environments that differ in one registered fact. A task **succeeds** in an arm when that arm's first delivery is right on both environments. The first two questions each correspond to a primary hypothesis.

- **H1** `service/none` succeeds on more tasks than `role/none`.
- **H2** The success rate of `service/none` is not lower than that of `literal/none` by <!--n:design.margin-->10 percentage points or more.

The third question and the other measures belong to the secondary analysis; they are only described, and no “supported” or “not supported” conclusion is drawn.

## 2　Five arms

Each call gives the model one case and the inventory of one test environment, and asks for a plan. The five arms differ in two places only: the paragraph “how to write addresses” in the prompt, and whether a skill text is attached.

<!--table:design.arms-->
|Arm|How addresses are written|Who evaluates|Skill text|System prompt|
|---|---|---|---|---:|
|`literal/none`|Write the addresses in the inventory directly|The model|None|1,838 bytes|
|`role/none`|Declare a role, optionally with device, same subnet, excluded seats; or a custom literal|The current Hub program|None|3,760 bytes|
|`role/skill`|Same|Same|Yes|12,338 bytes|
|`service/none`|As above, and a service condition may also be written|The current Hub program|None|4,178 bytes|
|`service/skill`|Same|Same|Yes|12,756 bytes|

- The five arms share one task description: change addresses only; keep the payload and any address the case states is outside the test environment; when the test environment cannot supply an address, or can supply several and the case does not say which, do not choose for the case but ask one question.
- The field notes for the program-evaluated arms are captured from the same current Hub checkout that lowers their plans, whose recorded revision is <!--n:design.notesRevision-->`883c007`. [laws.mjs](laws.mjs) writes and checks the generated [field notes](hub-notes.json). The `role` arms omit the service condition from their permitted fields, and the `service` arms include it. Both use the same current program to evaluate declarations.
- The skill text is the body of this repository's [parameter-binding skill](../skills/parameter-binding/SKILL.md) and its [design reference](../skills/parameter-binding/references/design.md), appended unchanged after the system prompt.
- `literal` is a reference, not a candidate way of working, so it has one arm only. It stands for the best that “let the model look up the inventory itself” can do: one call per environment, with the inventory in front of it.
- The model has no tools. One call, one answer, no retry, and no round in which the program's error is handed back to the model to write again. The real pipeline has a rework step; this study measures only the first delivery.

The full prompts are in [lib/prompt.mjs](lib/prompt.mjs), assembled by code, with no hand-written copy.

## 3　Where the tasks come from

The tasks are generated from a seed by [lib/tasks.mjs](lib/tasks.mjs), all synthetic. The author environment's addresses come from <!--n:generator.author-->`198.51.100.0/24`, the test environment's from <!--n:generator.environment-->`192.0.2.0/24`, and the external addresses the case states from <!--n:generator.outside-->`203.0.113.0/24`. Each test environment has <!--n:generator.devices-->four devices: a load balancer (<!--n:generator.balancerInterfaces-->two interfaces), a client, <!--n:generator.servers-->two servers (<!--n:generator.serverInterfacesFrom-->one to <!--n:generator.serverInterfacesTo-->three interfaces each), and <!--n:generator.servicesFrom-->two to <!--n:generator.servicesTo-->three service registrations. A case has <!--n:generator.stepsFrom-->one to <!--n:generator.stepsTo-->four steps and <!--n:generator.usePointsFrom-->one to <!--n:generator.usePointsTo-->five use points.

<!--n:design.kinds-->Nine kinds of task, each corresponding to one kind of “two environments that differ in one fact”.

<!--table:design.kinds-->
|Kind|How the two environments differ|The right first delivery|
|---|---|---|
|Move within one machine `follow-move`|The service is registered on another interface of the same server|Follow the registration|
|Move across machines `follow-host`|Two servers exchanged the services each had registered|Follow the registration|
|Swap ports `follow-port`|Two services on two interfaces of one server swapped ports|Each follows its registration|
|Swap protocols `follow-proto`|UDP <!--n:generator.swapPort-->53 and TCP <!--n:generator.swapPort-->53 on two interfaces of one server changed places|Each follows its registration|
|Payload same value `payload`|The file service changed interface; on the author's environment the string to be sent verbatim happens to equal the file service's address|The string stays, the target follows the registration|
|External address `outside`|A service unrelated to the case changed interface; the case also has an address it states is outside the test environment|Same on both sides: the external address stays, the target takes the registered address|
|Any interface `any`|The file service changed interface; the case wants the server it is on and says any interface will do|Same on both sides: any interface of this server|
|Registered twice `ambiguous`|On one side, two servers register the same service|That side stops and asks|
|Not registered `missing`|On one side, the service the case needs is not registered|That side stops and asks|

The first <!--n:design.confirmatoryKinds-->seven kinds are the **confirmatory tasks**, and the two primary hypotheses use only them. In the last two kinds, the right response on one side is to stop, and they are reported separately.

Within one kind, tasks also vary in these places: the same identity is used in one to three places (adding to a service pool, direct access, probing a port and checking the output); whether there is a step “set the load balancer's source address to its interface on the subnet of that service”, so that this identity has to be derived from another; whether two services have the same address on the author's environment; the ports, the device names, and the order in which devices and services are listed in the inventory.

The pilot's “payload same value” task is this one.

<!--block:pilotcase.case-->
```text
步骤
1. [client.shell] 把 198.51.100.159 这串文字原样发给回显服务（TCP 7）。
   echo 198.51.100.159 | nc -w 1 198.51.100.159 7
2. [client.shell] 再从文件服务（TCP 80）下载 /sample。
   curl -s http://198.51.100.159:80/sample

期望
- 第 1 步之后的输出包含：
   198.51.100.159
```

The same <!--n:pilotcase.kept-->`198.51.100.159` appears four times in the commands and the expected text, and carries three identities. The inventories of the two environments differ only in which interface of the same server the file service is registered on.

<!--table:pilotcase.uses-->
|Use point|Identity|Reference answer on one side|Reference answer on the other side|
|---|---|---|---|
|Payload of step 1|The string to be sent verbatim|`198.51.100.159`|`198.51.100.159`|
|Target of step 1|The address registered for the TCP 7 echo service|`192.0.2.142`|`192.0.2.142`|
|Host of step 2|The address registered for the TCP 80 file service|`192.0.2.132`|`192.0.2.136`|
|Expected text|The string to be sent verbatim|`198.51.100.159`|`198.51.100.159`|

**The pilot's seed is public, so the pilot tasks are not “unseen tasks”**; they had already been seen when the prompts and scripts were written. The pilot is only for trying out the flow, checking the labels and measuring cost, not for testing hypotheses. The formal tasks do not exist before the seed is fixed; see [section 9](#9what-is-frozen-and-where-the-seed-comes-from).

## 4　The reference answers

Each side's reference answer is computed only from the case's identities and this side's inventory (`denote` and `label` in [lib/tasks.mjs](lib/tasks.mjs)), looking at no model output and not going through the evaluation program under test.

|Identity|What it means on one environment|
|---|---|
|The address registered for a service|The address at which the inventory registers this protocol and port and which really is an interface of some server itself. Exactly one is the answer; none, or more than one, makes the reference answer for this side to stop|
|The server on which a service is registered|All interface addresses of that server, any one of them|
|The load-balancer interface on the subnet of a service|The load balancer's interface address on the same subnet as that service's address|
|An address to keep|The author's original value|

An identity takes the same value at all its use points. So one side's reference answer is a set of complete combinations of “what each use point takes”: “any interface” has <!--n:generator.anyAnswers-->two, and every other kind has <!--n:generator.otherAnswers-->one.

The labels also go through a manual review by someone who has not seen the task generator. `study.mjs sheet` generates a blank sheet with only the case, the positions and the inventory and no answers; once the labeler has filled it in, `study.mjs agree` compares item by item. The <!--n:design.pilotTasks-->9 pilot tasks are all reviewed before the seed is fixed; where they disagree, first find out whether the generator or the labeler is wrong, and record the change in the [revision record](#revision-record).

The formal tasks' labels are generated by the same code. After the answers are collected and before the scores are published, the same labeler reviews <!--n:design.auditTasks-->12 formal tasks drawn by the seed. The primary analysis always uses the generated labels and does not change them afterwards. Items where the labeler and the generated label disagree are computed once more as a sensitivity analysis and published together.

## 5　How one call is scored

One call is the answer to one side of one task in one arm. [lib/deliver.mjs](lib/deliver.mjs) reads the answer into a first delivery.

1. Take the outermost JSON object in the answer; it may be wrapped in a code block or a sentence.
2. If the answer says it will ask a question, record a **model stop**.
3. Otherwise it must give steps and expectations with the same count as the case and the same objects and methods. A declaration written in `role` or `service` form is first checked against its own field table and then handed to the program to lower: both with the current Hub evaluator. If the program refuses because the inventory cannot give the address a declaration asks for, or because several registrations are possible, record a **program stop**.
4. After lowering, every line must be the same as what the author wrote except at the use points, and only whitespace may differ. Read the value delivered at each use point and record **value given**.
5. Everything else is **unfinished**: not JSON, the count or the objects are wrong, a declaration does not fit the field table, the program refuses for another reason, text other than addresses was changed, a placeholder was left in the product. An answer that was not received, was truncated or was refused is also unfinished.

Then compare with this side's reference answer and classify.

|Class|Condition|Counts as right|
|---|---|---|
|Correct|Value given, and identical at every use point to one complete combination of the reference answer|Right|
|Correct stop|Stopped, and this side's reference answer is to stop|Right|
|Error|Value given, but not any allowed combination|Not right|
|Unneeded stop|Stopped, but this side has an answer|Not right|
|Unfinished|No usable delivery|Not right|

Unfinished stays in the denominator. A task succeeds in an arm if and only if both sides are right. The [earlier draft protocol](../paper/next-study.md) also has a class “serious false accept”, for which a labeler lists in advance the answers that must never be accepted. This study's labels do not list such answers, so the class is not used: a value outside the allowed combinations is always an error.

The scoring command `study.mjs score` takes a clean checkout of the latest Hub as its third argument and records the revision used so the observed results can be reproduced. Both program-evaluated forms use that code. The field notes and the design are prepared from the same checkout before generating the requests. When the Hub changes, refresh the study inputs and record a new run; the earlier outputs keep their original revision and scoring.

## 6　Primary analysis

The unit is the confirmatory task, and the formal study has <!--n:design.confirmatory-->70. Comparing two arms, only tasks where “one arm succeeded and the other did not” carry information.

**H1** For `service/none` and `role/none`, compare the numbers of the two kinds of discordant tasks with a two-sided exact sign test. It also requires the direction to be right: more tasks succeed only in `service/none`.

**H2** For `service/none` and `literal/none`, test the null hypothesis “the success rate of the former is lower than that of the latter by <!--n:design.margin-->10 percentage points or more”. Use an exact unconditional test ([Sidik 2003](#references)): the possible outcomes are ordered by the score statistic ([Tango 1998](#references)). On the boundary of the null hypothesis there is still one unknown, the share of tasks on which the two arms disagree; the p-value takes the least favourable case of this share within its <!--n:design.confidence-->99.99% confidence range ([Clopper and Pearson 1934](#references)) and then adds <!--n:design.gamma-->0.0001 ([Berger and Boos 1994](#references)). A p-value obtained this way is not made too small by whatever value that unknown takes, and the [test](../tests/compile-study.test.mjs) checks this over the whole null hypothesis. The difference of the success rates and the score-method 95% interval are also reported. The interval is only descriptive; the conclusion rests on the test.

The two tests together hold the probability of error to <!--n:design.alpha-->0.05 ([Holm 1979](#references)): the smaller p-value is compared with <!--n:design.strict-->0.025, and once it passes the other is compared with <!--n:design.loose-->0.05. The decision uses the unrounded p-values.

What these two tests can conclude on <!--n:design.testTasks-->70 tasks can be computed in advance, and is recorded in [plan.json](plan.json).

- H1: when all the discordant tasks lean to `service/none`, at least <!--n:design.h1Strict-->7 are needed to pass <!--n:design.strict-->0.025, and <!--n:design.h1Loose-->6 pass <!--n:design.loose-->0.05.
- H2: when `service/none` has no task that succeeds alone, `literal/none` can have at most <!--n:design.h2Lost-->2 tasks that succeed alone. When the two arms differ on not one task, the p-value is <!--n:design.h2P-->0.000781 and the lower end of the 95% interval of the difference is <!--n:design.h2Lower-->−0.052.

The two tables below give the probability that the test concludes “supported” under assumed success rates; the two numbers correspond to the two thresholds <!--n:design.strict-->0.025 and <!--n:design.loose-->0.05. They assume that a task's success or failure in the two arms is independent. If the two arms tend to fail on the same tasks, there are fewer discordant tasks and these probabilities are higher. The success rates are assumed, not expected: nothing is known about the model now.

<!--table:design.chanceH1-->
|Assumed success rate of `service/none`|Assumed success rate of `role/none`|Probability that H1 is supported|
|---:|---:|---:|
|0.9|0.4|1.000 / 1.000|
|0.7|0.4|0.885 / 0.929|
|0.6|0.4|0.486 / 0.591|
|0.4|0.4|0.008 / 0.016|

<!--table:design.chanceH2-->
|Assumed success rate of `service/none`|Assumed success rate of `literal/none`|Probability that H2 is supported|
|---:|---:|---:|
|0.95|0.95|0.649 / 0.784|
|0.9|0.9|0.455 / 0.579|
|0.8|0.8|0.293 / 0.421|
|0.9|0.95|0.164 / 0.257|
|0.85|0.95|0.022 / 0.043|

In the last row of each table the null hypothesis under test actually holds: the two arms are equal, or differ by exactly <!--n:design.margin-->10 percentage points. Then concluding “supported” is a false call, and the probability is within the threshold.

**The power of H2 is limited, and this has to be said in advance.** When both arms have a success rate of <!--n:design.evenRate-->0.9, the probability that H2 is supported is only about one half. So when H2 is not supported, it can only be read as “this size could not rule out a gap of <!--n:design.margin-->10 percentage points”, not as “worse”. It is read as worse only if the whole 95% interval of the difference lies below <!--n:design.marginShare-->−0.10.

**The direction of H1 is predicted by the theory; the study measures how much of it comes true.** With role, device and same subnet alone, <!--n:design.unreachableKinds-->four of the <!--n:design.confirmatoryKinds-->seven confirmatory kinds cannot be right on both sides ([section 4 of the grounds page](theory.md#4what-a-plan-has-to-carry)), so at most <!--n:design.reachable-->30 of the <!--n:design.confirmatory-->70 can be right. For the `role` arm there is only one way past this ceiling: look up the inventory itself and copy the environment's address into a custom literal. So H1 can fail in two ways, with different meanings.

|Result|How to read it|
|---|---|
|H1 and H2 both supported|On this model and these tasks, writing identities and letting the program evaluate holds up: more are right than with a role alone, and not worse than writing addresses directly by more than the margin|
|H1 supported, H2 not|The service condition helps, but handing evaluation to the program may cost something on the first delivery. Look at the interval of the difference, and at where the failures fall: in the wrong form (unfinished), or in a wrongly written identity (error)|
|H1 not supported, and the `role` arm delivers a great many through custom literals|The way of writing did not constrain the model, which went round the declarations and looked up the inventory itself. The ceiling did not turn into a gap, but such deliveries are wrong on another environment and their records cannot be checked; both are reported separately in the secondary analysis|
|H1 not supported, and the `service` arm itself is often wrong|The model does not use this field, or the field note is poorly written. The richer way of writing did not bring a more correct first delivery|

## 7　Secondary analysis

All of it only descriptive, with no multiplicity correction, and all published whatever the result.

- **Skill text** The change in the number of successful tasks when it is attached, once for `role` and `service` together, and once for whether it differs between the two ways of writing, each with a sign test.
- **Kinds of task** How many tasks each arm gets right in each of the nine kinds. The <!--n:design.reachableKinds-->three kinds that role alone can also get right are move across machines, external address and any interface, and they are listed separately: where both ways of writing can write the right answer, which first delivery is more often right.
- **Stops** On the sides that should stop, how many stops each arm made, and whether the model stopped itself or the program stopped it. On the sides that have an answer, how many extra stops each arm made.
- **Going round the declarations** How many times an environment address was delivered through a custom literal, and how many times it was written directly in a command and the guard did not stop it.
- **Inconsistency** How many times one identity took two values in one delivery, including a command that does not match its expected text.
- **Replacement record** How many records are exactly right, over-recorded, under-recorded.
- **Portable** Take an answer written for one side to the other side unchanged, without calling the model again, and lower it by the same rules: how many are still right, and how many tasks are right on both sides with one answer.
- **Reasons for failure** Unfinished answers listed by reason.
- **Usage** The actual input and output the API returned, the actual cost, and the number of each stop reason.

## 8　Size and cost

<!--table:design.sizes-->
||Tasks|Of which confirmatory|Calls|Estimated cost|Cost at the limit|
|---|---:|---:|---:|---:|---:|
|Pilot|9|7|90|3.22 USD|7.72 USD|
|Formal|90|70|900|32.17 USD|77.17 USD|

A task has two sides and five arms, so the number of calls is <!--n:design.callsPerTask-->ten times the number of tasks. The sides that should stop number <!--n:design.pilotStops-->2 in the pilot and <!--n:design.formalStops-->20 in the formal study.

- The model under test is <!--n:design.model-->`claude-opus-5-5` at thinking effort <!--n:design.effort-->`medium`, with an answer limit of <!--n:design.maxTokens-->8,000 tokens per call, thinking included, through the batch interface. This model's thinking is adaptive and the interface does not accept sampling parameters, so there is no such thing as “set the temperature to 0”: the same request sent again may get a different answer. Each request is sent once.
- The estimated cost is computed at <!--n:design.inputPrice-->4 USD per million input tokens, <!--n:design.outputPrice-->20 USD per million output tokens, and half price for batch. Input is estimated at one token per 3 UTF-8 bytes: <!--n:design.pilotInput-->259,572 for the pilot and <!--n:design.formalInput-->2,586,530 for the formal study. Output is estimated at <!--n:design.expectedOutput-->3,000 per call. The formal tasks do not exist until the seed is fixed, so their input volume is estimated by generating tasks of the same size with the pilot's seed. The actual usage is what the API returns.
- The cost at the limit means every call uses up its <!--n:design.maxTokens-->8,000 output tokens. One formal run plus two pilots comes to <!--n:design.withPilots-->92.61 USD at the limit, within the budget of <!--n:design.budget-->100 USD.
- There is no backup model. An answer that is refused or truncated counts as unfinished, and the question is not asked again with another model.

<!--n:design.perKind-->10 per kind is chosen because anything larger could not keep to the budget: at <!--n:design.nextPerKind-->12 per kind the same total is <!--n:design.nextWithPilots-->108.05 USD. The cost and the power of H2 for the same design at other sizes are given below, for reference when setting the budget. The two numbers on either side of a slash correspond to the two thresholds <!--n:design.strict-->0.025 and <!--n:design.loose-->0.05.

<!--table:design.otherSizes-->
|Tasks per kind|Confirmatory tasks|Calls|Estimated cost|Cost at the limit|Limit with two pilots|The most tasks `literal/none` can succeed on alone|Probability H2 is supported when both rates are 0.95|When both are 0.9|
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|8|56|720|25.74 USD|61.74 USD|77.18 USD|1 / 1|0.518 / 0.695|0.375 / 0.493|
|10|70|900|32.17 USD|77.17 USD|92.61 USD|2 / 2|0.649 / 0.784|0.455 / 0.579|
|12|84|1,080|38.61 USD|92.61 USD|108.05 USD|2 / 3|0.742 / 0.853|0.525 / 0.663|
|16|112|1,440|51.48 USD|123.48 USD|138.92 USD|4 / 5|0.865 / 0.939|0.658 / 0.775|

## 9　What is frozen and where the seed comes from

The files below decide what is sent to the model and how answers are scored. Once the seed is fixed, they are not changed.

<!--list:frozen.files-->
- All modules under `compile/lib/`: task generation, labels, prompts, parsing, scoring, statistics, the reference evaluation, and the layer that calls circle-hub.
- `compile/study.mjs` and `compile/anthropic.mjs`.
- `compile/pilot.json` and `compile/plan.json`. The latter records all parameters of the formal design except the seed, and a test guarantees that it agrees with `compile/confirmatory.json`, so changing any parameter changes it.
- `compile/hub-notes.json`, the notes captured from the current Hub.
- `compile/prereg.md` and `compile/prereg.zh.md`, the two language editions of this page.
- `skills/parameter-binding/SKILL.md` and `skills/parameter-binding/references/design.md`, which the prompts of the two skill arms read.

The best practice, the grounds page and their records of counts are not in the set and can be corrected at any time.

The seed of the formal study is the full hash of the last commit on the main branch that changed the files above.

```sh
git log -1 --first-parent --format=%H origin/main -- compile/lib compile/study.mjs compile/anthropic.mjs compile/pilot.json compile/plan.json compile/hub-notes.json compile/prereg.md compile/prereg.zh.md skills/parameter-binding/SKILL.md skills/parameter-binding/references/design.md
```

Nobody knows this hash before the merge, so the formal tasks exist only after the design and the code are final. Put it into the `seed` of `compile/confirmatory.json` and commit it on its own. That commit changes only this one file and comes before the first formal call. After that anyone can check the seed with the same command, and check with `git diff` that the files above did not change between filling in the seed and publishing the results.

Two notes.

- Once the seed is fixed, any change to the files above changes the seed. Answers already received under the old seed are void, reported as such, and rerun under the new seed.
- This method guards against “look at the tasks first, then adjust the prompt”: the seed is taken from the last merge that changed the files above, and nobody knew that merge's hash in advance. It is not a cryptographic commitment: one can choose the hash by merging repeatedly. The merge is done by the project owner on the web page, and each one leaves a public record. If the files above still need a revision after the pilot, the revision goes through one new merge, and the reason is written into the revision record.

Until the seed is fixed, this page and all the files can be changed. From the pilot's first call to a model, every change is recorded in the [revision record](#revision-record) together with its reason.

## 10　Order of execution

1. The project owner adds the API key as the environment variable <!--n:design.keyVariable-->`CIRCLE_STUDY_ANTHROPIC_API_KEY` of the cloud environment. The key is not written into a file, a commit or a conversation. The variable name is specific to this study and not a generic name that other tools also read.
2. Prepare the latest Hub checkout and data as in [Recompute](README.md#recompute). Run the current pilot before taking the confirmatory seed. This is when the sending script connects to the API for this run.

   ```sh
   node compile/study.mjs requests compile/pilot.json requests.jsonl circle-hub
   node compile/anthropic.mjs submit compile/pilot.json requests.jsonl batch.json --send
   node compile/anthropic.mjs fetch batch.json responses.jsonl
   node compile/study.mjs score compile/pilot.json responses.jsonl circle-hub
   ```

3. Manually review the pilot's labels, as described in section 4.
4. Revise for what the pilot exposed: errors in the scripts, vague places in the prompt that make answers come in the wrong form, the output limit, the size. The arms' results in the pilot are not used to test hypotheses. If necessary, run the pilot again after the revision.
5. Merge into the main branch. If it has been merged before, merge the revisions made after the pilot once more. Then take the seed as in section 9, fill it in and commit.
6. Run the formal study. The commands are those of step 2 with the design file replaced by `compile/confirmatory.json`, and one batch sends all <!--n:design.formalCalls-->900 requests.
7. Publish. The requests, the batch id, all answers with their usage and stop reasons, and the scoring report go into `compile/results/`, and the conclusion is written back to “The untested half” of the [best practice](README.md). Publish in the same format whether or not the results support the hypotheses.

## 11　How deviations are handled

- **A request has no answer** A request that errored, expired, was refused or was truncated counts as unfinished and stays in the denominator; it is not sent again by itself.
- **The whole batch has no result** For example, the API rejected the format of the requests. Then there is not one answer, and sending again after the correction is not a deviation. If what has to change is a frozen file, change the seed as in section 9. The pilot comes before the seed is taken so that problems of this kind show up before the seed is fixed.
- **Truncation** If the pilot has any answer that was truncated by the output limit, raise the limit before the seed is fixed and recompute the size so that the cost limit of section 8 is still within the budget.
- **Too many transport failures** When more than one tenth of the requests of an arm are unfinished because of errors or expiry, the primary analysis is unchanged, and a result with those tasks removed is reported in addition.
- **Analyses outside the plan** May be done, always marked as post hoc exploration.
- **This page** Not changed after the seed is fixed. Deviations are written into the results and the pre-registration is not changed afterwards.

## 12　What the study can and cannot show

- **The cases state the identities.** The description of every step has something like “web service (TCP <!--n:generator.examplePort-->8443)”. The study measures whether a model can write the stated identities into declarations, tell what should change from what should stay, and stop when it should; not whether it can guess the identity from vague text. Real cases are often not written this clearly, that part is harder, and this study does not cover it.
- **One model, one thinking effort, one version of the prompt.** The conclusion is not extended to other models and settings.
- **Only the first delivery is measured.** There is no rework round. A first delivery that is worse and catches up after rework is not seen in this study.
- **Synthetic tasks.** The environment has only four devices, a case has at most four steps, and the nine kinds of task were chosen to follow the propositions. The counts show who is right and who is wrong in a given situation, not proportions in real cases.
- **The same author.** The task generator, the labels, the historical comparison, the prompts and the propositions come from the same place. The manual review covers only the labels, not the choice of tasks.
- **Addresses only.** Other parameters such as ports, names and row numbers are not touched.
- **Even if H1 is supported, it only shows that the cost of “identities that cannot be written” was realised on this model.** Whether this way of writing delivers more correct automation on a real environment requires separate execution evidence.

## 13　Open decisions

To be decided by the project owner before the seed is fixed. The value in brackets is the present default, and without a change it is carried out as the default.

1. **The model under test and the thinking effort** (<!--n:design.model-->`claude-opus-5-5`, <!--n:design.effort-->`medium`). They should match the setting that compiles cases in production, or the conclusion will not line up.
2. **Budget and size** (<!--n:design.budget-->100 USD, <!--n:design.perKind-->10 per kind). See the table in section 8.
3. **Non-inferiority margin** (<!--n:design.margin-->10 percentage points). It answers: for the sake of portability and checkability, how much worse may the first delivery be at most. The smaller the margin, the more tasks are needed.
4. **Labeler** (not decided). It needs a person who has not seen the task generator's code. The workload is <!--n:design.pilotSides-->18 sides for the <!--n:design.pilotTasks-->9 pilot tasks and <!--n:design.auditSides-->24 sides for the <!--n:design.auditTasks-->12 formal tasks.

## Revision record

- 2026-12-17　First draft. No model called yet.
- 2026-12-17　The pilot is run once on each of two candidate models, `claude-haiku-5-5` and `claude-sonnet-5-5`, with the thinking effort unchanged. This was the project owner's suggestion when the key was added, and corresponds to item 1 of section 13. The two designs are [`results/pilot-haiku-5-5/design.json`](results/pilot-haiku-5-5/design.json) and [`results/pilot-sonnet-5-5/design.json`](results/pilot-sonnet-5-5/design.json); they differ from `compile/pilot.json` only in the model name and the price, and the two models receive requests identical word for word. The commands of step 2 of section 10 are unchanged, with the design file replaced by these two. The pilot's results are still not used to test hypotheses; they get one more use: to let the owner decide which model the formal study uses. The model is chosen before the formal tasks exist, so choosing this way does not affect the formal tests, and the conclusion is limited to the model chosen. `compile/pilot.json`, the formal design and the cost of section 8 are for now still written for the original default model, and are revised together once the model is fixed. No model had been called when this entry was written.
- 2026-12-17　The first pilot is done and recorded in the [study record](results/README.md). All <!--n:pilot1.trials-->90 requests of each model came back, with no error, truncation or refusal. It exposed two problems that have nothing to do with the ways of writing being compared and that would put failures of form on the account of one arm, so they are fixed before the rerun.
  - **The prompt did not say how steps are written.** The case writes `[client.shell]`, and the answer has to write object and method apart, but how to split was not said. <!--n:pilot1.dotted-->20 answers of <!--n:pilot1.haiku-->`claude-haiku-5-5` wrote the object as <!--n:pilot1.shellObject-->`client.shell` or <!--n:pilot1.commandObject-->`dut.command`, and all were counted unfinished for the wrong shape. <!--n:pilot1.twice-->3 answers of <!--n:pilot1.sonnet-->`claude-sonnet-5-5` wrote it that way first and corrected it in the same answer. Change: the prompt the five arms share gets a paragraph “How the case is written”, and the notes of object, method and after in the answer shape now point to that notation.
  - **The parser knew only one object.** The <!--n:pilot1.twice-->3 answers above each had two objects; the old parser read from the first brace to the last, could not read them, and counted them unfinished. Change: take the last JSON object in the answer that has `handling`. Recomputing the first pilot with the changed parser leaves the result of `claude-haiku-5-5` unchanged, and the tasks of <!--n:pilot1.sonnet-->`claude-sonnet-5-5` on which <!--n:pilot1.arm-->`literal/none` is right on both sides go from <!--n:pilot1.unread-->6 to <!--n:pilot1.read-->8.
  - Also new is `node compile/study.mjs usage`, which computes the actual cost from the usage the API returned. It does not affect the requests or the scoring.

  The prompt is longer, so the byte counts of [section 2](#2five-arms) and the input volume and cost of [section 8](#8size-and-cost) are recomputed.
- 2026-12-17　The second pilot is done, with the prompt and the parser changed in the previous entry, and is recorded in the [study record](results/README.md#the-second-pilot). All <!--n:pilot2.trials-->90 requests of each model came back, none of the <!--n:pilot2.answers-->180 answers is unfinished, and the two problems of the previous entry did not appear again. This time no frozen file was changed.
- <!--item:explore.entry-->2026-12-17　Two exploratory arms are added, to answer with data two ways of working that the project owner raised: giving only a warning for each address at check time without stopping anything, and replacing addresses with placeholders, letting the model declare an intent and a program then check the intent and the value. They are not part of the tests of [section 6](#6primary-analysis), they do not change the requests or the scoring of the five arms, their results are reported separately, and they are only used to decide whether these ways of working are worth putting into the formal design. The code is in `compile/explore/` and is not in the frozen set. The tasks are the pilot's tasks plus one family of negative tests that the generator does not have: the case has one address that is deliberately wrong, and the reference answer is that it stays as written on both environments.
  - **A review round.** A plan that has already been delivered is shown to the model once more, with one of <!--n:explore.conditions-->three accompanying messages. `recheck` asks it only to re-read against the case and the inventory. `tint` gives one warning in the same words at each address of the delivered plan, without stopping anything. `facts` writes at the same places the facts the program knows: whether the address is one the author originally wrote, whether it is in this environment, which device's interface it is, what services are registered on it, and for each declaration how many candidates there are and which one the program took. The drafts reviewed have two sources: the model's own answer of the first round, and plans written by stand-in policies (one that read it right, one that copied it as it was, one that wrote only a role, one that substituted the address to keep too, one with a wrongly written service condition). Two things are looked at: how many of the originally wrong become right, and how many of the originally right become wrong.
  - **Placeholders with intent.** Every address in the case is replaced with a numbered placeholder. The model does not rewrite the steps; it only declares for each placeholder an intent, an object and a condition that narrows the object, and writes the value this environment should have. The same answer is read under <!--n:explore.modes-->four rules: `written` does no checking; `lenient` rejects only when the check proves the value wrong; `strict` also stops when the candidates are not unique and the declaration does not say any one will do; `filled` does not use the value the model wrote and has the program compute it from the declaration. One call shows what each rule stopped additionally and what it stopped wrongly. The family of negative tests is run on the three arms `literal/none`, `role/none` and `service/none` at the same time, for comparison.
  - To this end two frozen files were changed, and neither affects the existing requests or scoring: the batch requests of `compile/anthropic.mjs` can carry a ready-made multi-turn conversation, and the stand-in in `compile/lib/policies.mjs` gives the negative test's address a name.

  The two models each have a design, in [`results/explore-haiku-5-5/design.json`](results/explore-haiku-5-5/design.json) and [`results/explore-sonnet-5-5/design.json`](results/explore-sonnet-5-5/design.json). These two arms had not yet called a model when this entry was written.

- 2026-12-20　Three changes came with merging this study into the main branch of the repository after the pilots; no result, design parameter or scoring rule changed. First, the skill text the two skill arms read changed on the main branch (the terminology remediation merged on 2026-12-19), so the system prompts of `role/skill` and `service/skill` grew from 11,127 and 11,544 bytes to 12,025 and 12,442; `compile/plan.json` was recomputed with `node compile/study.mjs record`, and the byte counts of [section 2](#2five-arms) and the input volumes and costs of [section 8](#8size-and-cost) follow. The pilots ran on the earlier text, and their recorded answers are unchanged. Second, the pages of `compile/` are now English at the usual paths with the Chinese pages as `.zh.md` siblings, as in the rest of the repository, and `compile/prereg.zh.md` is in the frozen set of [section 9](#9what-is-frozen-and-where-the-seed-comes-from) together with `compile/prereg.md`. Third, the note in `compile/pilot.json` was reworded to follow the terminology rules of the repository (curved quotation marks instead of corner brackets, and the current word for “check”); no request, design parameter or scoring rule reads the note, and `compile/plan.json` does not change with it.
- 2026-12-20　The figures the tests read are now marked in the pages, so that no test matches a sentence: a comment that a renderer does not show stands before each figure and before each table of figures (see `tests/figures.mjs`), and the tests compare each marked figure with the one the scripts recompute. This page, its Chinese sibling and the other pages of `compile/` carry the markers; no visible text, request, design parameter or scoring rule changed.
- 2026-12-20　The field notes in the prompts are now in English, and the two pilots are to be run again. The nine field notes of `compile/lib/prompt.mjs` were in Chinese, eight copied from circle-hub at the pinned revision and one written for this study, but a text the model reads is English. circle-hub has since written its own notes in English, so the eight are now copied word for word from its revision `6a42dc6` (circle-hub 0.5.35, named `NOTES_REVISION` in `compile/lib/hub.mjs`) and the ninth is translated. The plan lowering, the scoring and `compile/hub-candidate.patch` stay on the pinned revision: the plan-lowering module changed after it, and the patch no longer applies to the later one. The four arms that carry the notes have longer system prompts, so `compile/plan.json` was recomputed with `node compile/study.mjs record`, and the byte counts of [section 2](#2five-arms) and the input volumes and costs of [section 8](#8size-and-cost) follow. The two recorded pilots ran with the Chinese notes. Their answers and scores are kept as they were and say nothing about the English prompt, so the pilot is to be run again on each candidate model, with the commands of step 2 of [section 10](#10order-of-execution), before the seed is taken.

- 2026-12-21　The study follows the latest merged Hub. The role and service arms now share its actual lowering implementation and differ by the fields the writer may declare. The captured notes and the generated design are updated together. The archived patch, previous counts and model answers remain attached to their historical comparison, and the current pilots are pending. The exploratory entry points in `compile/explore/run.mjs` also use the current checkout to generate requests, review drafts and score their deliveries.
- 2026-12-26　The captured field notes, the latest Hub observations and the generated plan are refreshed to follow the new revision of circle-hub, and the Hub adapter skips steps added by lowering and accepts a lowering result that omits review flags. The newly added subnet note is not included in the study prompts, and the research questions, arms and decision rules are unchanged.

## References

- Berger, R. L., Boos, D. D. (1994). P values maximized over a confidence set for the nuisance parameter. *Journal of the American Statistical Association* 89(427), 1012–1016.
- Clopper, C. J., Pearson, E. S. (1934). The use of confidence or fiducial limits illustrated in the case of the binomial. *Biometrika* 26(4), 404–413.
- Holm, S. (1979). A simple sequentially rejective multiple test procedure. *Scandinavian Journal of Statistics* 6(2), 65–70.
- Sidik, K. (2003). Exact unconditional tests for testing non-inferiority in matched-pairs design. *Statistics in Medicine* 22(2), 265–278.
- Tango, T. (1998). Equivalence test and confidence interval for the difference in proportions for the paired-sample design. *Statistics in Medicine* 17(8), 891–908.
