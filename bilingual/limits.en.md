<!-- English translation of practice/limits.md, block for block. The Chinese source is authoritative. -->

# The workbook reads back fine: why can execution still go wrong?

[Paper](paper.md) · [Address-selection experiment](practice.md) · [Conditions for simplifying fields](../engineering/records.md) · [Comparison counts](../practice/results.json)

A colleague wrote a prompt as `A,B`. In Excel it is a single cell; Hub wrote it, read it once more and also got `A,B`. On the Python side, however, the parameter's name became part of the value.

This is a difference reproduced with synthetic samples. Nothing was executed on a device, and the ratios below cannot be converted into a user error rate.

## 1. Both sides say they understood the same cell

The synthetic method's signature is `command(line, prompt=None, timeout=None)`. The first item is required to be `demo show` and the second the string `A,B`. The two lines below are two ways of writing column G.

```text
demo show,"prompt=A,B"
demo show,"A,B"
```

In the first line the quotation marks enclose the whole keyword argument. When Hub decodes, it removes the outer quotation marks first and then looks for the equals sign. The archived Python reader treats only an equals sign outside quotation marks as a keyword separator. Both accept this line. The former gives `prompt = A,B`; the latter reads the second positional argument as the complete `prompt=A,B`.

Under this signature the second line keeps the original meaning. If there were another, omitted parameter in between, or if `prompt` could only be filled by name, copying the second line could put the value in a different position. **At acceptance, compare the formal parameter actually bound and its value.**

### From 13 examples to 819 short strings

First, 13 values were chosen; for each, real synthetic workbooks were generated with the keyword form and with the positional form, the cells were read back, and the archived Python functions then parsed and bound them. A further 9 characters were taken and every combination of length 1 to 3 was enumerated. This group goes only through parameter encoding and decoding; no workbook was generated for each one. The characters are lowercase a, the digit 0, the Chinese character 「中」, the comma, the equals sign, the two kinds of quotation mark, the backslash and the ASCII space.

|Result of the keyword form|Complete workbooks /13|Short strings /819|
|---|---:|---:|
|Same as required|6|215|
|Binds, but the value or the formal parameter differs|4|191|
|Rejected by Python parsing or binding|2|216|
|The previous layer produced no readable result|1|197|

Both forms were checked against the same preset answers: the keyword forms that were already correct were kept first, and then the positional forms that bind correctly were looked for among the remaining samples. The first group gained 5 more, for a total of 11/13. The short strings gained 188 more, for a total of 403/819. For the other 416, all that can be said is that these two forms produced no verifiable result.

This figure is an after-the-fact upper bound that assumes a reference answer is available. With a direct switch to positional arguments, 74 of the short strings can still be generated yet go wrong or are rejected at the next layer. Before going live for real, it must also be shown that passing the parameter by position is legal, that the runtime entry point is the same, that no default value has been filled in, and that the related permissions and side effects stay unchanged.

### Two conclusions that can be stated more precisely

We also wrapped the second positional argument in double quotation marks and in single quotation marks around the whole value, and gave it directly to the two readers. Taking, in the order original form, positional form, whole-value double quotes, whole-value single quotes, the first result that keeps the original meaning gives 215, 188, 46 and 45 respectively, 494/819 in all. The last two are **hypothetical column G text**: no workbook was generated for each item and the current writer was not changed. This difference decides whether the numbers can be taken as a product capability.

Of the remaining 325, can it be proved that no form at all exists? For one class of them it can.

**171 targets contain leading or trailing whitespace.** Restrict the case to an ordinary single-line G argument that is passed as a string, with no later template filling, in a method that does not pass its data through verbatim. The archived reader removes the outer quotation marks and the leading and trailing whitespace from positional values and keyword values alike. Its set of string results contains no non-empty string that keeps leading or trailing whitespace. More retries will not produce these targets. The other 154 only show that these four forms missed; they cannot be said to have no solution.

**A conditional positive conclusion.** Suppose the second parameter may be passed by position and the target is a single-line, non-empty string. Suppose trimming at either end changes it in neither reader, and the string contains no single quotation mark, backslash or equals sign. Only the parameter reading of the two fixed versions is discussed, on the assumption that characters survive transport unchanged and no further interpolation takes place. Put single quotation marks around the whole string: both readers split on commas outside the quotation marks, and once the outer quotation marks are removed no equals sign remains that could be taken for a keyword, so the original string is obtained. Of the 819 short strings, 180 satisfy this condition, and each was checked and found consistent. The proof here does not cover business authorization, whether Excel can write the value, or any other processing by the executor.

