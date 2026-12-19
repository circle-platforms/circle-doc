# Paired replay input

Use a nonempty JSON array. Each entry has a unique id, relation (change or preserve), left, and right. Each side contains a nonempty list of allowed complete projections and an observation. Project only the relevant fields. List whole combinations to preserve dependencies. The following example uses synthetic labels.

```json
[
  {
    "id": "move",
    "relation": "change",
    "left": {
      "allowed": [{"host":"A","payload":"A"}],
      "observed": {"state":"value","value":{"host":"A","payload":"A"}}
    },
    "right": {
      "allowed": [{"host":"B","payload":"A"}],
      "observed": {"state":"value","value":{"host":"B","payload":"A"}}
    }
  }
]
```

For change, keep the two permitted sets disjoint; for preserve, use the same set on both sides. Use a different comparison when the expected sets overlap only partly. The checker requires both projections to belong to their respective sets and to satisfy the relation.

Record a missing observation as {"state":"unobserved"}, a pending choice as {"state":"unresolved"}, and a confirmed refusal as {"state":"rejected"}. These count separately from a wrong value. A positive pair requires two observed values. To test a required refusal, project the observed decision as an ordinary value and give the required decision as the expected value. Don't treat a missing receive record as a refusal, because lack of evidence does not confirm the target rejected the request.

Both command-line tools require valid UTF-8 and unique JSON object keys. Numeric literals are restricted to decimal safe integers with no exponent, fractional part, or negative zero. Preserve exact values as strings. Use the command-line tools on the original file: already parsed values cannot recover lost digits or overwritten properties.

The checker uses structural equality of JSON values. Normalize only what the contract permits, such as an unordered set. Keep ordered arrays in order. The output lists counts and positions rather than projected payloads. Exit status 0 means every given pair matched, 1 means at least one did not match, and 2 means input or usage error. The checker does not establish where the supplied observations or allowed values came from.

## Before removing a field

Use `check-reduction.mjs` when several histories could become indistinguishable after a proposed change. Identify exactly which earlier facts the new decision will see. Don't include an answer or a future observation in that key, because that leaks information unavailable at decision time.

```json
[
  {"key":["reader","text"],"allowed":[["A"],["B"]],"chosen":["B"]},
  {"key":["reader","text"],"allowed":[["B"],["C"]],"chosen":["B"]}
]
```

Each row gives the retained `key`, the complete jointly allowed outputs under the original requirement, and the candidate's `chosen` output when measured. Use null for unknown permissions and an empty array for a confirmed empty domain. If a decision to abstain is itself legitimate, encode that decision as an explicit allowed output. Use unique JSON object fields. Keep identifiers, decimal values, signed zero, and values requiring precision as strings.

The checker intersects all known output sets in each group. An empty intersection refutes a fixed decision for that group, even if all pairs overlap. A known empty domain is reported separately. A missing source, single observation, or unmeasured choice cannot establish compatibility. Repetition may be correlated. A passing result only means the observed choices are constant in the group and satisfy the supplied sets. A task that permits random selection needs a different specification.

Exit 0 means all groups were compatible on this sample, 1 identifies a conflict or insufficient evidence, and 2 signals bad input. Only indices, counts and classifications are printed. No credential or raw data is needed.

## Declared matrix

The array form groups the given rows. It cannot distinguish a repeated input from a new combination and cannot detect entirely absent groups. For a known finite product of independent input axes, pass an object to the same command instead.

```json
{
  "domains": {"build":["new"],"target":["A","B"]},
  "retain": ["build"],
  "observations": [
    {"input":{"build":"new","target":"A"},"allowed":["read-A"],"chosen":"read-A"},
    {"input":{"build":"new","target":"B"},"allowed":["read-B"],"chosen":"read-A"}
  ]
}
```

Name every axis exactly once within its declared domain in each observation's input. Retain a strict subset of field names; an empty retained subset tests whether a constant choice suffices. Don't supply a separate key, because the checker derives it from the retained inputs and counts distinct full inputs, repeated observations, and missing combinations. Two trials of the same full input are still one input. It uses the product of the declared cardinalities and counts distinct observed tuples without enumerating the entire table. For an incomplete design, `firstMissingIndices` gives one missing tuple as zero-based positions within the axis values. The axes follow `Object.keys(domains)` order, with the last axis changing fastest. Keep named axes in a consistent order when comparing files.

Use this mode only if every combination is meaningful. For dependent axes use separately justified strata or explicitly review the allowed tuples. Absence of a source is not evidence of a negative fact. Don't fabricate a chosen output for a missing record to fill a gap, because fabricated data hides real coverage holes.

Read the diagnostics independently. The group status summarizes one issue. Zero-based indices in `violations` identify choices outside their own known allowed sets. `missing` identifies absent labels, `unchecked` identifies unmeasured choices and `empty` lists known empty domains. A disagreement about the group need not imply an error on every row. The CLI returns status 1 for incomplete declared coverage even when all observed groups agree.

A complete matrix verifies only the supplied input and output relation. It does not prove that a version, world, identity, approval or future effect was included in the design. In particular, when both sides make different correct choices the reduced key may still be insufficient.

## Reader independence

An encoder and decoder that share an incorrect assumption can agree with each other. Where possible compare the proposed values with the consuming implementation's bound arguments after decoding the actual artifact. Test an intact artifact before mutating it. If a derived argument is missing at review time, derive it from the locked inputs instead of the file being judged, so a corrupted file cannot validate itself. Keep failure state outside the domain of legal data. Check whether an unrelated operation still runs after a dependent value fails.
