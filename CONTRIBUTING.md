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

The `Check` workflow runs the same on Ubuntu, and also runs the two Hub probes of [practice/limits.md](practice/limits.md) against the public circle-hub at the revisions that page pins (`node .github/checks/hub-snapshot.mjs <circle-hub checkout>`, Python 3.9 or newer for `cell_probe.py`). The reader comparison, `practice/compare_readers.py`, needs a reader this repository does not distribute, so no workflow runs it. Every Monday the workflow also runs the probes against circle-hub's `main` and writes in the job summary whether the documented failures are still there.

## Make a change

- Data is synthetic or deidentified. Addresses use 192.0.2.0/24 (the docs checks refuse other IPv4 addresses and local paths). No session, workbook, business original, private link or credential enters the history.
- A changed count changes the text, the JSON it comes from and the script that recomputes it in the same pull request.
- Keep facts, model interpretations and engineering proposals apart, and report what did not run as not run.
- Documentation is written in natural Chinese. The skill's instructions to models, identifiers and code comments are in clear English; member-facing examples in the skill stay Chinese.
- The paper, the two `practice/` pages and the skill's Markdown have a parallel Chinese–English edition in [bilingual/](bilingual/README.md). Its pages are generated: a change to one of those sources changes the same block of the translation next to the page and reruns `node bilingual/build.mjs`. `npm test` refuses a stale page and a pair whose two sides differ in their blocks, numbers or links.
- `skills/parameter-binding` must work once copied on its own: link only to files inside it (`tests/skill-install.test.mjs` and the docs checks enforce it).

## Commit messages

One capitalized imperative English sentence without a prefix or final full stop, such as `Check the README exit statuses in CI`. Stage explicit paths; never use `git add -A`, `git add .` or `git commit -a`.

## Pull requests

- Sign off every commit (`git commit -s`); see [Contributor terms](#contributor-terms).
- Fill in the checklist in the template.

## Contributor terms

circle-doc is open source today, and the people behind it may later offer it under commercial terms as well, next to the open-source version. So that this stays possible without asking every contributor again, every contribution (code, tests, documentation, design, translations, synthetic samples) is accepted on the terms below. There is no separate form to sign: submitting a contribution means you accept them.

### Sign off your commits

Every commit in a pull request carries a `Signed-off-by` line with your real name and an email address you control. `git commit -s` adds it. The line is your certification of the [Developer Certificate of Origin 1.1](https://developercertificate.org/):

- the contribution was created in whole or in part by you, and you have the right to submit it under the licenses of this repository; or
- it is based on previous work that, to the best of your knowledge, is under a compatible open-source license, and you have the right to submit that work, with or without your changes, under the same licenses; or
- it was given to you by someone who certified one of the above, and you have not changed it;
- and you understand that the contribution, with your sign-off, is public and is kept with the project.

A pull request whose commits are not signed off is not merged.

### License to the project

You keep the copyright in your contribution. By submitting it you grant qingshanfeihu, the Circle project and any person or organization that later takes over the maintenance of circle-doc (together, the project owner) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable copyright license, with the right to sublicense through several tiers, to reproduce, prepare derivative works of, publicly display, publicly perform, distribute and otherwise use your contribution and derivative works of it, under the Apache License 2.0, under CC BY 4.0, or under any other terms the project owner chooses, including commercial, proprietary and dual-license terms.

You also grant the project owner and every recipient of circle-doc a patent license on the terms of section 3 of the Apache License 2.0 for the patent claims you can license that your contribution infringes by itself or combined with circle-doc.

You confirm that you may grant these rights: if your employer or anyone else holds rights in your work, you have their permission or they have waived those rights. If the contribution includes work by others, say so in the pull request and name the license it comes under. These terms do not transfer your copyright, and they do not oblige the project owner to use your contribution.

If you cannot agree to these terms, do not submit the contribution.

## License

circle-doc's code, the skill and the engineering guide are released under the [Apache License 2.0](LICENSE). The study text in `paper/` and `practice/` is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The parallel pages in `bilingual/` and their translations keep the license of the text they render. The [NOTICE](NOTICE) file names the copyright holder and reserves the Circle and Circle Hub names, logos and icons, which no license here covers. A contribution is released under the license of the part it changes, in addition to the terms above.

**中文** · 先开 issue 说明错误或提议，以及什么观察能推翻它。只用 Node.js 24，运行 `npm test`。数据只用合成或脱敏样本，地址用 192.0.2.0/24，不提交会话、工作簿、业务原件、私有链接、口令或本机路径。改动计数时，正文、JSON 和复算脚本在同一个 PR 里一起改。文档用自然的中文，技能里给模型的说明、标识符和代码注释用英文。论文、两页实验和技能正文在 `bilingual/` 里有中英对照版，改这些原文时同步改对应的译文，并运行 `node bilingual/build.mjs` 重新生成。提交信息是一句首字母大写的英文祈使句，无前缀无句号，每个提交都要 `git commit -s` 签署。代码、技能和工程规范使用 Apache-2.0，`paper/` 与 `practice/` 的研究正文使用 CC BY 4.0。
