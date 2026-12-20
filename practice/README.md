# Change one address condition: does the file request follow the service?

English · [中文](README.zh.md)

[Research paper](../paper/README.md) · [Conditions written before the trial](../engineering/evaluation.md) · [Deidentified results](results.json) · [Recompute program](reproduce.mjs)

Two interface addresses are equally legal, and the sort order is stable. Today the file service moves from A to B, yet the script still looks for A. We froze the original plan and traced inventory, parameters and the workbook until we saw where the program dropped the move.

## 1　The information lost first

The inventory knows which device a service is registered on, which address and port, and which transport. The old backend-address declaration only required a server. At compile time, ordinary interfaces and registered services both took part in address selection. After two services swap ports, the candidate addresses and their duplicate counts can be identical.

Suppose a selector looks only at that projection. With the same input on both sides, its definite answer is the same too. Once the task requires the file request to follow the unique TCP 80 service, the two targets are mutually exclusive. Re-sorting cannot get both sides right.

That counterexample has a premise. When any legal interface is enough, the old choice may still fully meet the contract. We did not force every backend address to look up a service.

## 2　An optional condition on backend binding

On a local experiment branch, address declarations keep the existing device, address-family and same-segment constraints. When the task names a concrete service, one more condition is allowed. Synthetic example:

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

The parser first takes registrations by device, protocol and port, intersects them with the interfaces that device actually owns, then checks address family, exclusions and declared segment conditions. It uses each interface’s own segment. Duplicate registrations of the same address count once. When uniqueness is required, no matching address or several different addresses means no automatic choice. Without a declared service, the old interface-selection rules continue.

One misleading diagnosis was also fixed. When a variable is declared but no matching service is found, the fault belongs on the service condition. Another use that truly never declared the variable still localizes to the parameter itself.

## 3　Which material was recompiled

The baseline of this earlier experiment is [this public Circle Hub revision](https://github.com/circle-platforms/circle-hub/commit/0dad6826784d13da219d1cfe444209e8b10e636f). Changes ran only in an isolated worktree. These results retain their original provenance. The [current Hub workbook observation](limits.md) is recorded separately.

First, the old experiment’s own compiler read back 13 matching drafts for 12 synthetic cases (one case had two equivalent drafts). Rebuilt old workbooks matched by digest. The mainline generator version differs, so old approvals do not transfer. In 8 plans’ recompose records, the relocate-position field differs from the old version; that difference is kept. Each version re-parses the same drafts and feeds the generator new input in an independent software trial. Old approvals or dispatch receive records were not treated as new results.

Each workbook has 14 actions: 10 file reads and 4 echoes. Only the interface or service registration of the file service changes each time. Plans are checked for full commands, action order and criteria first; then row numbers and arguments are read back from the generated workbook. Aside from the file host that should change, path, query, payload and echo actions must stay the same.

## 4　Comparing three versions

Each group uses the same 58 candidate addresses. Every pair has two environments; the reference answer is A then B. Both sides must be correct to count as a hit.

|Environment fact changed only|Mainline, old declaration|Experiment, old declaration|Experiment, correct service condition|
|---|---:|---:|---:|
|File service moves from A to B|0/58|0/58|58/58|
|Two TCP services swap ports|0/58|0/58|58/58|
|Same-port services swap TCP and UDP|0/58|0/58|58/58|
|Both-side hits|0/<!--n:quoted.pairs-->174|0/<!--n:quoted.pairs-->174|<!--n:quoted.pairs-->174/<!--n:quoted.pairs-->174|
|Per-side hits|174/348|174/348|348/348|
|Only reverse interface and registration order; execution arguments unchanged|348/348|348/348|348/348|

On the mainline, each group has 50 pairs that pick A on both sides and 8 that pick B on both. The two old-declaration selections match item by item. With the correct service condition, all 174 workbook pairs change commands as required. Each group configuration yields 348 workbooks; unique by file digest they are 9, 9 and 59. These environments come from one plan set and are not 174 independent business scenarios.

The software trial fed the service condition straight into the plan. The contrast changes both the program’s capability and what it can see. It answers whether the compiler still picks the wrong interface when the correct service is known. It does not measure how often a model independently understands a service requirement. If a formal receiver must re-prove service identity, keep the original declaration and matching snapshot; the final address alone is not enough.

## 5　Deliberately wrong conditions

Keep the original correct target and give a wrong service condition. To isolate address selection, this item only replays parameter evaluation for one file request; it does not generate another workbook set.

|How the condition is wrong|Right|Wrong|Unresolved|
|---|---:|---:|---:|
|Only one service, but another port is required|0|0|116|
|A second service exists, pointing at another port|0|116|0|
|A second service exists, pointing at another transport|0|116|0|

All 116 pairs in the last two rows change address with the environment, and **every time they follow the wrong service**. Checking “the address changed” would score all 116 as correct. That is why the reference answer must come from an independent task requirement, not from the condition the author submitted.

Five more boundaries were tested: no registration, two different qualifying addresses, duplicate registration of the same address, wrong protocol only, wrong port only. With a declared service, only the duplicate-registration group yields a unique value; the other four keep the problem unresolved. That result does not prove a device is offline.

## 6　When the service follows, what else can still fail

The address trial keeps the other text in the command. To prove the executor also receives what was meant, decoded formals, output channels and runtime references still need checking. Later [workbook and cell-read trials](limits.md) found different counterexamples in those three places. They do not enter the address-selection 174 pairs, and the 174 successes do not cancel them.

## 7　How to recompute

From the repository root, with Node.js 24:

```sh
node practice/reproduce.mjs
```

By default it rebuilds the A/B contrasts from classification counts and recomputes pair results with the [same skill checker](../skills/parameter-binding/scripts/check-pairs.mjs). It does not call Hub. File digests, full workbooks and raw sessions are not distributed with the deidentified release. This count table alone cannot prove the workbook generation process.

There are also 32 newly generated small pairs. They combine two address families, two transports, four ports and two interference modes, and keep one string with a leading zero. That item calls the compiler’s pure function and covers argument generation. Ordinary declarations are 0/32 on mainline and experiment; the experiment’s declared-service form is 32/32.

Run the optional checks only when you own and trust the matching source. The program loads the local module you provide. `basic` tests the old declaration; `qualified` requires the module to support the new condition. Old versions do not offer that capability. Downloading this documentation alone does not change the compiler.

```sh
node practice/reproduce.mjs basic "$LOWERING_MODULE"
node practice/reproduce.mjs qualified "$LOWERING_MODULE"
```

In Circle Hub source, the module path is `packs/workflow/case-compile/functions/generated/skills/command-tools/plan-lowering/index.ts`. When an old version lacks support, silently ignoring the new field must not be treated as compatibility.

This run requested no new model, dispatched nothing to a device, and reports no new business pass rate. The next measurement of most value is whether authors decide for themselves, from the source description, whether to fill a service condition. Keep samples that deliberately supply a wrong condition, and check whether reviewers can point to where the basis is wrong.
