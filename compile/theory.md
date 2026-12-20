# The identity and the value of an address: what can be proved about case compilation

English · [中文](theory.zh.md)

[Best practice](README.md) · [Pre-registered model study](prereg.md) · [Record of counts](laws.json) · [Recompute script](laws.mjs) · [Research paper](../paper/README.md)

An author writes a case on their own environment, with that environment's addresses in the commands and expected texts. Compilation has to move it to another test environment and run it there. Part of the conclusions about this depend on neither a model nor luck: they can be proved or enumerated. This page writes only that part.

Each conclusion is in one of three layers, by what it rests on, and the layers are not mixed.

- **Proposition** Derived from the definitions; true for any case and any environment.
- **Count** Counted over generated synthetic cases or in a finite space, recomputed by [laws.mjs](laws.mjs) and recorded in [laws.json](laws.json). A count shows that the situation a proposition speaks of does occur and that a checking program does catch it; it is not a share of real cases.
- **Observation** The proofs keep their historical implementation observations and reference counts; the [latest Hub observations](README.md#seven-behaviours-reproduced-on-the-public-circle-hub-source) are separately recorded by laws.mjs.

Whether a model reads and writes what each address refers to correctly is not answered here. The [pre-registered study](prereg.md) tests the part where the identities are already stated; the current model study is pending.

## 1　Setting

**Use point** A position in a case's commands or expected texts where an address is written.

**Value** The address a use point should carry on one particular environment.

**Identity** What a use point refers to, for example “the address registered for the TCP 80 file service”, “the external log server”, “the string to be sent verbatim”. The identity decides the use point's value on every environment, so it is a function from environments to values. Semantics calls such a situation-dependent function an intension and its value in a given situation an extension (for the pair of terms see [Carnap 1947](#references)).

What the author writes is the value, and only the value on their own environment. What compilation has to deliver is the value of the same identities on the test environment.

```text
What the author wrote  echo 198.51.100.21 | nc -w 1 198.51.100.21 7
                       curl -s http://198.51.100.21:80/sample
Use points             ① echo payload   ② echo service address   ③ file service address
Author environment     all three are 198.51.100.21, one machine runs both services
Test environment               echo service registered at 192.0.2.150, file service at 192.0.2.141
Should be delivered    ① 198.51.100.21   ② 192.0.2.150   ③ 192.0.2.141
```

Identities are of two kinds. A **fixed identity** takes the same value on every environment: the payload, and an external address that the case states is not part of the test environment. The value of an **environment identity** has to be computed from the test environment's inventory. The inventory is a set of registered facts: which devices there are, of what type, their interface addresses and subnets, and which service is registered on which address and port of which device.

An environment identity has three possible outcomes on an environment: exactly one value; none, because the inventory has no such registration; more than one, while the case does not say which. In the last two situations the right first reaction is to stop and ask. A case may also say outright “any interface will do”. Then any one candidate is right, but all use points of the same identity must take the same one.

**Correct compilation** On a test environment $e$, every use point $p$ delivers the value on $e$ of its identity $\iota(p)$; use points with the same identity get the same value; when an identity has no value or more than one value on $e$, stop and say so.

This definition fixes “right” on the registered facts. If the inventory is registered wrongly, the compilation is still right by definition and the execution will still be wrong. That is another kind of problem, found by running and reading back; the paper's [section 10](../paper/README.md#10one-check-at-the-receive-end) and the [workbook read-back counterexamples](../practice/limits.md) discuss it.

Two lemmas are used again and again below.

**Lemma A (through an intermediate quantity)** Let $\varphi: S \to M$ and $g: S \to U$. There is an $h$ with $g = h \circ \varphi$ if and only if $\varphi(s)=\varphi(s') \Rightarrow g(s)=g(s')$.

Necessity comes from a function having one value. Sufficiency: group the $s$ with the same $\varphi$ value, and take for each group the common $g$ value. The paper's [section 9](../paper/README.md#9after-compilation-succeeds-how-do-you-know-the-test-is-right) uses the same lemma for observables. Read here: if a step keeps only $\varphi(s)$, the steps after it, however they are written, can all be right only if “inputs that $\varphi$ cannot tell apart have the same right answer too”.

**Lemma B (symmetry)** Let a transformation $\rho$ act on environments and answers together and preserve right and wrong: an answer $c$ is right on $e$ if and only if $\rho c$ is right on $\rho e$. Suppose there is exactly one right answer on $e$ and on $\rho e$. If a rule $f$ satisfies $f(\rho e) \ne \rho f(e)$, then $f$ is wrong on at least one of $e$ and $\rho e$.

Proof: if $f(e)$ is right on $e$, then $\rho f(e)$ is right on $\rho e$, and it is the only right answer there. $f(\rho e)$ differs from it, so it is wrong. ∎

Lemma A catches the loss of a distinction that is needed: the rule does not see enough information. Lemma B catches the use of a distinction that should not be used: the rule's output depends on something the right answer does not depend on. The use of Lemma B is that it does not need to know what the right answer is, only how the right answer moves under the transformation. In software testing this practice is called metamorphic testing ([Chen et al. 1998](#references), [Segura et al. 2016](#references)); it answers the old question of how to test when there is no ready-made reference answer ([Barr et al. 2015](#references)). One premise cannot be dropped: there is exactly one right answer. When the case allows any one, a rule that breaks the symmetry is not wrong.

## 2　The value alone cannot tell identities apart

Back to the example above. ①②③ have the same value on the author's environment and three identities. Any method that takes only the old value as input can give the same result for the three.

**Proposition 1 (value substitution table)** Let $a$ be the author's value and $c$ the right value on the test environment. There is a table $m$ from old values to new values such that $m(a(p)) = c(p)$ holds for every use point if and only if

$$
a(p)=a(q) \Rightarrow c(p)=c(q).
$$

The table can be made one-to-one if and only if the converse holds too: $c(p)=c(q) \Rightarrow a(p)=a(q)$. Registering the value use point by use point can always be done.

Proof: the first sentence is Lemma A with $\varphi = a$ and $g = c$. The second: $m$ is injective on the old values that occur, that is, different old values correspond to different new values. The third: use points themselves are all distinct. ∎

So there are three levels at which to change an address, each able to express more situations than the last.

1. Find-and-replace on the finished text. Besides the condition of Proposition 1 it is limited by notation and order; see [section 3](#3notation-and-order).
2. One value table, used only at positions where the address has already been chosen. Limited by Proposition 1.
3. Each use point is substituted on its own. Not limited in these ways.

How many situations fall outside the first two levels? Let a case have $k$ identities. The author's environment makes some of them equal in value, and the test environment makes some of them equal, each a grouping of the $k$ identities. A value table exists if and only if every group of the author's environment lies inside some group of the test environment's. It can be one-to-one if and only if the two groupings are the same.

<!--table:groupings.table-->
|Number of identities|Pairs of groupings of the two environments|Value table exists|Can be one-to-one|
|---:|---:|---:|---:|
|1|1|1|1|
|2|4|3|2|
|3|25|12|5|
|4|225|60|15|
|5|2,704|358|52|
|6|41,209|2,471|203|

The three columns equal $B_k^2$, $\sum_j S(k,j)\,B_j$ and $B_k$, where $B$ is the Bell number and $S$ the Stirling number of the second kind. The script enumerates the groupings one by one, and the [test](../tests/compile-docs.test.mjs) then checks them against the formulas. These are the numbers of possible situations, not the frequency with which they occur. How often equal values pair up in a real environment depends on address planning, and this page has no data on that.

An address that is to stay is in this table too: its value on the test environment equals the author's value. “The payload stays and the target changes, though they have the same value” is exactly an author environment that merges two identities which the test environment separates.

**Count** The <!--n:corpus.tasks-->360 generated cases each have two environments, and <!--n:corpus.sides-->640 sides have a determinate answer. A value table exists on <!--n:corpus.valueTable-->520 sides. On the other <!--n:corpus.twoRoles-->120 sides one author address carries two identities: <!--n:corpus.payload-->80 sides where the payload has the same value as the target; and <!--n:corpus.sharedAddress-->40 sides where two services share an address on the author's environment and are apart on the test environment, of which <!--n:corpus.swapPorts-->18 sides swap ports and <!--n:corpus.swapProtocols-->22 sides swap protocols. The script checks that two things coincide exactly on the <!--n:corpus.sides-->640 sides: the value table cannot give the right result, and one author address needs two different new values. The nine kinds of task are defined in [section 3 of the pre-registration](prereg.md#3where-the-tasks-come-from).

**Historical observation** The archived circle-hub plan lowering is already at level 3: commands and expectations carry `${addr:name}`, and the program substitutes at those positions. The function that rewrites quotations changes only the positions the caller names and does not look for addresses in the text by itself. Both are right. In that implementation the value table remained in one place: the plan check requires the replacement record to be one-to-one and free of chains. Give it four replacement records, with the other input the same:

<!--table:hub.verdicts-->
|Replacement record|Plan check|
|---|---|
|One author address replaced by one environment address|Passes|
|Two author addresses replaced by the same environment address|Rejects|
|One author address replaced by two environment addresses at two places|Rejects|
|An environment address is at the same time the author address of another line|Rejects|

By Proposition 1 the second row is something a value table can express and the third is something it cannot. <!--n:hub.rejected-->Three rows are rejected, and in each the reason is that the record is not a one-to-one value table, not that a delivered address is wrong. What follows is interpretation, not observation: the one-to-one rule acts as a detector of another kind of error. Two declarations that write only a role select the same candidate, which shows up as two author addresses landing in one place. But when two services really do share an address on the test environment, the record looks the same, and the rule cannot tell the two situations apart.

## 3　Notation and order

Level 1 has two more limits that have nothing to do with meaning.

**Proposition 2 (substring)** Suppose that in the text no address is immediately preceded or followed by a digit or a dot, and let $W$ be the set of spellings an address may take. Replacing every occurrence of $x$ by a new spelling, while every occurrence of any other address $w \in W$ stays as it is, holds for any text if and only if $x$ is not a substring of $w$. So find-and-replace is safe for every pair in $W$ if and only if no spelling in $W$ is written inside another.

Proof: if $x$ is a substring of $w$, a text that contains only one $w$ is corrupted. Conversely, $x$ contains only digits and dots, and every occurrence of it in the text lies inside one continuous run of digits and dots. By assumption each address fills exactly such a run. So an occurrence of $x$ either lies wholly inside some address or touches no address. Lying inside $w$ is equivalent to $x$ being a substring of $w$. ∎

Dotted-decimal notation does not satisfy this condition. In a /24, <!--n:notation.host-->`192.0.2.1` is written inside <!--n:notation.firstFrom-->`192.0.2.10` to <!--n:notation.firstTo-->`192.0.2.19` and <!--n:notation.secondFrom-->`192.0.2.100` to <!--n:notation.secondTo-->`192.0.2.199`. Replace <!--n:notation.replaced-->`192.0.2.10` with <!--n:notation.replacement-->`192.0.2.90` and the neighbouring <!--n:notation.neighbour-->`192.0.2.100` becomes <!--n:notation.corrupted-->`192.0.2.900`.

**Count** A /24 has <!--n:notation.hosts-->254 host addresses, and <!--n:notation.orderedPairs-->64,262 ordered pairs of “replace the first, the second should stay”. Find-and-replace corrupts <!--n:notation.substringCorrupts-->400 of them: <!--n:notation.oneDigit-->245 where the source host number has one digit, <!--n:notation.twoDigits-->155 where it has two, and <!--n:notation.threeDigits-->0 where it has three. Replacing `192.0.2.1` alone corrupts <!--n:notation.fromHost1Corrupted-->110 of the other <!--n:notation.fromHost1Others-->253 addresses. Matching whole words corrupts <!--n:notation.tokenCorrupts-->0 of the same <!--n:notation.orderedPairs-->64,262 pairs. The <!--n:notation.substringCorrupts-->400 can also be counted directly: host number <!--n:notation.hostOne-->1 is written inside <!--n:notation.insideOf1-->110 addresses, host number <!--n:notation.hostTwo-->2 inside <!--n:notation.insideOf2-->65, each of <!--n:notation.shortFrom-->3 to <!--n:notation.shortTo-->9 inside <!--n:notation.insideOf3-->10, <!--n:notation.oneDigit-->245 in all; each of <!--n:notation.longFrom-->10 to <!--n:notation.longTo-->24 inside <!--n:notation.insideOf10-->10, and <!--n:notation.last-->25 inside <!--n:notation.insideOf25-->5, <!--n:notation.twoDigits-->155 in all.

Fixed-width spellings do not have this problem: pad each part to three digits, or write eight hexadecimal digits, and different spellings of equal length cannot be written one inside another (in coding theory such codes are called infix codes, see [Jürgensen and Konstantinidis 1997](#references)). So this is a property of the notation and has nothing to do with networks.

On the generated cases, of the <!--n:corpus.valueTable-->520 sides on which a value table exists, applying the table by whole words is right on <!--n:corpus.byWords-->520, and applying it by substring is right on <!--n:corpus.bySubstring-->518.

**Proposition 3 (row by row)** A value table has distinct old values and distinct new values, the addresses in the text are whole words, and none is a substring of another. Applying the rows to the text one after another gives the same result as applying them all at once, for any text, if and only if no row's new value equals the old value of some later row.

Proof: suppose there is no such chain. A word equal to the old value of row $i$ becomes the new value of row $i$ at step $i$; the old values of earlier steps differ from it and do not touch it; the old values of later steps are all different from this new value and will not touch it again. A word equal to no old value is left alone by both procedures. Conversely, suppose the new value of row $i$ equals the old value of row $j$, with $j>i$. Take a text that contains only the old value of row $i$: applying all at once gives the new value of row $i$; applying one after another changes it once more at step $j$, and what comes out is the new value of some later row, and new values are distinct. ∎

**Count** Take four addresses none of which is a substring of another, and list all <!--n:order.tables-->360 ordered tables of one to three rows with distinct old values and distinct new values. <!--n:order.chained-->276 of them have a chain. Those where applying one after another differs from applying at once are exactly these <!--n:order.differing-->276.

**Observation** circle-hub's plan check forbids chains. For a table applied by value this is exactly the condition of Proposition 3. A record registered by use point does not need it. When does a chain arise naturally? When the author's environment and the test environment share one address plan: the address of one identity on the test environment is exactly the address of another identity on the author's environment. The fourth row of the table in the previous section is this case.

## 4　What a plan has to carry

Compilation has two stages. The side that writes the plan reads the text, and a program lowers the plan into steps that can be executed. The plan is the only carrier between the two stages.

**Proposition 4 (portable plan)** Call a plan portable if it is determined by the case alone and does not depend on the test environment. Suppose the lowering program is deterministic.

1. If “a portable plan plus lowering” is right on every environment, then any two cases whose right answers differ on some environment have different plans. That is, the plan has to carry at least the identity of each use point. Two identities that have the same value on all environments count as one.
2. Conversely, if the way declarations are written can express every kind of identity the case uses, then writing down the identity of each use point as it is and evaluating against the inventory at lowering is right on every environment.
3. If one kind of identity cannot be written, there is no portable plan that is right everywhere for it. The side that writes the plan can only look at the inventory first, compute the value and write it into the plan.

Proof: item 1 is Lemma A: lowering sees only the plan and the environment, so if the plans are the same, the deliveries on every environment are the same. Items 2 and 3 follow directly from the definitions. ∎

Item 1 together with Proposition 1 gives the division of labour. The identity is known only by reading the text and cannot be seen from the value. The value is known only by looking up the inventory and is not in the text. So there is only one split that loses no information: the side that can read the text fixes the identity, the program that can look up the inventory computes the value, and the identity is what passes between them. A linker does the same with object files: the object file keeps symbols and relocation entries, and addresses are filled in only at link and load time ([Levine 1999](#references)).

Item 3 states the cost. When the side that writes the plan evaluates in the program's place ahead of time, the plan answers only for the one environment it has seen. If the inventory changes, no step will notice.

**Count** Let a writer that reads the inventory correctly and does not go beyond the way of writing write a plan for each side of the <!--n:ceilings.tasks-->360 cases. First look at the number of tasks right on both sides when each side uses its own plan, <!--n:ceilings.perKind-->40 per kind:

<!--table:ceilings.bothSides-->
|Way of writing|Move within one machine|Move across machines|Swap ports|Swap protocols|Payload same value|External address|Any interface|Registered twice|Not registered|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Write the address|40|40|40|40|40|40|40|40|40|
|Write role, device, same subnet|0|40|0|0|0|40|40|40|40|
|Write the inventory address as a custom literal|40|40|40|40|40|40|40|40|40|
|Write a service condition|40|40|40|40|40|40|40|40|40|

With role, device and same subnet alone, <!--n:ceilings.unreachable-->four kinds of task have no task at all that is right on both sides, even when the plan is written afresh for each side. The reason is that the service changed interface, port or protocol while the role and the device name did not. Only one way is left to get it right: copy the address from the inventory into a custom literal. That amounts to going back to writing the address.

Now portability. Take each plan unchanged to the other side and lower it there without rewriting:

<!--table:ceilings.carried-->
|Way of writing|Answers written|Also right on the other side|
|---|---:|---:|
|Write the address|720|160|
|Write role, device, same subnet|720|271|
|Write the inventory address as a custom literal|720|160|
|Write a service condition|720|720|

When a service condition can be written, the <!--n:ceilings.stopsService-->80 sides that should stop are stopped by the program, and the writer does not have to find out that the inventory lacks a registration. When only a role can be written, the sides stopped by the program number <!--n:ceilings.stopsRole-->0.

## 5　How the program evaluates

**Proposition 5 (a role alone cannot follow the service)** When a declaration gives only a role, a device name and the same subnet, its candidates are the interface addresses of the devices that match the role, plus the service addresses registered on such devices, without looking at protocol or port. If the candidate sets of two environments are the same and ordered the same, it selects the same address. If the right addresses on the two environments differ, at least one side is wrong.

Proof: Lemma A, with $\varphi$ the candidate set and its order. ∎

A service moving between interfaces of the same machine, or two services swapping ports or protocols, changes nothing in this set. That is where the <!--n:ceilings.zeros-->four 0s in the table above come from, and also where the old declaration's 0/<!--n:quoted.pairs-->174 in the [address-selection contrast](../practice/README.md) comes from.

**Proposition 6 (sort and take first)** The rule “order the candidates by seat, device name and address, ascending, and take the first” has two properties.

1. It depends on the size order of the addresses. Reverse the test environment's addresses within each subnet and the right answer moves with the reversal, while the address the rule selects does not necessarily move. By Lemma B, where there is only one right answer, every case where it does not move means that at least one of the two environments is wrong.
2. It is not monotone. Adding a fact that has nothing to do with the case can make the selected address silently become another one.

Proof: item 1 is Lemma B with $\rho$ the reversal. Item 2 needs only one example, and the second table below has <!--n:symmetries.unrelatedRoleChanged-->640. ∎

**Count** On the <!--n:symmetries.sides-->640 sides with a determinate answer, after the reverse reordering the right answer follows in every case. The number of sides on which the delivery follows, and the number where there is only one right answer and it did not follow:

<!--table:symmetries.mirror-->
|Way the plan is written|Delivery follows|One right answer and did not follow|Of which wrong on at least one environment|
|---|---:|---:|---:|
|Role alone|390|202|202|
|Role and device|240|320|320|
|Service condition|560|0|0|
|Custom literal|0|560|560|

The other <!--n:symmetries.anyInterface-->80 sides of the service condition are the kind “any interface”: the case allows any one, so not following is not wrong.

Now add one fact to the inventory and lower the same plan again:

<!--table:symmetries.oneMore-->
|Fact added|Way the plan is written|Delivery unchanged|Changed silently|Stopped by the program|Right before|Right after|
|---|---|---:|---:|---:|---:|---:|
|A server that sorts first by name and registers no service|Role alone|0|640|0|140|0|
||Role and device|640|0|0|431|431|
||Service condition|640|0|0|640|640|
|Each server gets one more interface with a smaller address|Role alone|0|640|0|140|48|
||Role and device|0|640|0|431|80|
||Service condition|560|80|0|640|640|
|The same service is registered a second time on another server|Role alone|640|0|0|140|0|
||Role and device|640|0|0|431|0|
||Service condition|80|0|560|640|560|

After the third change, the right response on all <!--n:symmetries.secondStops-->640 sides becomes to stop and ask.

**Proposition 7 (take it if unique, else stop)** Let the condition $\phi$ be existential: an address $v$ satisfies $\phi$ because there is a registration in the inventory that vouches for it. Then when facts are added to the inventory, the set $S(I)$ of addresses that satisfy $\phi$ only grows and never shrinks. Define

$$
U(I)=\begin{cases}\text{none} & S(I)=\varnothing\\ v & S(I)=\lbrace v\rbrace\\ \text{many} & |S(I)|\ge 2\end{cases}
$$

and arrange the results with “none” at the bottom, the individual addresses in the middle and incomparable with one another, and “many” at the top. Then $I \subseteq I'$ implies $U(I) \preceq U(I')$.

Proof: $S(I) \subseteq S(I')$. If $S(I)$ is empty, the claim is trivial. If $S(I)=\lbrace v\rbrace$, then $v \in S(I')$, and $U(I')$ is $v$ or “many”. If $|S(I)| \ge 2$, then $|S(I')| \ge 2$. ∎

Three corollaries, none of which “sort and take first” satisfies.

1. When facts are added to the inventory, an address already delivered either stays or stops because of “many”; it does not become another address.
2. When facts are removed from the inventory, an address already delivered either stays or stops because of “none”.
3. If two inventories delivered different addresses, the witness for the first address is no longer in the second inventory. So caching one evaluation and recording its witness is enough: while the witness is still there and no second witness has appeared, the result is still valid. The invalidation conditions in the [engineering guide](../engineering/records.md) can here be made as precise as one registration.

This has the same source as a result in distributed systems: a computation that only grows does not change its answer according to when the facts arrive ([Hellerstein and Alvaro 2020](#references)).

**Count** Of the use points chosen by a service condition in the table above, <!--n:symmetries.serviceDelivered-->2,344 are still delivered after the three changes, and <!--n:symmetries.serviceChanged-->0 of them changed value silently.

**Identities that cannot be written** The table above has two exceptions, both from the <!--n:symmetries.anyInterface-->80 sides of the kind “any interface”. Their identity is “the machine on which the file service is registered, any interface”. The historical comparison patch could write “the address on which a given service is registered” and cannot write “the device on which a given service is registered”. The side that writes the plan can only look at the inventory first and write the device name into the plan. So when one more interface with a smaller address is added, these <!--n:symmetries.interfaceChanged-->80 sides silently changed address and happened to stay right, because any interface will do. When the service is registered a second time elsewhere, these <!--n:symmetries.secondSame-->80 sides are still delivered as before although the right response is already to stop, so only <!--n:symmetries.secondRight-->560 sides are right afterwards. This is an instance of item 3 of Proposition 4. In the generated tasks, this kind of service moves only between interfaces of the same machine, so the <!--n:symmetries.serviceOnOtherEnvironment-->720 of the previous section did not expose this gap.

## 6　The replacement record

The replacement record tells the reviewer and the later checks which of the author's addresses was replaced by which.

**Proposition 8 (record)** Call a record sound if every line of it, old value and new value, corresponds to at least one use point that really was replaced so. Call it complete if every use point that was replaced has a line. There is exactly one record that is both sound and complete:

$$
\lbrace (a(p),\,c(p)) : a(p) \ne c(p) \rbrace .
$$

It is determined by the substitutions that actually took place. So renaming a declaration does not change it, and adding a declaration that no use point references does not change it either.

Proof: sound is equivalent to the record being a subset of this set, and complete to the record containing this set. The definition of the set contains no declaration name. ∎

That renaming a variable should not change the meaning is called α-equivalence in the lambda calculus ([Barendregt 1984](#references)). A record that changes with the name records more than the substitution.

**Observation** Take plans that both rule sets accept, of two kinds: those written with role and device by a writer that reads the inventory correctly, and those written with a custom literal, <!--n:hub.deliveries-->1,280 deliveries in all.

<!--table:hub.record-->
||Deliveries|Record exactly right|Record incomplete|Record changed by renaming|Command changed by renaming|Unused declaration recorded|Unused declaration flagged|
|---|---:|---:|---:|---:|---:|---:|---:|
|Historical unpatched Hub|1,280|1,160|120|120|0|1,280|0|
|Historical patch|1,280|1,280|0|0|0|0|1,280|

The historical unpatched module recorded in the order of the declaration names and keeps only the first line for each author address. Of the <!--n:hub.deliveries-->1,280 deliveries, <!--n:hub.twoAddresses-->120 have one author address replaced by two environment addresses, and in all <!--n:hub.incomplete-->120 the record is missing a line, and which line stays is decided by the sort order of the names. The command itself is never affected by renaming. The fourth section of the [workbook counterexamples](../practice/limits.md) recorded the same phenomenon at an earlier revision, and Proposition 8 gives the reason. The archived patch read the record off the use points that were substituted.

One step further is to write the position into the record as well: each line is position, old value, new value. That is the substitution itself; it does not need one-to-one and it does not need chains to be forbidden. This repository does not implement it.

## 7　How to check

### 7.1　No environment address in a plan

By Proposition 4, a portable plan contains no address of the test environment. circle-hub enforces this with a guard: it first cuts the text into address-like words by its own lexical rules, then looks each word up in the inventory.

**Historical observation** Take plans that write the addresses, and hand each command to lowering on its own. Of the <!--n:hub.colonLines-->240 lines where an environment address is immediately followed by a colon, <!--n:hub.colonAccepted-->240 pass. Of the other <!--n:hub.otherLines-->1,056 lines that contain an environment address, <!--n:hub.otherAccepted-->0 pass. The old unpatched module and its comparison patch gave the same result. An address at the end of a sentence, followed by a full stop, passes in the same way. The reason is lexical: the guard requires that an address is not immediately followed by a colon, a dot or a hexadecimal character, so the address in `http://192.0.2.141:8080/` is not cut as a word. One path the guard by design does not check: the custom literal. It is meant for writing addresses outside the test environment, but it also passes when the literal equals an address in the inventory.

The checking side and the using side each have their own way of cutting. The command line, curl, a device's command parser and the comparison of the expected text all cut words by different rules. Where two readings disagree, a check made under one reading guarantees nothing about the other ([Sassaman et al. 2013](#references)).

One can ask differently. Not “does the text of the plan contain an environment address”, but “when the environment's addresses are replaced as a whole, does the delivery follow”.

**Proposition 9 (twin environment)** Let $\tau$ replace every address of the test environment $B$ by a new address that has not appeared in $B$, in the case or in the plan, and let it preserve the size order between addresses and the subnet each lies in. $\tau B$ is the environment with the addresses replaced. For a delivery $d$, write $\tau d$ for the result of replacing every whole occurrence of an address of $B$ in $d$ by the corresponding new address. Suppose lowering uses the numeric value of an address only through the size order.

1. If the plan writes no address of $B$, then $L(P,\tau B) = \tau L(P,B)$.
2. If the plan writes some address of $B$ in the inventory's spelling, whether in a command, an expectation or a custom literal, and this one place entered the delivery, then $L(P,\tau B) \ne \tau L(P,B)$.

Proof: item 1. The two environments have the same structure, the same order and the same subnet relations, so each declaration selects on $\tau B$ the image of the address it selected on $B$. The rest of the delivery is the plan's own text, which has no address of $B$, and $\tau$ leaves it alone. Item 2. That place reads as the original address $v$ in both deliveries, while $\tau L(P,B)$ has $\tau(v)$ there, which differs from $v$. ∎

This check does not need to know how any using side cuts words. It needs only an inventory of its own, and looks in the delivery for these known strings. A function can only carry along unchanged a value it has no right to inspect; in programming languages this kind of property is called parametricity ([Wadler 1989](#references)), and Proposition 9 applies it to “a plan should know nothing about the environment's addresses”.

It has two limits. An address written in another spelling, for example with a part padded with zeros, it will not find. The guard parses first and compares afterwards and can find this kind, so the two complement each other. And it checks the lowering step, not the execution.

**Count** On the <!--n:symmetries.sides-->640 sides with a determinate answer, the right answer on the twin environment follows in every case. For plans that write only a role, role and device, or a service condition, the delivery follows on all <!--n:symmetries.sides-->640 sides. For plans that use a custom literal, it follows on <!--n:symmetries.customFollows-->0 sides. The <!--n:phenomena.letThrough-->three plans the guard let through in the [minimal counterexamples](README.md#seven-behaviours-reproduced-on-the-public-circle-hub-source) all fail to follow on the twin environment.

### 7.2　Paired environments: moved is not the same as moved correctly

A pair of environments differs in one registered fact, and each side's right answer is computed from the inventory alone, looking at no output. On such tasks, let six ways of writing a plan each write once, and count the tasks right on both sides, <!--n:behaviours.perKind-->40 per kind:

<!--table:behaviours.sixWays-->
|Way of writing the plan|Move within one machine|Move across machines|Swap ports|Swap protocols|Payload same value|External address|Any interface|Registered twice|Not registered|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|Right service condition|40|40|40|40|40|40|40|40|40|
|Author's text unchanged|0|0|0|0|0|0|0|0|0|
|Role alone|0|0|0|0|0|21|24|0|0|
|Kept addresses substituted too|40|40|40|40|0|0|40|40|40|
|Condition of another service|0|0|0|0|0|0|40|0|0|
|Always ask|0|0|0|0|0|0|0|0|0|

Three points on how to read it.

First, checking only “did the address follow the environment” lets a wrongly written condition through. On the row “condition of another service”, for <!--n:behaviours.moved-->215 of <!--n:behaviours.tasks-->360 tasks the delivery differs between the two sides, and not one of those <!--n:behaviours.moved-->215 is right on both sides. The [address-selection contrast](../practice/README.md) saw the same on the evaluation side: the two groups with a wrongly written condition, <!--n:quoted.wrong-->116 pairs in all, all had the address follow the environment, and all followed the wrong service. So the reference answer must be independent of the output being tested.

Second, no kind of task is superfluous. “Kept addresses substituted too” is caught only by the <!--n:behaviours.keptCaught-->two kinds that have a kept address; on the other <!--n:behaviours.keptFull-->seven kinds it scores full marks. “Role alone” is right about half the time on the two kinds that do not require following the service. A set of acceptance cases needs at least three kinds: those where the right answer moves with the environment, those where the right answer should not move though something in the environment did, and those that should stop.

Third, the symmetry checks of [section 5](#5how-the-program-evaluates) and [section 7.1](#71no-environment-address-in-a-plan) need no reference answer, but cannot tell whether the condition names the right service. Of the <!--n:symmetries.otherPlans-->640 plans written with the condition of another service, all <!--n:symmetries.otherFollows-->640 follow on the twin environment, and when the order is reversed not one fails to follow where there is only one right answer, while only <!--n:symmetries.otherRight-->80 of them are right. A symmetry check asks “was something used that should not have been”; paired environments ask “was the right thing followed”; the two kinds each cover half.

### 7.3　Checks that read only the form

**Proposition 10 (form)** A check that reads only the plan itself gives the same verdict on two plans of the same form, and the same verdict on one plan on two environments. So whenever there are plans of the same form that differ in right and wrong, or one plan that is right on one environment and wrong on another, this check cannot both let all the right ones through and stop all the wrong ones.

Proof: Lemma A, with $\varphi$ the form the check reads. ∎

Both situations appeared above. “Right service condition” and “condition of another service” differ by one port number or one protocol and have the same form. A plan with a custom literal is right on the environment it was written for, and after the addresses are reversed, on <!--n:symmetries.customWrong-->560 sides where there is only one right answer it is wrong in every case. The paper's [section 6](../paper/README.md#6what-happens-when-an-ide-rule-is-added) measured a formal rule on <!--n:quoted.total-->146 existing deliveries: requiring two sites to reference the same variable keeps <!--n:quoted.kept-->98 correct deliveries, wrongly stops <!--n:quoted.rejected-->38, and lets all <!--n:quoted.escaped-->10 errors through.

A requirement on form is at most a necessary condition. It can make one kind of error impossible to write, for example by leaving no place to write an environment address directly in the plan. It cannot prove that what is written is right.

## 8　What the theory cannot answer

The conclusions above all assume that the identities are already fixed correctly, or concern only the program half. The remaining questions need a study.

- Once the way of writing is richer, will the model use it, and will it use it wrongly. Being able to write a service condition does not mean writing it right.
- Whether handing evaluation to the program makes the first delivery less often right than the model writing the address itself.
- Whether attaching a skill text helps.
- How accurately a model reads identities out of vague text. If it reads them wrongly, the program after it will faithfully compute a wrong value, flawless in form.

The [pre-registration](prereg.md) turns the first three questions into five arms. It does not cover the fourth: the cases in the study state the identities. The study has not run, and this page has no result about a model.

## 9　Scope

- The cases are generated by the [task generator](lib/tasks.mjs); all objects are synthetic and the addresses come from the documentation ranges. The nine kinds of task were chosen by the author of this page and are not a sample of real cases. The counts say “occurs” and “can be caught”, not a proportion.
- The task generator, the candidate patch and these propositions come from the same author. The reference answers are computed from the inventory by the generator. The pre-registration plans a manual labelling by someone who has not seen the generator, to check it; this has not been done.
- The case of “two author addresses landing on the same environment address” was not generated by the generator.
- Only addresses are discussed. Row numbers, session numbers, file aliases and other parameters have the same structure according to the paper's [section 11](../paper/README.md#11from-ip-addresses-to-other-parameters); this page has not verified that.
- The archived observations of circle-hub on this page are limited to the plan-lowering module of revision <!--n:hub.revision-->`39fff84` and the part of the plan check that concerns addresses. They were computed once by this repository's [reference implementation](lib/resolve.mjs) of that module and once by circle-hub's own code; <!--n:hub.comparisons-->30,720 comparisons on <!--n:hub.plans-->7,680 plans all agree, and <!--n:hub.probes-->17 hand-written plans and <!--n:hub.edges-->26 boundary cases are identical one by one. The separately recorded latest source observations are available through the [best-practice page](README.md#seven-behaviours-reproduced-on-the-public-circle-hub-source).
- The archived [patch file](hub-candidate.patch) describes an earlier research experiment and has not run on a real environment. The ongoing study uses the latest merged Hub source.

## References

- Barendregt, H. P. (1984). *The Lambda Calculus: Its Syntax and Semantics*. North-Holland.
- Barr, E. T., Harman, M., McMinn, P., Shahbaz, M., Yoo, S. (2015). The oracle problem in software testing: a survey. *IEEE Transactions on Software Engineering* 41(5), 507–525.
- Carnap, R. (1947). *Meaning and Necessity*. University of Chicago Press.
- Chen, T. Y., Cheung, S. C., Yiu, S. M. (1998). Metamorphic testing: a new approach for generating next test cases. Technical Report HKUST-CS98-01, Hong Kong University of Science and Technology.
- Hellerstein, J. M., Alvaro, P. (2020). Keeping CALM: when distributed consistency is easy. *Communications of the ACM* 63(9), 72–81.
- Jürgensen, H., Konstantinidis, S. (1997). Codes. In *Handbook of Formal Languages*, vol. 1, 511–607. Springer.
- Levine, J. R. (1999). *Linkers and Loaders*. Morgan Kaufmann.
- Sassaman, L., Patterson, M. L., Bratus, S., Locasto, M. E. (2013). Security applications of formal language theory. *IEEE Systems Journal* 7(3), 489–500.
- Segura, S., Fraser, G., Sanchez, A. B., Ruiz-Cortés, A. (2016). A survey on metamorphic testing. *IEEE Transactions on Software Engineering* 42(9), 805–824.
- Wadler, P. (1989). Theorems for free! In *Proceedings of FPCA '89*, 347–359. ACM.
