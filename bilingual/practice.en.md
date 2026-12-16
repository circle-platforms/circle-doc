<!-- English translation of practice/README.md, block for block. The Chinese source is authoritative. -->

# Change one address-selection condition: does the file request follow the service?

[Research paper](paper.md) · [Conditions written down before the experiment](../engineering/evaluation.md) · [Deidentified results](../practice/results.json) · [Recomputation program](../practice/reproduce.mjs)

The interface addresses of two machines are equally valid, and their ordering is stable. Today the file service moves from A to B, and the script still looks for A. We fixed the original plan and followed it through the inventory, the parameters and the workbook before we could see at which step the program lost the move.

## 1. The information lost first

The inventory knows on which device, at which address and on which port a service is registered, and which transport protocol it uses. The original backend address declaration asks only for a server. At compile time, ordinary interfaces and registered services take part in address selection together. After two services swap ports, the candidate addresses and their repeat counts can be exactly the same.

Suppose a selector looks only at this projection. The two sides give it the same input, so its deterministic answer is the same too. As soon as the task states that the file request must follow the only TCP 80 service, the two targets are mutually exclusive. Tuning the ordering once more cannot get both right.

This counterexample has a precondition. When any valid interface will do, the original selection may still meet the agreement in full. We did not change every backend address to a mandatory service lookup.

## 2. Adding one optional condition to the backend binding

On a local experimental branch, the address declaration keeps the existing device, address-family and same-subnet constraints. When the task names a specific service, one more condition is given. A synthetic example follows.

```json
{
  "address_bindings": {
    "file_host": {
      "role": "backend_server",
      "family": "ipv4",
      "device": "files",
      "service": { "proto": "tcp", "port": 80 }
    }
  }
}
```

The resolver first takes the registrations by device, protocol and port, then intersects them with the interfaces the device actually owns, and checks the address family, the exclusions and the declared subnet conditions. It uses the interface's own subnet. The same address registered more than once counts once. When a unique address is required, the resolver must not pick one on its own, whether no address qualifies or several different ones do. When no service is declared, the original interface selection rule still applies.

A diagnostic that easily misleads was corrected as well. When a variable is declared but no matching service is found, the problem should be reported on the service condition. A variable that really is undeclared elsewhere must still be located at the parameter itself.

## 3. Which materials were recompiled

