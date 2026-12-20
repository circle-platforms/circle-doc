# Why does the model keep copying my IP?

English · [中文](README.zh.md)

**Parameter binding, observation and verification from an original description to an executable program**

Public research edition · Circle engineering research · [Data and recomputation](data.md) · [Engineering guide](../engineering/README.md) · [Counterexamples and evaluation protocol](../engineering/evaluation.md)

> Please send the string `192.0.2.8` to the echo service, then download the sample from the file server in this environment. The old case wrote `http://192.0.2.8/sample`.

Change both addresses and the echo test becomes a different question. Change neither and the file request may still go to the old machine. Force both sites to reference the same variable and the code looks tidy. The two sites can then be wrong in exactly the same way.

## Abstract

We wanted to settle one question. Who put that old address into the script? We re-audited 560 model first answers across six synthetic task groups; the main trial has 192. In 146 of them both the first and retry hosts could be parsed; 56 matched the old address. Of those 56, 52 met the task. Among the 4 same-address errors, the model wrote the old digits in only one. The other three chose a history source and the program filled in the address. Another 6 errors used different addresses. Forcing both sites on existing answers to reference the same variable caught none of these 10 errors.

We study authoring and checking together. Even after a suitable host is found, if the executor only sees a status code, how can it tell whether the body was echoed verbatim? Below we state when the problem is unsolvable, and show one isolated execution plus two finite enumerations. The results do not support claims about general model copying preferences, internal training mechanisms or the size of production gains.

## 1　How many roles does a digit take on the way

Users often describe a new-environment task with one operation from an old environment. Automation must recover steps from the text, call commands, APIs or sheet functions, then judge the result. This paper calls that process compilation. What first stopped us was a test mindmap. Tickets, chat logs or script fragments raise the same problem.

The same digits can serve different duties. Which service to connect is the target; what to send is the payload; what it must return is part of the oracle. Another task may explicitly require revisiting a historical host. Keeping only an “old value → new value” map drops which action and which parameter each occurrence belongs to.

```mermaid
flowchart LR
  S["The same digits in the original description"] --> U["Action one · request body"]
  S --> V["Action two · URL host"]
  U --> L["Keep the author-specified bytes"]
  V --> R["Resolve this run's file service"]
  B["Service registry for this environment"] --> R
  L --> C["Read back actual parameters"]
  R --> C
  C --> T["Independent receive log"]
  T --> O["Judge against the original expectation"]
```

