# The workbook reads back — why can execution still fail?

English · [中文](limits.zh.md)

[Paper](../paper/README.md) · [Address-selection trial](README.md) · [Field-reduction conditions](../engineering/records.md) · [Contrast counts](results.json)

A colleague wrote a prompt as `A,B`. Excel had one cell; Hub wrote it and read it back as `A,B`. On the Python side, the parameter name became part of the value.

This is a difference reproduced on synthetic samples. Nothing ran on a device, and the rates below must not be converted into a user error rate.

## 1. Both sides say they read the same cell

The synthetic signature is `command(line, prompt=None, timeout=None)`. The first argument must be `demo show` and the second the string `A,B`. The two lines below are two ways to write column G.

```text
demo show,"prompt=A,B"
demo show,"A,B"
```

In the first line the quotes wrap the whole keyword argument. Hub decoding strips the outer quotes then looks for `=`. The archived Python reader treats only `=` outside quotes as a keyword separator. Both accept the line. The former yields `prompt = A,B`; the latter reads the second positional as the whole `prompt=A,B`.

The second line keeps the intended meaning under this signature. If a middle argument were omitted, or `prompt` could only be filled by name, copying the second line could shift positions. **At acceptance, compare the actual bound formals and values.**

### From 13 examples to 819 short strings

First take 13 values, build real synthetic workbooks as keyword and as positional arguments, read the cells back, then parse and bind with the archived Python function. Separately take 9 characters and enumerate every combination of length 1–3. That set only exercises argument encode/decode; it does not generate a workbook per item. The characters are lowercase a, digit 0, the Chinese character “中”, comma, equals, both quote marks, backslash and a half-width space.

|Keyword-form result|Full workbook /13|Short string /819|
|---|---:|---:|
|Matches the requirement|6|215|
|Binds, but value or formal differs|4|191|
|Python parse or bind rejects|2|216|
|Earlier layer produced nothing readable|1|197|

Checking both forms against the same preset answers, keep keyword forms that are already correct, then among the rest find positional forms that bind correctly. The first group finds 5 more for 11/13 total. Short strings find 188 more for 403/819. The remaining 416 only say that these two forms did not yield a verifiable result.

That number is a post-hoc upper bound when a reference answer exists. Switching straight to positional still leaves 74 short strings that generate yet fail or reject at the next layer. Shipping for real still needs proof that positional passing is legal, the runtime entry is the same, defaults were not filled in, and related permissions and side effects stay.

### Two conclusions that can be stated more precisely

We also wrapped the second positional in full double quotes and full single quotes and handed both to the two readers. Taking the first form that keeps the intended meaning in the order original, positional, full double quotes, full single quotes gives 215, 188, 46 and 45. Together 494/819. The last two are **hypothetical column-G text**; no workbook was generated per item and the current writer was not changed. That difference decides whether the number can be treated as a product capability.

Of the remaining 325, can we prove that no form works? One class can.

**171 targets have leading or trailing whitespace.** Restricted to ordinary single-line G arguments, passed as strings, with no later template fill, and not a pass-through method. The archived reader strips outer quotes and leading/trailing whitespace from both positional and keyword values. Its string-result set has no non-empty string that keeps that whitespace. More retries will not produce those targets. The other 154 only show that these four forms missed; they are not proved unsolvable.

**One conditional positive conclusion.** Suppose the second argument may be positional, and the target is a non-empty single-line string. Neither reader’s edge trimming changes it, and the string contains no single quote, backslash or equals. Discussing only the argument readings of two fixed versions, assume characters survive transmission and no interpolation follows. Wrapping the whole string in single quotes, both readers split commas outside quotes and, after stripping the outer quotes, see no `=` that would be treated as a keyword — they recover the original string. Of the 819 short strings, 180 meet this condition; each was checked and matched. The proof does not cover business authorization, whether Excel can write the value, or other executor handling.

### Challenge “no form works” once more

Try again: add a half-width space before the closing quote. For some values that end in a backslash, that space lets the closing quote be recognized and is then stripped on decode. Among the 325 unresolved short strings above, 12 more values read correctly. Had we called every miss unsolvable one step earlier, those 12 would overturn the conclusion.

For recomputation, the last round fixes the first positional as `demo show` and strictly limits second-argument candidates to these 13 constructions.

