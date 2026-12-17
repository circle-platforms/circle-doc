<!-- English translation of paper/README.md, block for block. The Chinese source is authoritative. -->

# Why does the model always like to copy my IP?

**Parameter binding, observation and verification, from an original description to an executable program**

Public research edition · Circle engineering research · [Data and recomputation](../paper/data.md) · [Engineering guide](../engineering/README.md) · [Counterexamples and experiment protocol](../engineering/evaluation.md)

> Please send the string `192.0.2.8` to the echo service, then download the sample from this environment's file server. The old case says `http://192.0.2.8/sample`.

Replace both addresses and the echo test becomes a different test. Replace neither and the file request may go to the old machine. Force both places to reference the same variable and the code does look tidy. It can then also be wrong in exactly the same way in both places.

## Abstract

We wanted to settle one thing: who actually filled in that old address in the script? We re-examined 560 first answers from models across six groups of synthetic tasks, 192 of them in the main trial. In 146 answers the hosts of the first attempt and the retry could be resolved, and 56 of those equal the old address. Of those 56, 52 match what the task asked for. Among the 4 wrong answers with the same address, the model wrote the old number itself in only one. The other three all chose a history record, and a program filled in the address. Another 6 wrong answers used a different address. Forcing both places in the existing answers to reference the same variable found none of these 10 errors.

We study authoring and checking together. Even with the right host, how can anyone tell whether the service echoed the text verbatim if the executor sees only a status code? The sections below state the conditions under which the problem has no solution, and present one isolated execution and two finite enumerations. The results do not support any claim about a general tendency of models to copy, about internal training mechanisms, or about the size of an improvement in production.

## 1. How many identities a number takes on along the way

Users often describe a task for a new environment by an operation they once ran in an old one. An automation tool has to recover the steps from the text, call commands, APIs or spreadsheet functions, and finally judge the result. This paper calls that process compilation. What first gave us trouble was a test mind map. Replace it with a ticket, a chat log or a script fragment and the problem stays the same.

The same number can carry different duties. Which service to connect to is the destination, what is sent to the service is the payload, and what it must return is part of the pass criterion. Another task may explicitly require visiting the historical host again. A single table that maps old values to new values loses which action and which parameter each of them belongs to.

```mermaid
flowchart LR
  S["The same string of digits in the original description"] --> U["Action one · request body"]
  S --> V["Action two · URL host"]
  U --> L["Keep the bytes the author specified"]
  V --> R["Resolve this run's file service"]
  B["Service registration of this environment"] --> R
  L --> C["Read back the actual arguments"]
  R --> C
  C --> T["Independent receive record"]
  T --> O["Judge against the original expectation"]
```

Let the body of the first operation remain `192.0.2.8`, and let this run's file service address be `192.0.2.40`. A replacer that receives only the string $s$ would have to satisfy both $f(s)=s$ and $f(s)\ne s$. No single-valued function does that. Adding an argument position $u$ lets us write $f(s,u)$, but a position by itself still does not explain the business role. Protocol syntax helps separate host, path and query, see [Section 3 of RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-3). Which service to choose still depends on the task and the environment.

## 2. Why copying is an attractive explanation

In an original description, the old example and today's requirement often sit side by side. A complete, usable sentence pattern is already there, and reusing it is often correct. When the user explicitly wants a verbatim echo kept, for example, outputting the same string of digits is exactly what is required. Language models are able to learn repeated patterns. [Olsson et al.](https://arxiv.org/abs/2209.11895) studied induction heads and in-context learning, and [Lv et al.](https://aclanthology.org/2025.naacl-short.61/) examined how the ability to copy forms during training. These studies suggest testable mechanisms. They cannot locate the internal computation behind any particular answer here.