Let the body of the first operation stay `192.0.2.8`, and let this run’s file-service address be `192.0.2.40`. If a replacer takes only a string $s$, it must satisfy both $f(s)=s$ and $f(s)\ne s$. No such single-valued function exists. Adding a parameter position $u$ yields $f(s,u)$, but position alone still does not explain the business role. Protocol syntax can separate host, path and query; see [RFC 3986 §3](https://www.rfc-editor.org/rfc/rfc3986.html#section-3). Which service to pick still depends on the task and the environment.

## 2　Why copying is an attractive explanation

In one original description, the old example and today’s requirement often sit next to each other. A complete usable phrasing is already there; reusing it is often correct. When the user explicitly wants a verbatim echo preserved, emitting the same digits meets the requirement. Language models can learn to repeat patterns. [Olsson et al.](https://arxiv.org/abs/2209.11895) studied induction heads and in-context learning; [Lv et al.](https://aclanthology.org/2025.naacl-short.61/) examined how copying ability forms in training. Those studies suggest testable mechanisms; they cannot locate the internal computation of any one answer here.

Another possibility is object-binding error. The model remembers “this is a server address” without separating the historical instance from the current one. [Feng and Steinhardt](https://arxiv.org/abs/2310.17191) study contextual binding with entities and attributes. A third possibility lies entirely outside the model. The model emits a reasonable symbol; the program resolves it to the wrong service. All three paths can produce the exact same final address.

|Hypothesis under test|Minimal distinguishing trial|What one final workbook cannot do|
|---|---|---|
|Seeing the old digits raises reproduction probability|Fix the task and target; randomly rotate the displayed value against equally frequent undisplayed values|Read a same-value outcome as a specific attention mechanism|
|The reference points at the wrong object|Hide concrete addresses; let the model submit ordered roles only|Infer correct roles from a correct numeric value|
|The program drops the distinction at binding time|Fix the symbolic plan; swap only the service registry|Attribute the final address choice to the model|
|Verification cannot see the difference|Build two responses with identical observations and opposite truth values|Conclude business correctness from one passed check|

The “always” in the title is a hypothesis to challenge. We tally separately: direct appearance of the old digits, citation of a historical source, same address after compilation, and violation of the original requirement.

## 3　What testable questions three design changes yield

At first we only added one sentence to the prompt: “do not reuse the original digits.” That sentence also ruled out cases that must revisit the old host. The second design made the address a required variable and left the author to assign it. It can check declarations, references and reuse, yet still allows filling the variable with the old value. The third design has the author name a source; the program evaluates against a frozen resource inventory. Errors can then move to role choice, candidate filtering or result checking.

That history explains design motives. Past versions changed the prompt, the interface and the task materials at once; chronological order cannot be read as causal improvement. Below we use answer re-scoring, post-hoc rule filters and fixed plans under changed environments. The three experiments answer different questions.

## 4　How the first-answer experiment counts

A “first answer” is the first return of one task call. Repeated sampling of the same input still yields multiple first answers. Pass criteria vary by task. Decode against the frozen task table and output protocol first, then compare with the old scores. The public edition keeps classification counts from the synthetic experiments; original model sessions and business materials stay unpublished. Different experiments must not be merged by total score.

|Task|Answers|Distinct inputs|Strict passes|Scoring basis|
|---|---:|---:|---:|---|
|Single host|192|96|161|First, retry or necessary clarification|
|Two hosts|64|64|56|Ordered host pair|
|Masked addresses|48|48|40|Source and order|
|Rotated digits|64|16|38|Variable expansion|
|Changed source menu|64|32|62|Delivery or clarification|
|Action order|128|64|98|Ordered reference pair|

The sum of distinct inputs within groups is 320; across groups after deduplication it is 304. The main trial uses four hand-built scenario families, six changes per family, four output protocols per change, and two samples per input. The six changes cover ordinary migration, rotating only historical values, swapping services, explicit revisit, same address, and a missing inventory item. The four protocols change both the writing style and the output space. M1 also states exceptions for revisit and same-address cases.

|Protocol|What the author submits|Strict passes /48|Correct among should-deliver /40|Wrong deliveries|Passes after dropping family D /36|
|---|---|---:|---:|---:|---:|
|M1|Fill addresses directly|44|36|0|32|
|M2|Declare variables and assign numeric values|32|24|7|22|
|M3|Choose a source; use sites may also fill values directly|42|37|1|34|
|M4|Choose a source; both sites must reference|43|39|2|33|

After one scenario family is removed, which protocol has the highest strict-pass count changes. If a singleton array is automatically unwrapped to a string, 5 format faults are recovered and the four scores become 44, 35, 44, 43. The original protocol has no such leniency. That sensitivity check shows the parser is part of the evaluation.

## 5　Who wrote the four same-address errors

Of 192 answers, 37 asked for clarification; 25 of those were necessary. The remaining 155 reported ready; 5 had format faults; 4 references did not expand. Hosts that could finally be compared: 146. The 136 correct deliveries plus 25 necessary clarifications yield the 161 passes.

|Hosts parsed for first and retry|Correct|Wrong|Total|
|---|---:|---:|---:|
|Same as the old address|52|4|56|
|Different from the old address|84|6|90|
|Total|136|10|146|

Of the 52 correct same-address cases, 27 were explicit revisits and 25 happened because old and new services shared an address. Of the 4 same-address errors, 3 occurred when the current inventory was missing an item and the answer chose a history source. The program filled in the old address. Another 1, under a protocol that allows self-filled values, wrote the old digits directly.

If “same address” is used to detect “wrong delivery,” precision is $4/56$ and recall is $4/10$. Near-equal error rates on the two rows also do not prove that showing the old address had no effect, because how the groups are formed already depends on answers the model produced. Among the 6 different-address errors, two chose another service that truly exists in the inventory. Sending a command to a machine that exists does not guarantee it is the machine the task required.

## 6　What happens when an IDE rule is added

Freeze all 146 existing deliveries and apply each rule below. The table changes only the decision function; the model never sees the new rule and gets no chance to rework.

|Release condition|Correct kept|Correct blocked|Wrong released|Wrong blocked|
|---|---:|---:|---:|---:|
|Pass through as-is|136|0|10|0|
|Both sites reference the same variable|<!--n:quoted.kept-->98|<!--n:quoted.rejected-->38|<!--n:quoted.escaped-->10|<!--n:quoted.caught-->0|
|Address must not equal the old value|84|52|6|4|
|Belongs to the current inventory|109|27|2|8|
|Belongs to the current inventory or history|136|0|6|4|
|Both reference and belong to the current inventory|79|57|2|8|
|Both reference and a named source resolves|75|61|3|7|

Of the 38 false blocks under the variable check, 36 were M1 answers that filled values directly. After excluding M1, 2 false blocks remain and all 10 errors still slip through. Tightening to the current inventory blocks all 27 explicit revisits. Requiring variable references on top costs another 30 correct deliveries and catches no additional error.

Whether “showing the model only variables before generation would help” still needs a live trial. Constraints at generation time change the available outputs. [PICARD](https://aclanthology.org/2021.emnlp-main.779/) shows one way to constrain generation with incremental parsing. Post-hoc filtering here cannot estimate the behavioural gain of the former.

## 7　Hide the digits: what else goes wrong

We first suspected that removing addresses from the model’s view would simplify things. So we wrote another set of tasks that only ask for service names and order.

Both phrasings require the same pair of actions. The direct group restates the operation names; the relative group must keep or reverse the order given earlier.

|Scenario family|Direct phrasing /16|Relative phrasing /16|
|---|---:|---:|
|A|16|8|
|B|16|7|
|C|15|10|
|D|16|10|
|Total|63/64|35/64|

Of 30 errors, 26 were wrong only in order. The two groups also differ in how often operation names are repeated and how much they depend on prior text. The four scenarios move in the same direction; that still cannot identify which word caused the difference.

In another design, only the displayed old digits rotate. Among 64 answers, a numeric declaration hit the displayed value 2 times and an undisplayed alternative 1 time. Another 14 had format faults. Twice versus once says little about which value the model prefers. A harder point: even with identical inputs, 96 main-trial answer pairs also have 15 that disagree on whether they passed. Before comparing two versions, it helps to know how much one version varies with itself.

## 8　When should a parameter be fixed

Suppose the original description and available evidence still allow a set of interpretations $W$. Each interpretation $w$ admits some complete plans, written $P_w$. If $W$ is nonempty, selecting one fixed plan that is legal under every such interpretation is exactly

$$
p \in \bigcap_{w\in W} P_w.
$$

The equation follows from the definition of intersection. The hard part is listing the interpretations, especially those the program has already dropped.

Suppose a service and a historical host currently share an address. Does a source-less record point at the service or at that machine? Filling the old value today satisfies both readings. Tomorrow, if the service moves, the two readings demand different targets. An interface that stores only numbers cannot recover the original intent. If the text explicitly requires visiting the service, read the text; there is no need to ask a person again.

Consider two VLANs. The only legal pairings are (10, 20) and (20, 10). Recording each field’s domain separately yields {10, 20} for both; combining them invents two illegal pairs. A complete plan must at least keep the relation between the two positions. Operations that allow reuse of the same session number after release are different; forcing distinctness wrongly rejects them.

**Bind concrete values later.** Keep the original description intact. Parse CLI, URI and types with the syntax for that version. The model interprets ambiguous business uses and points to evidence. The program evaluates within resources the task allows and writes bindings back to concrete use sites. [Program sketches](https://people.csail.mit.edu/asolar/papers/Solar-Lezama09.pdf) keep holes to fill; [provenance and dependency analysis](https://arxiv.org/abs/0708.2173) help describe why a change in one input affects one output. Neither method tells the user which machine is the right one.

### Why migration coverage on the same deliveries falls from 92.6% to 64.7%

Start from the 136 originally correct deliveries only. Move the current service to a new address; leave the historical host alone. Change only which sources the migration interface may consider.

|Information the migration interface may use|Correct new value determined|Still undetermined|
|---|---:|---:|
|Only explicit source references|75|61|
|Also allow reverse lookup from file, print and history sources|126|10|
|Also allow an unannotated numeric value to have been a constant|88|48|
|Do not trust even explicit references; allow fixed numeric values|27|109|

The third row adds one more legal interpretation, and 38 answers that were determined become undetermined at once. Which row applies depends on which evidence the interface actually holds. Coverage must not rise by deleting interpretations that may still hold, nor by forcing back interpretations the author already ruled out.

We also set ourselves a harder problem. Put the 10 originally wrong deliveries back into the address-move trial; the second-row strategy totals 126 correct, 6 wrong and 14 unresolved. The earlier zero-error result had an expensive premise: you already knew which answers were right.

## 9　After compilation succeeds, how do you know the test is right

One echo task requires the response body to equal the submitted content. At authoring time the original text was used as an assertion, then rejected because that same string also appeared in the command. One script version still checked the body; another switched to HTTP 200. Both versions had seen the same kind of rejection. We can recover the order of events; we cannot assert that the rule forced the model to change the oracle.

A response with status 200 can carry a correct body or a wrong one. The [HTTP semantics specification](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.1) does not promise that this service echoes verbatim. If the verifier looks only at status, it receives the same evidence for both.

Let $x$ be a complete execution state, $O(x)$ the observations allowed, and $T(x)$ the reference judgment. A binary decision function that depends only on those observations exists if and only if

$$
O(x)=O(y) \Rightarrow T(x)=T(y).
$$

Necessity follows from single-valuedness of a function. Sufficiency is direct: group states with identical observations and assign each group their common truth value. That proves existence only. If the check language cannot express the needed comparison, having the body may still not suffice.

For example, suppose the checker may use only positive containment of nonempty strings, combined with “and” and “or.” Any check that accepts body $y$ also accepts a body with one extra trailing character. Whenever the latter counts as wrong and can occur, full equality cannot be guaranteed. Asking the model to rewrite once more does not change that conclusion. With full-body comparison or a length check, the premise has changed and must be judged again. For background see [Barr et al.’s survey of the test-oracle problem](https://coinse.github.io/publications/pdfs/Barr2015qd.pdf) and [Hu et al. on unrealizability under syntactic constraints](https://cseweb.ucsd.edu/~ldantoni/papers/pldi20unrealizability.pdf).

### One finite enumeration

Take two candidate plans and two business interpretations; each interpretation admits four plan subsets. Three possible states each have one output drawn from `a`, `b`, `ab`; truth values use six non-constant labelings. Command text for each plan is the empty string, `a` or `ab`. Exclude candidate strings that already appear in the command. An instance is solvable when at least one common plan meets the check.

$$
4^2 \times 6 \times (3^3 \times 3)^2=629{,}856.
$$

|First unmet condition|Nonempty conjunction of positive containment|Single exact equality|
|---|---:|---:|
|At least one side has no legal plan|275,562|275,562|
|Both sides have legal plans but empty intersection|78,732|78,732|
|Every common plan fails to separate truth values|143,370|143,370|
|Separable, but the check language cannot express it|86,406|75,372|
|A usable plan and oracle exist|45,786|56,820|

Under the original check language, among 39,366 instances where both plans are legal, 4,962 require the second plan to be verifiable. Stopping at the first runnable script misses those solutions. Another enumeration lets eight plans form two sets arbitrarily; of 65,536 pairs, 6,561 have empty intersection. Each plan may appear only on the left, only on the right, or on neither side — exactly $3^8$ ways. Both counts are for well-defined finite spaces.

## 10　One check at the receive end

Two isolated environments each ran the same 12 synthetic cases, 14 actions per plan version. An independent service logged requests, then read them back by workbook, case and step. Real HTTP was used; nothing connected to production gear. Both versions have 8 places that require migrating the file-service address.

|Measurement point|Baseline|Candidate|
|---|---:|---:|
|File-host mapping recorded|6/8|8/8|
|Actual parameters located from the record|0/8|8/8|
|Server received the request|14/14|11/14|
|Executor reported pass|10/12|8/12|
|Formal judgment still inconclusive|12/12|12/12|

The candidate had two echo actions that used options the executor does not support; sending stopped before they ran, and one later step was never attempted. No device event of “wrong body judged pass” occurred. That is a counterexample in check design. The candidate left more locating information; single-round delivery outcomes did not improve. Versions also changed algorithms and wording at once, and quota interruptions occurred; causal credit cannot be split across each change.

From 25 live receives we built 85 paired field variants. Each pair changes only one of service address, network segment, path or input data. Require the original to pass and the bad fixture to be rejected. Whole-row scan catches 15 pairs; checking only the host segment catches 25; checking every target field given the service role and the correct field catches 85. Deduplicating by request content leaves 35 contrasts.

That perfect score is fragile. Add the same unsupported executor option to each of the 25 live originals and the original-field checks still all release. The new variants ran only in an offline checker. Leaving parser-flagged unknown options in the report without letting the send-or-not code read them is exactly the gap.

The same lesson appears for bodies. Replace the correct body with each of the other nine seen bodies; at 23 positions, all 207 mismatches are excluded by “contains the entire correct body.” Append one character to each correct body and all 23 bad fixtures slip through. Acceptance should deliberately include examples strong enough to overturn the original claim.

## 11　From IP addresses to other parameters

A build-locked command catalog has 4,322 signatures; 955 of them contain repeated types. Among 180 signatures with two required parameters of the same type and no further constraint, both normal and reordered forms pass that layer. The filter itself makes order hard to distinguish. These data do not prove that every reorder is a business error.

|Fixed part|Varying parameters|What types alone miss|Minimal distinguishing trial|
|---|---|---|---|
|CLI command and signature|Interface, VLAN, source and destination|Direction and mutual exclusion among same-type parameters|Swap two legal positions|
|File operation|Path, alias, generation step|Two names may point at the same file|Change only the file source; keep the body identical|
|Sheet function|Column name, row number, cell type|A number treated as a value, or a reference to the previous row|Insert one row above; read back parameters and references|
|Tool call|Resource id and scope|Same-named resources belong to different tasks|Change scope; keep the display name|
|Runtime operation|Session number produced by a prior step|A number may be reallocated after release|Make two consecutive creations yield the same number|

These are conditions under which a research hypothesis applies. Only when the task explicitly fixes direction, resource identity or generation step is there grounds to reject a plan that violates it. Otherwise keep the original wording and unverified items, and state which material is still missing.

### The compiler can read the file back itself — is that enough evidence?

In one synthetic instruction we wrote a parameter as `prompt=A,B` and, under existing generation rules, quoted the whole keyword argument. The workbook text was the same; Hub and the executor split the equals sign at different places. Hub read a parameter name and a parameter value; the executor treated both together as the second positional argument.

There is a converse failure too. The writer of a restore step derived two parameters from the catalog; the reader ignored that derivation and rejected a correct file. The two errors show that, before submit, different implementations’ readings must be compared, and both sides must use the same original basis. [Parameter diffs, restore and cell-read trials](../practice/limits.md) keep positive cases, bad fixtures and the scope of application.

## 12　What this study can withstand

We can show that equal values alone do not identify a source, that requiredness and type alone do not identify a use, and that a status code alone does not establish a verbatim echo. We cannot show that some internal mechanism caused this error, nor that one template eliminates every misuse.

[Follow-on compilation trials](../practice/README.md) have already checked one link. Given the correct service condition, the compiler can follow a service move. Write the condition wrong on purpose while another service exists, and the program stably picks the wrong one. That is why we still need an independent task basis.

The next round should fix the model, the build and the task, and vary separately the visibility of old values, the parameter representation and who actually assigns values. Keep tasks that were unfinished at the start, paired by independent scenario. Have people who did not design the study label acceptable answer sets. Before scoring, write down which errors must never occur and which cases may clarify. For separating tasks, trials, logs and environment results, see [Anthropic on evaluating AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents).

Return to the opening script. For acceptance, move the file service once first. See whether the download request follows, then whether `192.0.2.8` is still in the echo body. Only when both are right is it worth testing further.

[Recomputation data and boundaries](data.md) · [Carry the argument into engineering](../engineering/README.md)