The mainline baseline is [a public revision of Circle Hub](https://github.com/circle-platforms/circle-hub/commit/0dad6826784d13da219d1cfe444209e8b10e636f). The change was made only in an isolated worktree. This repository publishes the research results and the recomputation tools; no new version was released to Hub.

First, the old experiment's own compiler read back the 13 matching drafts of the 12 synthetic cases. One of the cases has two equivalent drafts. After the old workbooks were rebuilt, the digests matched. The mainline generator is a different version, so the old approvals cannot be applied directly. In the recomposition records of 8 plans, the field that holds the address-replacement position differs from the old version, and this difference is kept. Each version parses the same drafts again and gives the generator fresh input in an independent software experiment. No old approval or old dispatch receipt was treated as a new result.

Each workbook has 14 actions: 10 read a file and 4 are for echo. Each run changes only the interface where the file service lives, or the service registration. The full commands, the action order and the criteria are checked on the plan first, then the row numbers and parameters are read back from the workbook actually generated. Apart from the file host, which should change, the path, the query, the body and the echo actions must all stay as they were.

## 4. Comparing three versions

Every group uses the same 58 alternative addresses. Each pair contains two environments, with the reference answer A first and then B. A pair counts as matched only when both sides are correct.

|The only environment fact changed|Mainline, original declaration|Experimental, original declaration|Experimental, correct service condition given|
|---|---:|---:|---:|
|The file service moves from A to B|0/58|0/58|58/58|
|Two TCP services swap ports|0/58|0/58|58/58|
|Services on the same port swap TCP and UDP|0/58|0/58|58/58|
|Both sides matched|0/174|0/174|174/174|
|Sides matched one by one|174/348|174/348|348/348|
|Only the interface and registration order reversed, execution parameters unchanged|348/348|348/348|348/348|

In each group, the mainline output picks A on both sides in 50 pairs and B on both sides in 8 pairs. The two configurations that use the old declaration make the same selection item by item. Once the correct service condition is added, the commands of all 174 workbook pairs change as required. Each configuration generates 348 workbooks; deduplicated by file digest they come to 9, 9 and 59 respectively. These environments come from the same set of plans and must not be taken as 174 independent business scenarios.

The software experiment gave the service condition to the plan directly. The comparison changed both what the program can do and what it can see. The question it answers is "when the correct service is known, does the compiler still pick the wrong interface". It did not measure the probability that a model understands the service requirement on its own. If the formal recipient still needs to prove the service identity again, the original declaration and the matching snapshot must be kept; the final address alone is not enough.

## 5. Writing the condition wrong on purpose

The original correct target is kept and a wrong service condition is given instead. To isolate the selection behaviour, this item replays only the parameter evaluation of one file request and generates no further set of workbooks.

|How the condition is wrong|Correct|Wrong|Undetermined|
|---|---:|---:|---:|
|Only one service exists, but another port is required|0|0|116|
|A second service exists, on another port|0|116|0|
|A second service exists, on another transport protocol|0|116|0|

In the last two groups, all 116 pairs changed the address with the environment, and **every one of them followed the wrong service**. A check that "the address changed" would count all 116 pairs as correct. This is why the reference answer has to come from an independent task requirement and cannot be derived backwards from the condition the author submitted.

Five boundary cases were tested as well: no registration, two different qualifying addresses, the same address registered twice, only the wrong protocol, and only the wrong port. With a service declared, only the duplicate-registration group resolves to a unique value; the other four groups keep an unresolved question. This result does not prove that a device is offline.

## 6. The service is followed correctly: what else can go wrong

The selection experiment kept the rest of the command text unchanged. To show that the runner also receives it as intended, the decoded formal parameters, the output channel and the runtime references still have to be checked. The later [workbook and cell-selection experiments](limits.md) found different counterexamples in these three places. They cannot be counted among the 174 selection pairs, and the 174 successes cannot offset them.

## 7. How to recompute

Use Node.js 24 in the repository root.

```sh
node practice/reproduce.mjs
```

By default it rebuilds the A/B comparison from the categorized counts and recomputes the paired results with [the same skill checker](../skills/parameter-binding/scripts/check-pairs.mjs). Hub is not called here. File digests, complete workbooks and original sessions are not distributed with the deidentified edition. This table of counts cannot by itself prove how the workbooks were generated.

There are also 32 pairs of newly generated small examples. They combine two address families, two transport protocols, four ports and two kinds of interference, and keep one string with leading zeros. This item calls the compiler's pure functions directly and covers everything up to parameter generation. The ordinary declaration scores 0/32 on both the mainline and the experimental version, and the service-specific declaration scores 32/32 on the experimental version.

Run the optional checks below only if you own and trust the corresponding source code. The program loads the local module you supply. `basic` tests the original declaration; `qualified` requires the module to support the new condition. The old version does not provide this capability. Downloading the documents from this repository alone does not modify the compiler.

```sh
node practice/reproduce.mjs basic "$LOWERING_MODULE"
node practice/reproduce.mjs qualified "$LOWERING_MODULE"
```

In the Circle Hub source, the module path is `packs/workflow/case-compile/functions/generated/skills/command-tools/plan-lowering/index.ts`. When an old version does not support the new field, silently ignoring it must not be passed off as compatibility.

This round made no new model requests, dispatched nothing to a device and produced no new business pass rate. The most valuable next measurement is to let the author decide from the original description whether to fill in a service condition. Keep the samples that deliberately supply a wrong condition alongside, and check whether a reviewer can point out exactly where the stated basis is wrong.
