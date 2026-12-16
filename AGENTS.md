# Instructions for agents

## Scope

circle-doc is public. It holds a deidentified study (`paper/`, `practice/`), the engineering guide that follows from it (`engineering/`), synthetic examples (`examples/`), the `parameter-binding` skill (`skills/parameter-binding/`), a generated parallel Chinese–English edition of the study pages and the skill (`bilingual/`) and the scripts that recompute every published number. It holds no session, workbook, business original, private link, credential or local path, and nothing you add may bring one in. The rules shared across circle-platforms are in [the organization's CONTRIBUTING](https://github.com/circle-platforms/.github/blob/main/CONTRIBUTING.md); this repository's are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Commands

Node.js 24, standard library only, no install step.

```sh
npm test                                              # tests/*.test.mjs and .github/checks/*.test.mjs
node --test tests/reduction.test.mjs                  # one test file
node paper/reproduce.mjs                              # paper tables and finite enumerations
node practice/reproduce.mjs                           # compiler study counts
node bilingual/build.mjs                              # regenerate the parallel pages (--check only compares)
node .github/checks/hub-snapshot.mjs <circle-hub>     # Hub probes at the pinned revisions (needs npm ci there)
```

`.github/checks/readme.test.mjs` runs every command in the README's `sh` blocks and holds it to the exit status listed there. A README edit that adds, removes or changes a command updates that list in the same change.

## Rules

- Every number in prose comes from a JSON file in the repository and is recomputed by a script; change all three together and rerun the script. Never edit a count by hand.
- Keep observed results, synthetic replays, model interpretations and engineering proposals apart. Report a skipped or unrun check as such.
- Addresses use 192.0.2.0/24. The docs checks refuse other IPv4 addresses and absolute home paths.
- Documentation is in natural Chinese. The skill's model-facing text, identifiers and code comments are in precise English. The translations in `bilingual/` are the only place where the study is in English and the skill in Chinese.
- The pages in `bilingual/` are generated and never edited by hand. A change to `paper/README.md`, `practice/README.md`, `practice/limits.md` or the skill's Markdown changes the same block of its translation (`bilingual/*.en.md`, `bilingual/*.zh-CN.md`) and reruns `node bilingual/build.mjs` in the same change. The source stays authoritative, and the build refuses a pair whose blocks, numbers or links differ.
- `skills/parameter-binding` is installed on its own: its files link only inside that directory, and its scripts must run from a copy of it.
- `practice/limits.md` pins circle-hub revisions `0dad682` and `0abe2ca`. When circle-hub fixes `RESTORE_FROM` or `ambiguous_mapping`, update the page, the pinned revision and `.github/checks/hub-snapshot.mjs` together.
- Commit messages are one capitalized imperative English sentence without a prefix or final full stop. Stage explicit paths. Sign off every commit.