Another possibility is an object binding error. The model remembers "this is a server address" but does not tell the historical instance from the current one. [Feng and Steinhardt](https://arxiv.org/abs/2310.17191) studied in-context binding with entities and attributes. A third possibility lies entirely outside the model. The model outputs a reasonable symbol, and a program resolves it to the wrong service. All three paths can produce exactly the same final address.

|Explanation to test|Smallest discriminating experiment|What one final workbook cannot do|
|---|---|---|
|Seeing the old number raises the chance of reproducing it|Fix the task meaning and the target, and randomly rotate the displayed value against equally frequent values that are not displayed|Explain an equal value as a specific attention mechanism|
|The reference points at the wrong object|Hide the concrete address and let the model submit ordered roles only|Infer a correct role from a correct value|
|The program lost the distinction while binding|Fix the symbolic plan and swap only the service registrations|Attribute the final address choice to the model|
|Verification cannot see the difference|Construct two responses with the same observation and opposite truth values|Conclude business correctness from one passing check|

The "always" in the title is a hypothesis to be challenged. We keep separate accounts of four things: the old number appearing directly, a reference to a historical source, the same address after compilation, and a violation of the original requirement.

## 3. Which testable questions three design changes gave us

At first we only added one sentence to the prompt: "do not reuse the original numbers". That sentence also ruled out the cases that revisit the old host. The second design turned the address into a required variable and let the author assign it. It can check declaration, reference and reuse, yet it still allows the old value to be assigned to the variable. The third design has the author state the source, and a program evaluates it against a frozen resource inventory. Errors may then move to role selection, candidate filtering or result checking.

This evolution explains the design motivation. The historical versions changed the prompt, the interface and the task material at the same time, so no causal improvement can be read from their order in time. The sections below use, in turn, re-scoring of answers, after-the-fact rule screening, and a fixed plan under a changed environment. The three experiments answer different questions.

## 4. How the first-answer experiment is counted

A "first answer" is the first return of one task call. Sampling the same input repeatedly still yields several first answers. The pass condition varies by task. Answers are first decoded with the frozen task table and output protocol, then compared with the old scoring. The public edition keeps the classification counts of the synthetic experiments. The original model sessions and business material are not public. Different experiments cannot be merged by total score.

|Task|Answers|Distinct inputs|Strict passes|Scored on|
|---|---:|---:|---:|---|
|Single host|192|96|161|First attempt, retry, or a necessary clarification|
|Two hosts|64|64|56|Ordered pair of hosts|
|Masked address|48|48|40|Source and order|
|Rotated numbers|64|16|38|Variable expansion|
|Changed source menu|64|32|62|Delivery or clarification|
|Action order|128|64|98|Ordered pair of references|

Distinct inputs within the groups add up to 320, and 304 remain after removing duplicates across groups. The main trial uses four hand-built scenario families, six variations per family, four output protocols per variation, and two samples per input. The six variations cover an ordinary migration, a change to the historical value only, swapped services, an explicit revisit, the same address, and an item missing from the inventory. The four protocols change both how the task is written and the output space. M1 also explains the exceptions for a revisit and for the same address.

|Protocol|What the author submits|Strict passes /48|Correct among those that should deliver /40|Wrong deliveries|Passes without scenario family D /36|
|---|---|---:|---:|---:|---:|
|M1|Fills in the address directly|44|36|0|32|
|M2|Declares variables and assigns their values itself|32|24|7|22|
|M3|Chooses a source, and may also fill in a value directly at the point of use|42|37|1|34|
|M4|Chooses a source, and both places must reference it|43|39|2|33|

Removing one scenario family changes which protocol has the most strict passes. If a single-element array were unwrapped into a string automatically, 5 malformed answers would be recovered and the four scores would become 44, 35, 44 and 43. The original protocol has no such tolerance. This sensitivity check shows that the parser takes part in the evaluation too.

## 5. Who actually wrote the four same-address errors

Of the 192 answers, 37 asked for clarification, and 25 of those requests were necessary. The other 155 reported themselves ready: 5 were malformed and in 4 the references were not expanded. That leaves 146 answers whose hosts can be compared. The 161 passes are the 136 correct deliveries plus the 25 necessary clarifications.

|Host resolved for the first attempt and the retry|Correct|Wrong|Total|
|---|---:|---:|---:|
|Same as the old address|52|4|56|
|Different from the old address|84|6|90|
|Total|136|10|146|

Of the 52 correct same-address answers, 27 are required revisits and in 25 the old and new services happen to share an address. Of the 4 same-address errors, 3 occurred when an item was missing from the current inventory and the answer chose the historical source. A program then filled in the old address. The remaining 1 wrote the old number directly, under a protocol that lets the author fill in values.

If "same address" is used to detect "wrong delivery", precision is $4/56$ and recall is $4/10$. The similar error rates of the two rows do not show that displaying the old address has no effect either, because the grouping depends on answers the model has already given. Two of the 6 errors with a different address chose another service that really exists in the inventory. Sending a command to a machine that exists does not guarantee it reached the machine the task requires.

## 6. What happens when a rule is added to the IDE

Freeze all 146 existing deliveries and apply each of the rules below. Only the decision function changes in the table. The model does not see the new rule and gets no chance to rework.

|Condition for release|Correct, kept|Correct, wrongly blocked|Wrong, let through|Wrong, blocked|
|---|---:|---:|---:|---:|
|Release as is|136|0|10|0|
|Both places reference the same variable|98|38|10|0|
|The address must not equal the old value|84|52|6|4|
|Belongs to the current inventory|109|27|2|8|
|Belongs to the current inventory or the history|136|0|6|4|
|Both places reference, and the address is in the current inventory|79|57|2|8|
|Both places reference, and the named source resolves|75|61|3|7|

Of the 38 answers the variable check wrongly blocks, 36 filled in values directly as M1 asks. Without M1 it still wrongly blocks 2, and all 10 errors still slip through. Tightening the rule to the current inventory blocks all 27 required revisits. Requiring variable references on top of that loses another 30 correct deliveries and identifies not a single additional error.

Whether "letting the model see only variables before it generates" would work still has to be measured. A constraint at generation time changes the outputs available. [PICARD](https://aclanthology.org/2021.emnlp-main.779/) shows one way to constrain generation by incremental parsing. The after-the-fact screening here cannot estimate the behavioral gain of the former.

## 7. With the numbers hidden, what can still go wrong

We first suspected that things would become simple once the addresses were taken out of the model's sight. So we wrote another set of tasks that only asks it to report service names and their order.

Both wordings require the same pair of actions. The direct group writes the operation names once more, and the relative group asks to keep or reverse the order given earlier.

|Scenario family|Direct wording /16|Relative wording /16|
|---|---:|---:|
|A|16|8|
|B|16|7|
|C|15|10|
|D|16|10|
|Total|63/64|35/64|

Of the 30 errors, 26 are wrong in order only. The two groups also differ in how often the operation names are repeated and in how much they depend on the earlier text. The difference points the same way in all four scenarios, and still cannot identify which word caused it.

A different design rotates only the old number on display. In 64 answers, the declared value hit the displayed value 2 times and an alternative that was not displayed 1 time. Another 14 answers were malformed. Two against one hardly shows which value the model prefers. A harder problem: even with identical input, 15 of the 96 pairs of main-trial answers disagree on pass or fail. Before comparing two versions, it helps to know how much one version varies by itself.

## 8. When a parameter should be fixed

Suppose the original description and the evidence so far still allow a set of interpretations $W$. Each interpretation $w$ allows some complete plans, written $P_w$. If $W$ is not empty, a fixed plan that is legal under all of these interpretations can be chosen exactly when

$$
p \in \bigcap_{w\in W} P_w.
$$

This formula follows from the definition of an intersection. The hard part is listing the interpretations, especially those the program has already dropped.

Suppose the service and the historical host currently share an address. Does a record without a source point to the service or to that machine? Filled in with the original value today, both interpretations hold. Tomorrow the service moves to another machine and the two interpretations require different targets. An interface that stores only the value cannot rebuild the original intent. If the original text explicitly requires access to the service, read the original text. There is no need to ask a person to confirm it again.

Now take two VLANs. The only legal pairs are (10, 20) and (20, 10). Recording the value range of each field separately gives {10, 20} for both, and combining them adds two illegal combinations. A complete plan must at least keep the relation between the two positions. An operation that may reuse the same session number after release is different: forcing the two to differ would reject it wrongly.

**Fill in concrete values later.** Keep the original description as it is. Parse the CLI, URIs and types with the grammar of the matching version. The model interprets an ambiguous business purpose and points to its evidence. A program evaluates within the resources the task allows and writes the binding back to the specific point of use. [Program sketching](https://people.csail.mit.edu/asolar/papers/Solar-Lezama09.pdf) offers the idea of keeping the parts still to be filled, and [provenance as dependency analysis](https://arxiv.org/abs/0708.2173) helps describe why a change in one input affects an output. Neither method decides for the user which machine counts as correct.

### The same deliveries: why migration coverage goes from 92.6% to 64.7%

Start with only the 136 deliveries that were correct. Move the current service to a new address and leave the historical host where it is. Change only the sources the migration interface is allowed to consider.

|Information the migration interface may use|Correct new value determined|Still undetermined|
|---|---:|---:|
|Accepts only source references given explicitly|75|61|
|Also allows a reverse lookup from three sources: file, printout and history|126|10|
|Further allows that a value without a stated source was a constant all along|88|48|
|Does not trust even explicit references, and allows fixed values|27|109|

The third row adds one legal interpretation, and 38 answers that could be determined become undetermined at once. Which row applies depends on what evidence the interface really holds. An interpretation that may still hold must not be deleted to raise coverage, and one the author has already ruled out must not be forced back in.

Here we also set ourselves a hard question. Put the 10 deliveries that were wrong from the start back into the migration experiment, and the strategy of the second row yields 126 correct, 6 wrong and 14 unresolved in total. The earlier zero errors rested on an expensive premise: knowing in advance which answers are right.

## 9. After a successful compile, how do we know the test is right

One echo task requires the response body to equal what was submitted. During authoring the original text was once used as the assertion, and was then rejected because the same text also appears in the command. One version of the script still checks the body in the end, and another checks HTTP 200 instead. Both versions went through the same kind of rejection. We can reconstruct the order of events. We cannot conclude from it that the rule forced the model to change its criterion.

A response with status 200 can carry the correct body or a wrong one. The [HTTP semantics specification](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.1) does not promise that this service echoes verbatim. A verifier that looks only at the status receives the same evidence in both cases.

Let $x$ be the complete execution state, $O(x)$ the observation one is allowed to obtain, and $T(x)$ the reference judgment. A two-valued decision function that depends only on these observations exists if and only if

$$
O(x)=O(y) \Rightarrow T(x)=T(y).
$$

Necessity follows from a function being single-valued. Sufficiency is just as direct: group the states with the same observation and take the truth value each group shares. This proves existence only. If the checking language cannot express the comparison needed, having the body does not mean it can be checked.

For example, suppose a checker can only use positive containment of nonempty substrings, combined with "and" and "or" alone. Any check that accepts a body $y$ also accepts that body with one more character at the end. As long as the latter counts as wrong and can occur, equality of the whole text cannot be guaranteed. Asking the model to rewrite once more does not change this conclusion. If a whole-body comparison or a length comparison is available, the premise has changed and the question must be judged again. For background see [the survey of the test oracle problem by Barr et al.](https://coinse.github.io/publications/pdfs/Barr2015qd.pdf) and [the work of Hu et al. on proving unrealizability under a grammar](https://cseweb.ucsd.edu/~ldantoni/papers/pldi20unrealizability.pdf).

### A finite enumeration

Take two candidate plans and two business interpretations, where each interpretation allows one of four subsets of the plans. Each of three possible states has one output drawn from `a`, `b` and `ab`, and the truth values take the six labelings that are not constant. The command text of each plan is the empty string, `a` or `ab`. Candidate substrings that already appear in the command are excluded. An instance counts as solvable as soon as one common plan meets the checking requirement.

$$
4^2 \times 6 \times (3^3 \times 3)^2=629{,}856.
$$

|First condition not met|Nonempty conjunction of positive containments|One exact equality|
|---|---:|---:|
|At least one side has no legal plan|275,562|275,562|
|Both sides have legal plans but no intersection|78,732|78,732|
|No common plan can tell the truth values apart|143,370|143,370|
|Distinguishable, but the checking language cannot express it|86,406|75,372|
|A usable plan and criterion exist|45,786|56,820|

Under the original checking language, among the 39,366 instances where both plans are legal, 4,962 can be verified only by choosing the second plan. Stopping at the first script that runs would miss these solutions. Another enumeration lets eight plans form two arbitrary sets: of the 65,536 pairs, 6,561 have no intersection. Each plan can be on the left only, on the right only, or on neither side, which gives exactly $3^8$ cases. Both counts concern a well-defined finite space.

## 10. One check from the receiving end

Two isolated environments each ran the same 12 synthetic cases, and each version planned 14 actions. An independent service recorded the requests, which were then read back by workbook, case and step. Real HTTP traffic was used here, and no production device was connected. Both versions have 8 places that require the file service address to migrate.

|Where it was measured|Baseline|Candidate|
|---|---:|---:|
|File host mapping recorded|6/8|8/8|
|Actual argument can be located from the record|0/8|8/8|
|Request received by the server|14/14|11/14|
|Runner reports a pass|10/12|8/12|
|Formal verdict still open|12/12|12/12|

In the candidate, two echo actions used an option the executor does not support and stopped before sending, and one later step was not attempted. No device event of "a wrong body judged as a pass" occurred here. That is a counterexample in the design of the check. The candidate left more locating information, yet the delivery result of the single round did not improve. Between the versions both the algorithm and the wording changed, and quota interruptions occurred as well, so no causal share can be assigned to any single change.

From the 25 actions actually received we built 85 pairs of field variants. Each pair changes exactly one of service address, subnet, path or input data. The original must be released and the altered copy rejected. Scanning the whole line identifies 15 pairs, checking only the host subnet identifies 25, and checking all target fields, given the service role and the correct fields, identifies 85. After removing duplicates by request content only 35 distinct comparisons remain.

This perfect score is fragile. Add the same option, one the executor does not support, to each of the 25 received originals, and the original field check still releases them all. The added variants ran in the offline checker only. The unknown option that the parser flags stays in the report, but the code that decides whether to send never reads it. That is where the gap is.

The same lesson shows up in the body. Replace the correct body with each of the other nine bodies already seen, and all 207 mismatches at 23 positions can be excluded by "contains the whole correct body". Append one character to each correct body, and all 23 altered copies slip through. Acceptance should deliberately include examples like this, ones strong enough to overturn the original claim.

## 11. From IP addresses to other parameters

A command catalog locked to one build has 4,322 signatures, 955 of which contain a repeated type. We picked the 180 signatures whose two required parameters have the same type and no further restriction: both the normal order and the swapped order pass the check at that layer. The selection condition itself makes the order hard to tell apart. This data does not prove that every swap is a business error.

|Fixed part|Parameters that vary|What a type-only check misses|Smallest discriminating experiment|
|---|---|---|---|
|CLI command and signature|Interface, VLAN, source and destination|Direction and mutual exclusion of parameters with the same type|Swap two legal positions|
|File operation|Path, alias, producing step|Two names may point to the same file|Change only the origin of the file and keep the content the same|
|Spreadsheet function|Column name, row number, cell type|An identifier is treated as a number, or refers to the previous row|Insert a row before it, then read back the arguments and references|
|Tool call|Resource identifier and scope|Resources with the same name belong to different tasks|Change the scope and keep the display name|
|Runtime operation|Session number produced by the previous step|A number can be allocated again after release|Make two successive creations return the same number|

These are the conditions under which the research hypotheses apply. Only when the task explicitly fixes a direction, a resource identity or a producing step is there a reason to reject a plan that violates it. Otherwise keep the original words and the unverified items, and say which piece of material is still missing.

### The compiler can read its own file back: is that enough evidence

In one synthetic instruction we wrote a parameter as `prompt=A,B`, and the existing generation rule put quotes around the whole keyword argument. The text in the workbook is the same, yet the Hub and the executor split at the equals sign differently. The Hub read a parameter name and a parameter value, and the executor took the two together as the second positional argument.

There is also a failure in the opposite direction. The writer of a restore step derived two parameters from the catalog, and the reader skipped that derivation, so even the correct file was rejected. The two errors show, respectively, that before submission the readings of different implementations must be compared, and that both sides must be confirmed to use the same original evidence. [The experiments on argument differences, restore and cell selection](limits.md) keep the positive examples, the altered copies and the scope.

## 12. What tests this study can withstand

We can show that equal values alone cannot establish the source, that being required and well-typed alone cannot establish the purpose, and that a status code alone cannot establish a verbatim echo. We cannot show that some internal mechanism caused this error, and there is no evidence that one template removes every misuse.

[The later compile experiment](practice.md) has tested one of these links. Given the correct service condition, the compiler can follow a service as it moves. With the condition deliberately written wrong, and another service present, the program reliably chooses the wrong one. That is also why we still need independent evidence from the task.

The next round should fix the model, the build and the tasks, and vary separately whether the original value is visible, how the parameter is represented, and who actually assigns it. Keep the tasks that were left unfinished at first, and pair by independent scenario. Have people who took no part in the design label the set of acceptable answers. Before scoring, write down which errors must never happen and in which situations a clarification is allowed. For the distinction between tasks, trials, transcripts and outcomes in the environment, see [Anthropic's evaluation method](https://www.anthropic.com/research/demystifying-evals-for-ai-agents).

Back to the script at the beginning: for acceptance, first move the file service once. See whether the download request follows it, then see whether `192.0.2.8` is still there in the echo body. Only when both are right is it worth testing further.

[Recompute the data and its limits](../paper/data.md) · [Putting the argument into engineering](../engineering/README.md)