### Challenging "no form exists" once more

One more try: add an ASCII space before the closing quotation mark. For some values that end in a backslash, this space lets the closing quotation mark be recognized, and it is removed again on decoding. Among the 325 undecided short strings above, 12 more values were found that read correctly. Had we called a miss "no solution" one step earlier, these 12 values would have been enough to overturn the conclusion.

To make recomputation easy, the last round fixes the first positional argument as `demo show` and strictly limits the candidates for the second argument to the following 13 constructions.

|Construction|Count|
|---|---:|
|The original string|1|
|The original string in single or double quotation marks, with no space or one ASCII space chosen independently on the left and on the right inside the quotation marks|8|
|The keyword prompt followed by an equals sign and the original string, with no space or one ASCII space chosen independently on each side of the equals sign|4|

The program checks all 13 constructions for every value. A value counts as solved only when both Hub decoding and Python binding keep the original formal parameter and value. Of the 819 targets, 506 have at least one form. The other 313 are classified in order: 171 have leading or trailing whitespace, 112 contain an equals sign, and 30 contain both kinds of quotation mark. The classification describes input features; it does not assert that each group has a single root cause.

What can be proved here is which combinations in this finite space have a solution. The 506 must not be taken as arguments the product has already generated successfully, and the 313 misses do not imply that other encodings, runtime inputs or other signatures have no solution either. For the 171 leading-or-trailing-whitespace targets of the previous section, the additional ground for "no solution" comes from the read operation itself.

## 2. How many negative cases a rule that always rejects can pass

