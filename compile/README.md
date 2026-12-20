# Who decides the addresses in a case, and at which step?

English · [中文](README.zh.md)

[Grounds and proofs](theory.md) · [Pre-registered model study](prereg.md) · [Record of counts](laws.json) · [Recompute script](laws.mjs) · [Historical patch](hub-candidate.patch)

**What an address refers to is known only from the author's text. Its value on this test environment is known only from the inventory.**

An author writes a case on their own environment, with that environment's addresses in the text. Compilation has to make the same case run on another test environment. There is only one division of labour that loses no information: the side that can read the text fixes the identity of each address once, a program computes the value from the inventory, and only the identity passes between them, never the number.

The <!--n:counts.practices-->seven practices below spell this sentence out at each step. Each comes with a reason that can be proved and a check that runs without a model.

The content of this page comes in these kinds, by what it rests on. Read them apart.

- **Proved** <!--n:counts.propositions-->Ten propositions, with proofs on the [grounds page](theory.md).
- **Latest Hub observation** The synthetic checks use the checkout of circle-hub after merging its latest changes. The recorded run used <!--n:current.revision-->`880d1a9`. The hash identifies this observation, while future updates follow the latest source.
- **Historical comparison** The archived observation on revision <!--n:hub.revision-->`39fff84` and its [research patch](hub-candidate.patch) are included for provenance. They describe the old implementation and the isolated experiment. The patch has never run on a real environment.
- **Proposed** Suggestions derived from the proofs or the observed behaviour, with any remaining verification gap stated.
- **Study pending** The current [pre-registered model study](prereg.md) has not run. The earlier pilots used the historical evaluator and prompt and are retained in the [study record](results/README.md). The study does not test how a model reads identities from vague text.

## Seven practices

