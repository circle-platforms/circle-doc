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

For change, the two permitted sets must be disjoint. For preserve, they must describe the same set. Use a different comparison when the expected sets overlap only partly. The checker requires both projections to belong to their respective sets and to satisfy the relation.

Record a missing observation as {"state":"unobserved"}, a pending choice as {"state":"unresolved"}, and a confirmed refusal as {"state":"rejected"}. These count separately from a wrong value. A positive pair requires two observed values. To test a required refusal, project the observed decision as an ordinary value and give the required decision as the expected value. Never use a missing receipt as a refusal.

Both command-line tools require valid UTF-8 and unique JSON object keys. Numeric literals are restricted to decimal safe integers with no exponent, fractional part, or negative zero. Preserve exact values as strings. Use the command-line tools on the original file: already parsed values cannot recover lost digits or overwritten properties.

The checker uses structural equality of JSON values. Normalize only what the contract permits, such as an unordered set. Keep ordered arrays in order. The output lists counts and positions, never the projected payloads. Exit status 0 means every given pair matched, 1 means at least one did not match, and 2 means input or usage error. The checker does not establish where the supplied observations or allowed values came from.

## Before removing a field

Use `check-reduction.mjs` when several histories could become indistinguishable after a proposed change. Identify exactly which earlier facts the new decision will see. Never include an answer or a future observation in that key.

```json
[
  {"key":["reader","text"],"allowed":[["A"],["B"]],"chosen":["B"]},
  {"key":["reader","text"],"allowed":[["B"],["C"]],"chosen":["B"]}
]
```

Each row gives the retained `key`, the complete jointly allowed outputs under the original requirement, and the candidate's `chosen` output when measured. Use null for unknown permissions and an empty array for a confirmed empty domain. If a decision to abstain is itself legitimate, encode that decision as an explicit allowed output. Use unique JSON object fields. Keep identifiers, decimal values, signed zero, and values requiring precision as strings.

The checker intersects all known output sets in each group. An empty intersection refutes a fixed decision for that group, even if all pairs overlap. A known empty domain is reported separately. A missing source, single observation, or unmeasured choice cannot establish compatibility. Repetition may be correlated. A passing result only means the observed choices are constant in the group and satisfy the supplied sets. A task that permits random selection needs a different specification.

Exit 0 means all groups were compatible on this sample, 1 identifies a conflict or insufficient evidence, and 2 signals bad input. Only indices, counts and classifications are printed. No credential or raw data is needed.

## Reader independence

An encoder and decoder that share an incorrect assumption can agree with each other. Where possible compare the proposed values with the consuming implementation's bound arguments after decoding the actual artifact. Test an intact artifact before mutating it. If a derived argument is missing at review time, derive it from the locked inputs, never from the file being judged. Keep failure state outside the domain of legal data. Check whether an unrelated operation still runs after a dependent value fails.