|Construction|Count|
|---|---:|
|Original string|1|
|Single or double quotes around the original, with optional one half-width space on the left and/or right inside the quotes|8|
|Keyword `prompt` then `=` and the original, with optional one half-width space on each side of `=`|4|

The program checks all 13 constructions for each value. A solution exists only when both Hub decode and Python bind keep the original formal and value. Of 819 targets, 506 find at least one form. The other 313 are classified in order: 171 with leading/trailing whitespace, 112 containing `=`, 30 containing both quote kinds. The classes describe input features; they do not assert one root cause per group.

What can be proved is which combinations in this finite space have a solution. The 506 must not be treated as parameters the product already generated successfully, and the 313 misses do not prove that other encodings, runtime inputs or other signatures have no solution. For the 171 leading/trailing-whitespace targets in the previous section, the extra unsolvability basis comes from the read operation itself.

## 2. How many negative cases can a rule that always rejects pass?

We used the synthetic tests shipped with the [Hub public mainline snapshot](https://github.com/circle-platforms/circle-hub/commit/0dad6826784d13da219d1cfe444209e8b10e636f). Lock actions, command catalog, execution contract and environment first, then write Excel and read back one untouched original and one copy that changes a single cell.

|Check target|Original passes|Bad copy rejected|Both|
|---|---:|---:|---:|
|Eight signature shapes|8/8|8/8|8/8|
|Nine action blocks, public snapshot|8/9|9/9|8/9|
|Nine action blocks, local candidate|9/9|9/9|9/9|

The eight signature shapes cover device commands, host calls, assertions, waits, key files, certificate files, root certificates and cell read. Each class also has an illegal plan. Certificate and method names are synthetic; no certificate was loaded and no external service was reached. The two experiments overlap; they do not add to 17 independent business scenarios.

The difference is in `RESTORE_FROM`. A restore action needs a target and a locked directory root. The writer computes both; the reader at the time compared against the original plan that did not supply those two fields. Even when nobody touched the workbook, the original was judged inconsistent.

The candidate reader re-derived the restore target from the original plan, command catalog and inventory digest. Checking still compared actual arguments item by item. Changing the restore target, changing the inventory digest or removing the directory all rejected. That candidate was not deployed during the experiment.

## 3. A value was read and then not used

An archived executor marks a failed cell read with the string `cell-not-selected`. Before a call, if any argument contains that text, the call is skipped. That same text also meets the cell-read method’s character and length rules for legal data.

We replaced the device with a local function that only counts calls. The cell-read function and call wrapper come from a [fixed historical commit](https://github.com/circle-platforms/circle-hub/blob/0abe2caa7a7549339a3faf964f407432b46e5a42/scripts/real/bed-side/cell_runtime.py#L423-L456).

|Input|Reference requirement|Archived logic|
|---|---|---|
|Ordinary text, leading zero, case contrast, 255-character boundary|All four should call|4/4 calls|
|Legal value exactly equal to the failure marker|Should call|Did not call|
|Legal value containing the failure marker inside|Should call|Did not call|
|Over length, zero-row match, multi-row match, illegal characters|All four should stop dependent calls|4/4 stopped|

Switching only to full-string equality still misses the second row. A longer marker that remains inside the legal data domain can still build a counterexample.

The reference implementation uses whether the read succeeded to decide whether to continue, then hands the successful original value to later actions. All ten constructed samples meet the preset requirements. That reference branch did not replace the installed executor. Across steps, keep producer and status; only operations that depend on a failed value should stop. Whether independent operations and cleanup continue follows the original task’s contract.

## 4. Only the variable name changed — the relocate record changed too

Fill the same original address into two explicitly declared bindings at once. The left action’s target should be `192.0.2.31` and the right `192.0.2.32`. Execution arguments keep both targets, but the existing relocate table requires a one-to-one map from original address to target address.

|Synthetic contrast|Two actual arguments|Registered targets|
|---|---|---|
|Left variable sorts first|.31, .32|Only .31|
|Right variable sorts first|.31, .32|Only .32|
|Two bindings use different original addresses|.31, .32|Both kept|

This difference appears at a deterministic plan-evaluation entry. It does not claim that two contradictory declarations would pass formal approval. The revised local candidate names the conflict site under both naming orders. Repeated references to the same target remain legal; payloads without a declared replacement stay as written.

If the task requires two different targets, the old single-value map cannot express it. Keep an independent declaration per use site. The candidate tested in that experiment stopped emitting a distorted single-value declaration and left the conflict unresolved.

### Observation on the current public Hub

The [separate observation record](hub-observation.json) was generated from public circle-hub at [<!--n:hubObservation.revision-->`880d1a9686e3ce65b0620daf852ab6bf6ed33228`](https://github.com/circle-platforms/circle-hub/commit/880d1a9686e3ce65b0620daf852ab6bf6ed33228). This is the source actually read for this observation. The earlier tables retain their own source and results.

<!--table:hubObservation.workbook-->
|Current synthetic comparisons|Original passes|Bad copy rejected|Both|
|---|---:|---:|---:|
|Signature shapes|8/8|8/8|8/8|
|Action blocks|9/9|9/9|9/9|

The restore original now passes and its altered target is rejected. The address comparison supplies a synthetic recomposition receipt so the recorded per-use changes can be inspected. Under either naming order the plan retains each expected target and its position. The observed strategy is <!--n:hubObservation.rename-->`positional_rebindings`. The compatibility replacement list stays empty when the same author address has distinct targets, and the individual use records preserve the mapping. Distinct author addresses still retain their expected replacements. The recorded Hub tree no longer contains the historical cell-reader files. Current executor behaviour remains unmeasured.

## 5. What decisions these results can support

|Simplification wanted|Evidence to keep first|Contrast that overturns it|
|---|---|---|
|Drop an explicit parameter|The basis on which it is uniquely determined under the current version, scope and time|The same key yields two mutually exclusive legal outputs|
|Unify encode/decode|The arguments and roles the actual consumer sees|The same cell has different readings in a command and in a literal assertion|
|Drop a runtime dependency|Producing step, storage place, take time and failure status|Two reads match while the producing step or availability differs|
|Shrink review|Frozen inputs and independent expectations that can change the conclusion|Original and bad copy both rejected, or both accepted|

We can already reject the claim that “one self-consistent parser is enough to generalize”. Historical material can say what happened before. New tasks still need version checks, unseen inputs and actual execution effects. Any missing basis that would change a judgment stays in the to-be-verified set.

## 6. Recompute entry

Run from this repository’s root. The first group needs only Node.js 24 and recomputes classification counts and checker tests on synthetic data.

```sh
node practice/reproduce.mjs
node --test tests/*.test.mjs
```

Use a clean, trusted checkout of the current public Hub with its project dependencies installed. The workbook script loads local code and synthetic fixtures. Status 1 with a complete report names failed comparisons. Status 0 means the independent comparisons matched. [Continuous check](../.github/workflows/check.yml) resolves circle-hub's public `main` once at the start of each run and records the revision and current observations in the job summary. If the observations change, recompute the research record. The historical workbook results above belong to the experiments that produced them.

```sh
node practice/workbook.mjs "$HUB_CHECKOUT"
node .github/checks/hub-snapshot.mjs "$HUB_CHECKOUT" --write
```

The separate historical cell-read contrast uses Python 3.9 or newer and a local Git repository that holds the reviewed historical commit. The script checks SHA-256 of the two public sources before taking only the needed functions and types. Exit 0 means it reproduced the two historical counterexamples and the reference branch’s results. It does not load an arbitrary current reader.

```sh
python3 -I -S -B practice/cell_probe.py "$HUB_CHECKOUT"
```

The argument-difference experiment also needs an authorized original-version Python reader. This repository does not distribute it. The script loads only five parse functions whose digests were checked, binds under the synthetic signature and does not call methods. Directories given when generating samples must be trusted. Write samples.json only in a new experiment directory; keep prior originals. Without that file, only the published classification counts recompute.

```sh
node practice/workbook.mjs "$HUB_CHECKOUT" --surface > samples.json
python3 -I -S -B practice/compare_readers.py "$AUTHORIZED_READER" < samples.json
```

In [classification data](results.json), `readerPairs` groups by result of the two forms and how often they appear. Both columns come from the same input. A selection strategy may only count by row; it must not add the two columns’ correct counts. The experiment used no new model answers and no real device.