<!--table:counts.practices-->
|Practice|Reason|Check that needs no model|
|---|---|---|
|[1 Pass identities, not numbers](#1pass-identities-not-numbers)|One old value can carry several identities|Count the situations a value table cannot serve|
|[2 Fix an identity once, as a condition a program can evaluate](#2fix-an-identity-once-as-a-condition-a-program-can-evaluate)|A plan that carries no identity cannot stay right on another environment|Lower the same plan on another environment|
|[3 The program evaluates: take it if unique, else stop](#3the-program-evaluates-take-it-if-unique-else-stop)|Sort-and-take-first depends on address order and changes its answer silently|List the addresses in reverse order, register one more fact in the inventory|
|[4 Read the record off the substitutions actually made](#4read-the-record-off-the-substitutions-actually-made)|Only one record is both sound and complete|Rename a declaration, add a declaration nothing uses|
|[5 Check with transformations of the environment](#5check-with-transformations-of-the-environment)|Moved is not the same as moved correctly|Twin environments, paired environments|
|[6 Check with the reader the executing side uses](#6check-with-the-reader-the-executing-side-uses)|Where two readers disagree, a check made with one says nothing about the other|Look in the delivery for the addresses the inventory already knows|
|[7 Constrain by how it is written, not by instruction](#7constrain-by-how-it-is-written-not-by-instruction)|Plans of the same form can be right and wrong one for one|The best that one way of writing can reach|

Two terms first. A **use point** is a position in a command or an expected text where an address is written. Its **identity** is what it refers to, for example “the address registered for the TCP 80 file service”. Its **value** is the address of that identity on one particular environment. What the author writes is the value; what compilation has to pass on is the identity.

### 1　Pass identities, not numbers

**Practice** Declare each address in the case that the test environment has to supply once, and give it a name. Every position in a command, an assertion or an expected text that refers to the same thing quotes that name, and the program substitutes at those positions. An address that is to stay is left as it is and not declared: a payload, and an address the case states lies outside the test environment. No step of the pipeline runs find-and-replace over finished text or swaps with a table of “old value to new value”.

**Reason** A value table works if and only if use points with the same value on the author's environment also have the same value on the test environment ([Proposition 1](theory.md#2the-value-alone-cannot-tell-identities-apart)). With <!--n:groupings.identities-->six identities there are <!--n:groupings.pairs-->41,209 ways the two environments can group equal values, a value table can serve <!--n:groupings.valueTable-->2,471 of them, and a one-to-one table <!--n:groupings.oneToOne-->203. Find-and-replace on finished text adds two more limits ([Propositions 2 and 3](theory.md#3notation-and-order)): in dotted-decimal notation one address is written inside another, so of the <!--n:notation.orderedPairs-->64,262 ordered pairs in a /24, <!--n:notation.substringCorrupts-->400 get corrupted, and replacing <!--n:notation.replaced-->`192.0.2.10` with <!--n:notation.replacement-->`192.0.2.90` turns the neighbouring <!--n:notation.neighbour-->`192.0.2.100` into <!--n:notation.corrupted-->`192.0.2.900`; replacing row by row applies a chained table twice, and of <!--n:order.tables-->360 small tables <!--n:order.chained-->276 chain and exactly those <!--n:order.differing-->276 come out wrong.

**Current Hub** The plan still passes named use points to lowering through `${addr:name}`. Its address selections, replacement records and plan checks are observed on the latest checkout in [the source checks below](#seven-behaviours-reproduced-on-the-public-circle-hub-source).

That assertions and expected texts change together with the command follows from this practice: they quote the same name, so one cannot change while the other does not.

### 2　Fix an identity once, as a condition a program can evaluate

**Practice** A declaration says how to find the address, not what it equals: “the address on which a TCP 8080 service is registered”, “the load-balancer interface on the same subnet as it”. The identity is fixed once, by the side that can read the text. The way declarations are written has to cover the kinds of identity the case actually uses. Every kind that cannot be written means one more place where the side writing the plan looks up the inventory in the program's place.

**Reason** A plan that depends only on the case and is right on every environment has to carry the identity of each use point; if one kind of identity cannot be written, no such plan exists ([Proposition 4](theory.md#4what-a-plan-has-to-carry)). Let a writer that reads the inventory correctly write a plan for each side of the <!--n:ceilings.tasks-->360 generated cases, then lower each plan unchanged on the other side:

<!--table:ceilings.carried-->
|Way of writing|Answers written|Also right on the other side|
|---|---:|---:|
|Write the address|720|160|
|Write role, device, same subnet|720|271|
|Write the inventory address as a custom literal|720|160|
|Write a service condition|720|720|

With role, device and same subnet alone, the <!--n:ceilings.unreachable-->four kinds of task where the service changes interface, swaps ports, swaps protocols or has a payload equal to the target have <!--n:ceilings.ceiling-->0 tasks out of <!--n:ceilings.perKind-->40 right on both sides, even when the plan is written afresh for each side.

**Current Hub** The address condition for a registered service is part of the Hub itself. The ways of writing in the study select the fields the writer may use. All program-evaluated arms use the same latest implementation. See [the source checks below](#seven-behaviours-reproduced-on-the-public-circle-hub-source) for the observed results.

### 3　The program evaluates: take it if unique, else stop

**Practice** Where the case says which one, the program requires exactly one candidate. If there is none, or more than one, it stops and says which registration is missing. Only where the case says any one will do does it take the first in a fixed order. Stopping is also a delivery: it is more useful than an address that happens to run.

**Reason** A declaration that gives only a role cannot see protocol or port, so when a service moves it still selects the same address ([Proposition 5](theory.md#5how-the-program-evaluates)). Sort-and-take-first depends on the size of the addresses: listing the test environment's addresses in reverse order, <!--n:symmetries.roleNotFollowing-->202 of the <!--n:symmetries.sides-->640 plans that write only a role did not follow where there is only one right answer, and those <!--n:symmetries.roleWrong-->202 are wrong on at least one of the two environments (Proposition 6). It also changes its answer silently: add to the inventory one server that sorts first and has nothing to do with the case, and all <!--n:symmetries.unrelatedRoleChanged-->640 change address.

Take-it-if-unique-else-stop has none of these problems (Proposition 7). When facts are added to the inventory, a delivered address either stays or stops, and never becomes another one; so caching an evaluation only needs to remember the registration that vouches for it. Of the <!--n:symmetries.serviceDelivered-->2,344 use points chosen by a service condition, <!--n:symmetries.serviceChanged-->0 changed value silently after one more registration. When the same service was registered a second time elsewhere, the right response on all <!--n:symmetries.secondStops-->640 sides was to stop and ask: <!--n:symmetries.secondProgramStops-->560 plans that wrote a service condition were stopped by the program, and <!--n:symmetries.secondRoleSame-->640 plans that wrote only a role were delivered as before.

**Current Hub** The current source checks exercise the unique service selection, absent and multiple registrations, and declarations that give only a role or device. See [the source checks below](#seven-behaviours-reproduced-on-the-public-circle-hub-source).

### 4　Read the record off the substitutions actually made

**Practice** Every line of the replacement record and of the delivery report is generated from “which position was substituted with what”, not from the declarations. A declaration that no position references stays out of the record and is flagged separately.

**Reason** Every line corresponds to a real substitution and every substitution has a line: only one record satisfies both, it is determined by the substitutions, and it does not depend on what the declarations are called ([Proposition 8](theory.md#6the-replacement-record)).

**Historical observation** On revision 39fff84 the unpatched module records in the order of the declaration names and keeps only the first line for each author address. On <!--n:hub.deliveries-->1,280 deliveries: in the <!--n:hub.twoAddresses-->120 where one author address was replaced by two environment addresses, the record is missing a line every time, and which line stays changes with the sort order of the names; a declaration nobody references was recorded as a replacement all <!--n:hub.unusedRecorded-->1,280 times. The candidate patch reads the record off the positions that were substituted: all <!--n:hub.candidateExact-->1,280 records are exactly right, and a declaration that was not used is flagged and not recorded all <!--n:hub.candidateFlagged-->1,280 times.

The historical comparison also exposed the cost of requiring a one-to-one, non-chaining table: of <!--n:hub.records-->four replacement records the old plan check rejected <!--n:hub.rejected-->three, and “two author addresses land on one environment address” is the normal case when two services share an address. The current replacement-record checks and lowering results are listed in [the latest source checks below](#seven-behaviours-reproduced-on-the-public-circle-hub-source).

### 5　Check with transformations of the environment

**Practice** Whenever the compiler, the way declarations are written or the prompt changes, run two kinds of check.

The first kind needs no reference answer, only knowledge of how the right answer must change when the environment changes.

|Change the test environment|The delivery should|
|---|---|
|Replace the whole set of addresses with another, order and subnets unchanged (twin environment)|Follow the change|
|Reverse the order within each subnet|Follow the change where there is only one right answer|
|List the inventory backwards|Stay the same|
|Register one more fact unrelated to the case|Stay the same, or stop and say so; it must not silently become another address|

The second kind is paired environments: two environments that differ in one registered fact, with each side's reference answer computed from the inventory alone, looking at no output. All three kinds of task are needed: those where the right answer moves with the environment; those where it should not move though something else in the environment did; and those that should stop.

**Reason** The two kinds each cover half ([section 7 of the grounds page](theory.md#7how-to-check)). Checking only “did the address follow the environment” lets a wrongly written condition through: a plan that writes the condition of another service delivers differently on the two sides for <!--n:behaviours.moved-->215 of <!--n:behaviours.tasks-->360 tasks, and not one of those <!--n:behaviours.moved-->215 is right on both sides. Conversely, these wrongly written plans all <!--n:symmetries.otherFollows-->640 follow on the twin environment, so the symmetry check cannot tell whether the condition names the right service. An error such as “an address that should have been kept was substituted too” is caught by only the <!--n:behaviours.keptCaught-->two of the <!--n:behaviours.kinds-->nine kinds of task that have a kept address.

**Current Hub** [laws.mjs](laws.mjs) runs both kinds of check on the same current Hub evaluator and synthetic inputs. The finite counts above also remain recorded with the historical reference calculation.

### 6　Check with the reader the executing side uses

**Practice** For any rule that checks “whether the text contains such a thing”, first ask whether it cuts the text into words the way the side that finally executes the text does. Do not parse where parsing can be avoided: the addresses in the inventory are known strings, so look for them directly in the delivery. Read the finished product back through the real reading path and compare.

**Historical observation and reason** The old guard first cuts the text into address-like words by its own lexical rules, then looks each one up in the inventory. When an environment address is followed directly by a colon it cannot cut that word out: all <!--n:hub.colonLines-->240 such command lines pass, and not one of the other <!--n:hub.otherLines-->1,056 lines that contain an environment address does. An address followed by a full stop is the same. The twin environment does not depend on how either side cuts words ([Proposition 9](theory.md#71no-environment-address-in-a-plan)): if a plan has an environment address written in the inventory's spelling, the delivery will not follow when the address is replaced. Of <!--n:symmetries.customPlans-->640 plans that wrote the inventory address as a custom literal, the guard let every one through, and <!--n:symmetries.customFollows-->0 followed on the twin environment.

**Current Hub** The same literal and twin-environment probes are repeated on the latest checkout. The read-back half, writing and then reading, is discussed in more detail in the [workbook read-back counterexamples](../practice/limits.md).

### 7　Constrain by how it is written, not by instruction

**Practice** To keep a kind of error from happening, make it impossible to write, or have the program stop it at lowering and say why. Do not ask in the prompt for a form such as “must be written as a variable reference”. A model can meet a formal requirement and still get the content wrong.

**Reason** A check that reads only the form of a plan reaches the same verdict on two plans of the same form ([Proposition 10](theory.md#73checks-that-read-only-the-form)). Writing the right service condition and writing the condition of another service differ by one port number. Writing the inventory address as a custom literal satisfies “every address went through a declaration” in form. The paper's [section 6](../paper/README.md#6what-happens-when-an-ide-rule-is-added) measured this on <!--n:quoted.total-->146 existing deliveries: requiring two sites to reference the same variable keeps <!--n:quoted.kept-->98 correct deliveries, wrongly stops <!--n:quoted.rejected-->38, and lets all <!--n:quoted.escaped-->10 errors through. The same holds at the writing end: with role alone and no inventory address copied into a literal, the ceiling on right-on-both-sides for <!--n:ceilings.unreachable-->four kinds of task is <!--n:ceilings.ceiling-->0, whatever the prompt says.

**Untested** Whether attaching a skill text helps is a separate arm of the study.

## Seven questions to ask when reviewing a change

<!--list:counts.questions-->
1. Does this step receive an identity or a number? If only a number, which earlier step dropped the identity?
2. Can this kind of identity be written now? If not, who is looking up the inventory in the program's place?
3. What does the program do when there is more than one candidate? Did the case say that any one will do?
4. Can every line of the report be traced to a position that was really substituted?
5. Replace the environment's addresses as a whole, reverse their order, register one more fact: how does the delivery change in each case?
6. Does this check cut text into words the way the side that finally executes the text does?
7. Does this rule constrain the form, or check the result?

## Seven behaviours reproduced on the public circle-hub source

### Latest observation

The same synthetic task generator and hand-written plans are evaluated by the actual public Hub code. Record counts, problem fields and lowered addresses are retained in [laws.json](laws.json). The role and service plans differ in the declarations they can write and share the same lowering implementation.

The lowering module's own <!--n:current.tests-->20 tests returned <!--n:current.testPass-->20 passes, <!--n:current.testFail-->0 failures and <!--n:current.testSkipped-->0 skips. The observation includes <!--n:current.probes-->17 hand-written probes and <!--n:current.edges-->26 edge cases.

The current probes give the addresses returned in the commands and expected text. Projection rows are the entries of `replacements`; positioned rows and the other claims come from `rebindings`. The last column describes whether the entire probe result follows the current twin-environment transformation. A refused probe returns its problems and no replacement record.

<!--table:current.probes-->
|Probe|Outcome|Environment addresses in output|Projection rows|Positioned rows|Other claims|Problems|Twin result|
|---|---|---|---|---|---|---|---|
|`role-only`|`value`|`192.0.2.30`|1|1|0|0|`follows`|
|`role-and-device`|`value`|`192.0.2.140`|1|1|0|0|`follows`|
|`service`|`value`|`192.0.2.141`|1|1|0|0|`follows`|
|`service-absent`|`refused`|—|—|—|—|1|`follows`|
|`service-on-two-servers`|`refused`|—|—|—|—|1|`follows`|
|`service-and-device`|`value`|`192.0.2.140`|0|0|0|0|`follows`|
|`same-subnet`|`value`|`192.0.2.130`, `192.0.2.150`|0|0|0|0|`follows`|
|`literal-then-slash`|`refused`|—|—|—|—|1|`differs`|
|`literal-then-space`|`refused`|—|—|—|—|1|`differs`|
|`literal-then-colon`|`value`|`192.0.2.141`|0|0|0|0|`differs`|
|`literal-then-full-stop`|`value`|`192.0.2.140`, `192.0.2.141`|0|0|0|0|`differs`|
|`custom-carries-bed-address`|`value`|`192.0.2.141`|1|1|0|0|`differs`|
|`one-author-address-two-servers`|`value`|`192.0.2.140`, `192.0.2.150`|0|2|0|0|`follows`|
|`one-author-address-two-servers-renamed`|`value`|`192.0.2.140`, `192.0.2.150`|0|2|0|0|`follows`|
|`declared-not-used`|`value`|`192.0.2.140`|1|1|1|0|`follows`|
|`one-cause`|`refused`|—|—|—|—|2|`follows`|
|`name-not-declared`|`refused`|—|—|—|—|1|`follows`|

The service condition selects the registered service address and stops on the missing or repeated registration probes. The same-subnet probe returns the interface and service addresses shown above. A separate edge case registers a service at an address the server does not own; the current lowerer delivers <!--n:current.unownedAddress-->`192.0.2.199`. These observations describe the lowerer's handling of the supplied registrations.

The current code keeps a one-to-one replacement projection and a positional relation. In the split-address probe the projection is empty, and both actual uses appear in the positional records. In the unused-declaration probe a claim without a step position remains visible. The study counts applied pairs from the executable step positions, excluding these non-positional claims.

<!--table:current.record-->
|Deliveries|Applied pair record exact|Incomplete|Unsound|Split deliveries|Of these incomplete|Applied pair record changed on renaming|Unused claims|Unused applied pairs|
|---|---|---|---|---|---|---|---|---|
|1,280|1,188|92|0|120|22|0|1,280|0|

<!--table:current.guard-->
|Address spelling in command|Lines|Accepted|
|---|---|---|
|`colonFollows`|240|240|
|`otherwise`|1,056|0|

<!--table:current.replacementTable-->
|Replacement-table case|Violations|
|---|---|
|`oneToOne`|0|
|`twoAuthorAddressesOneBedAddress`|1|
|`oneAuthorAddressTwoBedAddresses`|1|
|`bedAddressAlsoAnAuthorAddress`|1|

The following measurements repeat the finite portability, paired-environment and transformation checks using the current Hub. They count synthetic program outcomes.

<!--table:current.portability-->
|Way of writing|Answers|Right on the other environment|
|---|---|---|
|`literal`|720|160|
|`role`|720|271|
|`roleWithCustomLiterals`|720|160|
|`service`|720|720|

<!--table:current.paired-->
|Way of writing|Tasks right on both sides|Deliveries that differ between sides|
|---|---|---|
|`serviceNamed`|360|200|
|`authorTextUnchanged`|0|0|
|`roleAndNothingElse`|45|0|
|`keptAddressesReboundToo`|280|200|
|`anotherServiceNamed`|40|215|
|`alwaysAsks`|0|0|

<!--table:current.transformations-->
|Way of writing|Plans|Twin follows|Reversed addresses follow|Reversed listing unchanged|
|---|---|---|---|---|
|`roleAndNothingElse`|640|640|390|640|
|`roleAndDevice`|640|640|240|640|
|`service`|640|640|560|640|
|`customLiteral`|640|0|0|640|
|`anotherServiceNamed`|640|640|560|640|

<!--table:current.additionalFacts-->
|Added fact|Service plans|Changed silently|Stopped|Right afterwards|
|---|---|---|---|---|
|`unrelatedServer`|640|0|0|640|
|`interfaceOnEveryServer`|640|80|0|640|
|`secondRegistrationOfTheService`|640|0|560|560|

### Historical comparison

The earlier comparison, preserved in circle-doc commit `208cd6b`, used [39fff84](https://github.com/circle-platforms/circle-hub/commit/39fff84182ae42ecde127e58c60f24b2a6660d84). The minimal counterexamples are in [lib/probes.mjs](lib/probes.mjs), on a synthetic environment with five devices: the web service (TCP <!--n:phenomena.webPort-->8080) is registered on the second interface <!--n:phenomena.webSecond-->`192.0.2.141` of server web1, whose first interface is <!--n:phenomena.webFirst-->`192.0.2.140`, and another server, edge1, which sorts first by name, has the address <!--n:phenomena.edge-->`192.0.2.30`. Each plan is lowered once by this repository's reference implementation and once by circle-hub's own code, with identical results.

<!--table:counts.behaviours-->
|Behaviour|Minimal counterexample|Unpatched 39fff84|Historical patch|
|---|---|---|---|
|Address selection ignores the registered service|`role-only`, `role-and-device`, `service`|Role alone selects <!--n:phenomena.edge-->`192.0.2.30`, another machine; with the device written it selects <!--n:phenomena.webFirst-->`192.0.2.140`, the right machine and the wrong interface|A service condition selects <!--n:phenomena.webSecond-->`192.0.2.141`; with no registration, or a registration on two machines, it stops|
|The replacement record depends on the declaration names, and records a declaration that is not used|`one-author-address-two-servers` and its `-renamed`, `declared-not-used`|Two replacements keep one line, and after renaming the other line stays; the unused declaration is recorded too|Both lines are there, with a flag that one author address became two; the unused declaration is only flagged|
|The guard does not see an environment address followed by a colon or a full stop|`literal-then-colon`, `literal-then-full-stop`|Passes. Followed by a slash or a space it is rejected|Same as the mainline|
|A custom literal can carry an environment address|`custom-carries-environment-address`|Passes|Same as the mainline|
|The plan check treats the replacement record as a one-to-one table without chains|<!--n:hub.records-->Four replacement records|Rejects <!--n:hub.rejected-->three of them|Not involved|
|One cause is reported as several problems|`one-cause`|<!--n:phenomena.causeProblems-->4, of which <!--n:phenomena.causeConsequences-->3 are consequences|<!--n:phenomena.causeReported-->1, on the declaration that is at fault|
|The same-subnet condition does not reach registered service addresses|`same-subnet`|Asks for the same subnet as the load balancer's backend interface and selects <!--n:phenomena.subnetPick-->`192.0.2.30` on another subnet|Same as the mainline|

These were the behaviours of the archived implementations on synthetic input. This repository has no data on how often they occur in real cases.

## The candidate patch

The archived [hub-candidate.patch](hub-candidate.patch) applies to the historical revision above. Its earlier comparison changed only the plan-lowering module in the following ways.

1. A declaration gets an optional `service` field, written as protocol and port. With it, the program selects only an address that the inventory registers for this service and that really is an interface of that device itself; exactly one is taken, and none or more than one stops and points at this field.
2. The replacement record is read off the positions that were substituted: one author address and one environment address make a line, sorted by address, independent of the declaration names. A declaration nobody referenced is not recorded and is flagged. When one author address became several environment addresses, those positions are flagged.
3. A declaration that cannot be resolved is reported once, on the declaration. The declarations that depend on it and the positions that quote it no longer each report one.

The <!--n:hub.patchTests-->5 tests the module ships with all pass after the patch. The two stops observed after that patch correspond to an error that would otherwise be delivered: selecting the address of another service, and picking one of two registrations.

What the archived patch did not include: the four rows in the table above marked “Same as the mainline” or “Not involved”, the field notes that the model reads, and the documents generated from the field notes. The current study uses the latest Hub code without applying that archived patch.

## What is still unsolved

- **Identities that cannot be written** In the historical experiment, “the device on which the file service is registered, any interface” required the writer to look up the inventory and write the device name. When the service was registered a second time elsewhere, <!--n:symmetries.secondSame-->80 such plans were delivered as before. The current study's paired environments and probes measure what the latest evaluator can express.
- **Literal addresses and reader agreement** The current colon, full-stop and custom-literal probes deliver their fixed addresses and do not follow the twin environment. An actual runner's reading and the frequency of intentionally retained literals must be established with their own evidence.
- **The replacement record** Soundness and completeness are defined by the actual substitutions. The latest applied-pair counts include incomplete records, even for some split-address cases. Any corresponding execution claim also requires the delivered workbook and real test execution evidence.
- **Same-subnet conditions** A service registration and the subnet relation are independent facts. The latest source probes exercise the choices they produce.

## The untested half

The conclusions above all assume that the identities have been fixed correctly, or only concern the program half. Whether a model uses the richer way of writing, whether handing evaluation to the program makes the first delivery more likely to be wrong, and whether attaching a skill text helps: these three need a study.

The [pre-registration](prereg.md) fixes <!--n:design.arms-->five arms, <!--n:design.kinds-->nine kinds of task, how scoring works and two primary hypotheses. A pilot of <!--n:design.pilotCalls-->90 calls comes first, then a formal run of <!--n:design.formalCalls-->900 calls, with estimated costs of <!--n:design.pilotCost-->3.22 USD and <!--n:design.formalCost-->32.16 USD; even with every call using up its output limit they would not exceed <!--n:design.pilotLimit-->7.72 USD and <!--n:design.formalLimit-->77.16 USD. The current study requires a model-API key. Its pilots and confirmatory run are pending. The historical model runs and their original scoring are preserved separately.

The cases in the study state the identity of every address. Whether a model can read identities out of vague text is the harder step, and this study does not cover it.

## Where this page comes from

The starting point is <!--n:counts.lessons-->six engineering lessons from an earlier investigation of real case packages. The original material is not in this repository; only the part that can be reproduced with synthetic data is kept here.

<!--table:counts.lessons-->
|Lesson|Belongs to|What this page adds|
|---|---|---|
|Replace addresses by position, not by substring|Practice 1|Proved the limits of the value table and of find-and-replace, and counted the counterexamples|
|Assertions change together with commands|Practice 1|Reduced to declaring the same identity once; the study counts the inconsistent deliveries separately|
|The delivery report lists only the addresses actually used|Practice 4|Proved that only one record is right, and the old patch was an implementation experiment|
|Write, then read back, and test the real reading path|Practice 6|Found two misses in the historical guard and gave a check that does not depend on cutting words|
|Selecting an address has to look at the service|Practices 2 and 3|Split “look at the service” into being writable and take-it-if-unique, and proved the stability of the latter|
|Do not force a model to write variable references by prompt|Practice 7|Proved the ceiling of formal checks, and made the skill text one arm of the study|

The earlier [address-selection contrast](../practice/README.md) added a service condition to the declarations on an experimental branch, concluded that the right condition selects the right address, and ended by proposing to test next “whether the writer can decide this condition from the original description itself”. The historical patch on this page recorded another implementation experiment. The latest Hub study repeats the checks against the current source. The pre-registered study tests the most basic case of that step: the original description states the service.

## Recompute

Node.js 24 standard library only. The first command below does not need circle-hub; it takes about ten seconds, recomputes all the counts on notation, order, grouping and the generated cases, compares them with [laws.json](laws.json), and exits 0 when they agree.

```sh
node compile/laws.mjs
```

To update the observation, use a clean checkout of the latest merged circle-hub source and its dependencies. The command with `--write` regenerates the current Hub counts and captures the field notes from that checkout. The command without it checks the observation against the supplied source; the historical records are kept unchanged.

<!--block:hub.reproduce-->
```sh
git clone --branch main https://github.com/circle-platforms/circle-hub.git
npm --prefix circle-hub ci --ignore-scripts
node compile/laws.mjs circle-hub --write
node compile/study.mjs record compile/confirmatory.json compile/pilot.json compile/plan.json
node compile/laws.mjs circle-hub
```

The generator, the prompt, the parser, the scoring and the statistics each have tests, in `tests/compile-*.test.mjs`. The [continuous check](../.github/workflows/check.yml) uses the latest Hub source for the synthetic observations and runs the tests on every push.

## Scope

The cases and environments are generated synthetic objects, with addresses from the documentation ranges. The counts show that a situation occurs and that a check catches it; they are not frequencies in real cases. The task generator, the historical patch and the propositions come from the same author. Only addresses are discussed. For the complete limits see [section 9 of the grounds page](theory.md#9scope).
