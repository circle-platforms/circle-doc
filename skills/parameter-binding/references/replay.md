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

The checker uses structural equality of JSON values. Normalize only what the contract permits, such as an unordered set. Keep ordered arrays in order. The output lists counts and positions, never the projected payloads. Exit status 0 means every given pair matched, 1 means at least one did not match, and 2 means input or usage error. The checker does not establish where the supplied observations or allowed values came from.
