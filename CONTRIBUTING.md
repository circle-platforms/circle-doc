# Contributing to circle-doc

circle-doc publishes a deidentified study of parameter binding, the engineering guide that follows from it and the `parameter-binding` skill. Every number in it is recomputed by a script in the repository, and every claim keeps its limits. A contribution keeps both properties.

## Before you start

- **Errors.** Open an issue with the error report form. Say the file and section, the command you ran and what you saw.
- **Proposals.** Open an issue first for a new experiment, a new rule in the guide or a change to the skill. Say which observation would show the proposal is wrong.
- **Sensitive material.** Anything that may expose a session, a workbook, an address or a credential follows [SECURITY.md](https://github.com/circle-platforms/.github/blob/main/SECURITY.md), not a public issue.

## Set up and test

circle-doc needs Node.js 24 or newer and nothing else: the scripts use only the standard library, so there is no `npm ci`.

```sh
npm test    # tests/*.test.mjs and .github/checks/*.test.mjs, which run every README command
```

The `Check` workflow runs the same on Ubuntu. At the start of each workflow it resolves public circle-hub's `main` once, and both the [practice probes](practice/limits.md) and the [compile laws](compile/README.md) use that revision. The workbook probe reports its current observations, including any changes since the last recorded result. The compile laws check the recorded laws and prompt material against the actual source. Refresh the research record when observations change. `node .github/checks/hub-snapshot.mjs <circle-hub checkout> --write` saves the new workbook observation with its actual revision. The separate historical cell experiment uses Python 3.9 or newer and the reviewed source blobs checked by digest in `cell_probe.py`. Keep earlier results and source references intact. The reader comparison, `practice/compare_readers.py`, needs a reader this repository does not distribute, so no workflow runs it. The current Hub checks also run every Monday and on demand.

## Make a change

- Data is synthetic or deidentified. Addresses use 192.0.2.0/24; `compile/` also writes an author's environment in 198.51.100.0/24 and addresses outside the test environment in 203.0.113.0/24 (the docs checks refuse other IPv4 addresses and local paths). No session, workbook, business original, private link or credential enters the history.
- A changed count changes the text, the JSON it comes from and the script that recomputes it in the same pull request. On a `compile/` page the tests read a figure where the page marks it (`<!--n:topic.name-->` before the figure, `<!--table:topic.name-->` before a table; see [tests/figures.mjs](tests/figures.mjs)), so a new figure is marked in both languages and named in the test of its topic; no test matches a sentence.
- [compile/prereg.md](compile/prereg.md) lists the files that decide the confirmatory tasks and their scores. They are frozen once the seed is set: a later change to any of them replaces the seed and voids the answers collected under it. Open an issue before touching one.
- Keep facts, model interpretations and engineering proposals apart, and report what did not run as not run.
- Documentation defaults to English at the usual paths. When prose changes, update the matching Chinese sibling (`*.zh.md`) in the same pull request. All model-facing text in the skill (`SKILL.md`, `references/*.md`, and CLI diagnostics in `skills/parameter-binding/scripts/*.mjs`), identifiers, and code comments stay in clear Structured English, with bilingual Chinese trigger phrases in the skill frontmatter `description`. Chinese prose and user-facing examples follow `Claude official Chinese docs (https://claude.com/docs) > product manual / OpenKM > registered contract vocabulary`, use curved quotes `“”` (nested `‘’`, never `「」`/`『』`), address readers as `您` and third-person actors as `用户`, and use canonical terms (`测试环境`, `测试用例`, `测试执行`, `执行器`, `检查`/`验证`, `审核`/`复核`, `未决问题`, `公共空间` vs `团队`, `skill`).
- The skill's Markdown has a parallel Chinese–English edition in [bilingual/](bilingual/README.md). Its pages are generated: a change to the skill's Markdown changes the same block of the translation next to the page and reruns `node bilingual/build.mjs`. `npm test` refuses a stale page, a pair whose two sides differ in their blocks, numbers or links, and a Chinese sibling (`*.zh.md`) that differs from its English page in the same way.
- `skills/parameter-binding` must work once copied on its own: link only to files inside it (`tests/skill-install.test.mjs` and the docs checks enforce it).

## Commit messages

One capitalized imperative English sentence without a prefix or final full stop, such as `Check the README exit statuses in CI`. Stage explicit paths; never use `git add -A`, `git add .` or `git commit -a`.

## Pull requests

- Submitting a pull request accepts the [Contributor terms](#contributor-terms).
- Fill in the checklist in the template.

## Contributor terms

circle-doc is open source today, and the people behind it may later offer it under commercial terms as well, next to the open-source version. So that this stays possible without asking every contributor again, every contribution (code, tests, documentation, design, translations, synthetic samples) is accepted on the terms below. There is no separate form to sign: submitting a contribution means you accept them.

### License to the project

You keep the copyright in your contribution. By submitting it you grant qingshanfeihu, the Circle project and any person or organization that later takes over the maintenance of circle-doc (together, the project owner) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable copyright license, with the right to sublicense through several tiers, to reproduce, prepare derivative works of, publicly display, publicly perform, distribute and otherwise use your contribution and derivative works of it, under the Apache License 2.0, under CC BY 4.0, or under any other terms the project owner chooses, including commercial, proprietary and dual-license terms.

You also grant the project owner and every recipient of circle-doc a patent license on the terms of section 3 of the Apache License 2.0 for the patent claims you can license that your contribution infringes by itself or combined with circle-doc.

You confirm that you may grant these rights: if your employer or anyone else holds rights in your work, you have their permission or they have waived those rights. If the contribution includes work by others, say so in the pull request and name the license it comes under. These terms do not transfer your copyright, and they do not oblige the project owner to use your contribution.

If you cannot agree to these terms, do not submit the contribution.

## License

circle-doc's code, the skill and the engineering guide are released under the [Apache License 2.0](LICENSE). The study text in `paper/` and `practice/` is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The parallel pages in `bilingual/` and their translations keep the license of the text they render. The [NOTICE](NOTICE) file names the copyright holder and reserves the Circle and Circle Hub names, logos and icons, which no license here covers. A contribution is released under the license of the part it changes, in addition to the terms above.

**中文** · 先开 issue 说明错误或提议，以及什么观察能推翻它。只用 Node.js 24，运行 `npm test`。当前 Hub 研究与持续检查每轮解析公开主线的实际修订，并记录观察结果。历史取格对照只复现已审核摘要的源码，之前的试验结果仍保留各自出处。数据只用合成或脱敏样本，地址用 192.0.2.0/24（`compile/` 另用 198.51.100.0/24 和 203.0.113.0/24），不提交会话、工作簿、业务原件、私有链接、口令或本机路径。改动计数时，正文、JSON 和复算脚本在同一个 PR 里一起改。`compile/` 页面上的数字由测试按页面里的标记读取（数字前写 `<!--n:topic.name-->`，表格前写 `<!--table:topic.name-->`，见 [tests/figures.mjs](tests/figures.mjs)），新增数字要在两种语言页里标出并写进所属主题的测试；测试不匹配任何句子。`compile/prereg.md` 列出的文件在种子确定后冻结，改动前先开 issue。文档默认用英文，中文旁挂为同名的 `*.zh.md`，改正文时同 PR 更新。skill 的 Markdown 在 `bilingual/` 里有中英对照版，改原文时同步改对应的译文并运行 `node bilingual/build.mjs`；`npm test` 还会检查每个 `*.zh.md` 与英文页的块、数字和链接是否一致。skill 里给模型读的说明、参考文档、脚本报错、标识符和代码注释统一用结构化英文，frontmatter 的 `description` 保留英文用途并附中文触发语。中文正文与面向用户的示例按“Claude 官方中文文档 > 产品手册/OpenKM > 现有契约词表”优先级选词，引号用弯引号 `“”`（嵌套 `‘’`，不用 `「」`/`『』`），直称用“您”、第三人称用“用户”，统一使用“测试环境”“测试用例”“测试执行”“执行器”“检查/验证”“审核/复核”“未决问题”“公共空间/团队”和“skill”。提交信息是一句首字母大写的英文祈使句，无前缀无句号。代码、skill 和工程规范使用 Apache-2.0，`paper/` 与 `practice/` 的研究正文使用 CC BY 4.0。
