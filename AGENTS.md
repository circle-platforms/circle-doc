# Instructions for agents

## Scope

circle-doc is public. It holds a deidentified study (`paper/`, `practice/`), the engineering guide that follows from it (`engineering/`), the practice for case compilation with its proofs, counts and pre-registered model study (`compile/`), synthetic examples (`examples/`), the `parameter-binding` skill (`skills/parameter-binding/`), a generated parallel Chinese–English edition of the skill (`bilingual/`) and the scripts that recompute every published number. It holds no session, workbook, business original, private link, credential or local path, and nothing you add may bring one in. The rules shared across circle-platforms are in [the organization's CONTRIBUTING](https://github.com/circle-platforms/.github/blob/main/CONTRIBUTING.md); this repository's are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Commands

Node.js 24, standard library only, no install step.

```sh
npm test                                              # tests/*.test.mjs and .github/checks/*.test.mjs
node --test tests/reduction.test.mjs                  # one test file
node paper/reproduce.mjs                              # paper tables and finite enumerations
node practice/reproduce.mjs                           # compiler study counts
node compile/laws.mjs [<circle-hub>]                  # finite laws and, with a trusted current checkout, the Hub's own lowering (needs npm ci there)
node bilingual/build.mjs                              # regenerate the parallel pages (--check only compares)
node .github/checks/hub-snapshot.mjs <circle-hub>     # Current Hub workbook observations and the reviewed historical cell control (needs npm ci there)
```

`.github/checks/readme.test.mjs` runs every command in the README's `sh` blocks and holds it to the exit status listed there. A README edit that adds, removes or changes a command updates that list in the same change.

## Rules

- Every number in prose comes from a JSON file in the repository and is recomputed by a script; change all three together and rerun the script. Never edit a count by hand.
- The tests read a figure of a `compile/` page (and of `paper/next-study.md`) where the page marks it with a comment that a renderer does not show: `<!--n:topic.name-->` before the figure, `<!--table:topic.name-->` on the line before a table of figures, and `block`, `list` and `item` markers for the rest ([tests/figures.mjs](tests/figures.mjs)). A test names every marker of its topic on both language pages and the value each must read, and never matches a sentence, so the words around a figure are free. A figure added to such a page is marked in both languages and named in the test of its topic; a page gets no marker inside a heading or a code span.
- Keep observed results, synthetic replays, model interpretations and engineering proposals apart. Report a skipped or unrun check as such.
- Addresses use 192.0.2.0/24. `compile/` also writes an author's environment in 198.51.100.0/24 and addresses outside the test environment in 203.0.113.0/24. The docs checks refuse other IPv4 addresses and absolute home paths.
- `compile/prereg.md` lists the files the confirmatory seed is taken from. They are frozen once `compile/confirmatory.json` carries a seed: a later change to any of them replaces the seed and voids the answers collected under it, so do not edit them for style.
- Documentation defaults to English at the usual paths. Chinese siblings use the same basename with a `.zh.md` suffix and are updated in the same change when prose changes. `tests/bilingual.test.mjs` refuses a Chinese sibling whose blocks, numbers or links differ from its English page.
- All model-facing text in the skill (`SKILL.md`, `references/*.md`, and CLI diagnostics in `skills/parameter-binding/scripts/*.mjs`), identifiers, and code comments stay in precise Structured English; skill frontmatter `description` fields pair English purpose and trigger conditions with explicit Chinese trigger phrases (`Triggers on Chinese phrases like “...”`). Verbatim source quotes and protocol tokens stay untouched.
- Chinese prose and user-facing examples follow the priority hierarchy `Claude official Chinese docs (https://claude.com/docs) > product manual / OpenKM > registered contract vocabulary`, use curved double quotes `“”` (nested `‘’`, never corner brackets `「」`/`『』`), address the reader directly as `您` and third-person actors as `用户` (not `成员` or `使用者`), and use canonical terms (`测试环境`, `测试用例`, `测试执行`, `执行器`, `检查`/`验证`, `审核`/`复核`, `未决问题`, `公共空间` vs `团队`, `skill`).
- `bilingual/` is the Chinese reading edition of the skill, which cannot have siblings: it is installed on its own and its files stay English. Its pages are generated and never edited by hand. A change to the skill's Markdown changes the same block of its translation (`bilingual/*.zh-CN.md`) and reruns `node bilingual/build.mjs` in the same change. The source stays authoritative, and the build refuses a pair whose blocks, numbers or links differ.
- `skills/parameter-binding` is installed on its own: its files link only inside that directory, and its scripts must run from a copy of it.
- Current Hub research and CI use the public circle-hub main resolved at the start of the work. Record the actual commit, source digests and observations. Keep the revision and results of each earlier experiment with its own evidence. Refresh `practice/hub-observation.json` with `node .github/checks/hub-snapshot.mjs <circle-hub> --write` and update the paired practice pages when reporting a new observation. The historical cell control still verifies and executes only the reviewed Git blobs at the source revision it names. A current Python reader needs independently reviewed source and its own evidence.
- Commit messages are one capitalized imperative English sentence without a prefix or final full stop. Stage explicit paths.
- Push to GitHub only when the user asked you to, and change `main` only through a pull request. Pushing your own task branch to the owner's private `nas` remote is already allowed.
- Everything pushed to GitHub is public, and a merged branch keeps its earlier commits. Replace the names of companies and customers before that, in files, commit messages, pull requests and issues. If earlier commits contain such a name, squash the work onto a new branch from `origin/main`. Such names may stay in a branch that goes only to `nas`.