We used the synthetic tests that come with [a public mainline snapshot of Hub](https://github.com/circle-platforms/circle-hub/commit/0dad6826784d13da219d1cfe444209e8b10e636f). The actions, the command catalog, the execution contract and the environment were locked first; then the Excel file was written, and an untouched original and a copy with only one cell changed were read back.

|What is checked|Original passes|Altered copy rejected|Both hold|
|---|---:|---:|---:|
|Eight signature shapes|8/8|8/8|8/8|
|Nine kinds of action block, public snapshot|8/9|9/9|8/9|
|Nine kinds of action block, local candidate|9/9|9/9|9/9|

The eight signature shapes cover device commands, host calls, assertions, waits, key files, certificate files, root certificates and cell selection. Each kind also has one illegal plan. Certificate names and method names are all synthetic data; no certificate was loaded and no external service was accessed. The two groups of experiments overlap and do not add up to 17 independent business scenarios.

The difference arises at `RESTORE_FROM`. A restore action needs a target and a locked catalog root. The writing side computes these two parameters; the reading side at the time compared against the original plan, to which the two had not been added. Even when nobody has touched the workbook, the original is judged inconsistent.

The candidate reading side derives the restore target again from the original plan, the command catalog and the inventory digest. The check still compares the actual parameters item by item. Replace the restore target, replace the inventory digest or remove the catalog, and the check rejects each time. The candidate here has not been deployed.

## 3. The value was fetched but not used

An archived executor marks failure with the string `cell-not-selected` when it cannot fetch a cell. Before a call, if the arguments contain this text, the call is skipped. As it happens, this text also meets the character and length requirements that the cell-selection method sets for legal data.

We replaced the device with a local function that only records the number of calls. The cell-selection function and the call wrapper come from [a pinned historical commit](https://github.com/circle-platforms/circle-hub/blob/0abe2caa7a7549339a3faf964f407432b46e5a42/scripts/real/bed-side/cell_runtime.py#L423-L456).

|Input|Reference requirement|Archived logic|
|---|---|---|
|Ordinary text, leading zeros, a case-difference pair, the 255-character boundary|All four should call|4/4 called|
|A legal value exactly equal to the failure marker|Should call|Not called|
|A legal value containing the failure marker in the middle|Should call|Not called|
|Over the length limit, zero rows matched, several rows matched, illegal characters|All four should stop the dependent call|4/4 stopped|

Changing only to a whole-text equality comparison still misses the second row. With a longer marker, a counterexample can still be constructed as long as the marker remains inside the legal data domain.

The reference implementation uses whether the fetch succeeded to decide whether to continue, and then hands the original value of a successful fetch to the later actions. All ten constructed samples meet the preset requirements. This reference branch did not replace the installed executor. When a value is saved across steps, its producer and its status must be kept as well, and only operations that depend on a failed value should stop. Whether independent operations and cleanup continue is decided by the agreement of the original task.

## 4. Only a variable name changed, yet the address-replacement record changed

Give two explicitly declared bindings the same original address. The target of the left operation should be `192.0.2.31` and that of the right one `192.0.2.32`. The execution parameters keep both targets, but the existing address-replacement table requires original and target addresses to correspond one to one.

|Synthetic comparison|The two actual arguments|Registered target|
|---|---|---|
|The left variable sorts first|.31, .32|Only .31|
|The right variable sorts first|.31, .32|Only .32|
|The two bindings use different original addresses|.31, .32|Both kept|

This difference was obtained at the deterministic plan-evaluation entry point. It is not claimed that two contradictory declarations could pass formal approval. The revised local candidate points out the position of the conflict under both namings. Referring to the same target repeatedly remains legal, and body text with no declared replacement is still kept as written.

If the task really does require two different targets, the old single-valued mapping cannot express it. The independent declaration of each point of use should be kept; the one that sorts first must not override the other. The current candidate merely stops emitting a distorted single-valued declaration; it does not introduce a one-to-many mapping for the whole project.

## 5. What decisions these results can support

|What one wants to simplify|Which evidence to keep first|The comparison that would overturn the simplification|
|---|---|---|
|Dropping an explicit parameter|The basis on which it can be uniquely determined in the current version, scope and moment|The same key produces two mutually exclusive legal outputs|
|Unifying encoding and decoding|The parameters and roles that the actual consumer sees|The same cell is read differently in a command and in a literal assertion|
|Dropping a runtime dependency|The producing step, the storage location, the time of use and the failure status|Two fetches return the same value, but the producing step or the availability status differs|
|Reducing review|The frozen inputs and independent expectations that could change the conclusion|The original and the altered copy are both rejected, or both let through|

The claim that "as long as one parser is self-consistent, it can be generalized" can already be ruled out. Historical material can show what happened before. A new task still has to check the version, the unseen inputs and the actual effect of execution. Whenever any basis that would change the judgment is missing, the matter stays within the scope still to be verified.

## 6. Where to recheck

Run in the root of this repository. The first group needs only Node.js 24 and recomputes the categorized counts of the synthetic data and the checker tests.

```sh
node practice/reproduce.mjs
node --test tests/*.test.mjs
```

The steps below need Hub source code that you own and trust, with the project dependencies installed. The pinned version is the mainline revision above. The script loads local code and synthetic fixtures. That snapshot is expected to exit with status 1 and list `RESTORE_FROM` and `ambiguous_mapping`, which mean, respectively, that the original of a restore action fails to read back and that the address-replacement record changes with a rename. A candidate gets status 0 only if the original passes and the altered copy is rejected. The repository does not install candidate software for the reader. The [continuous check](../.github/workflows/check.yml) runs `workbook.mjs` and `cell_probe.py` against the public circle-hub at these two revisions on every push and requires the results above. Every Monday it also runs once against the circle-hub mainline and states in the job summary whether these two failures are still present.

```sh
node practice/workbook.mjs "$HUB_CHECKOUT"
```

The cell-selection comparison uses Python 3.9 or newer and a local Git repository that holds the corresponding history. The script first checks the SHA-256 of the two public source files and takes only the functions and types it needs. Exit 0 means that the two specified counterexamples and the result of the reference branch were reproduced.

```sh
python3 -I -S -B practice/cell_probe.py "$HUB_CHECKOUT"
```

The argument-difference experiment also needs the original version of the Python reader, which you must be authorized to use. The repository does not distribute it. The script loads only the five parsing functions whose digests were checked, binds under the synthetic signature and calls no method. The directory given when generating the samples must be trusted. Write samples.json only in a new experiment directory and keep the earlier originals. Without this file, only the published categorized counts can be recomputed.

```sh
node practice/workbook.mjs "$HUB_CHECKOUT" --surface > samples.json
python3 -I -S -B practice/compare_readers.py "$AUTHORIZED_READER" < samples.json
```

`readerPairs` in the [categorized data](../practice/results.json) is grouped by the results of the two forms and the number of occurrences. The two columns come from the same input. A selection strategy can only be counted by row; the correct counts of the two columns must not be added together. The experiment used no new model answers and no real devices.
