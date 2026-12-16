## What and why

<!-- One paragraph. The problem, then what this changes. Link the issue if there is one. Say whether it changes a published number, a claim of the paper, the engineering guide or the skill. -->

## How it was checked

- [ ] `npm test` passes on Node.js 24 (the tests, the docs checks and every README command with the exit status the README states)
- [ ] A change to a published count or table reruns `node paper/reproduce.mjs` or `node practice/reproduce.mjs`, and the text, the JSON and the script change in the same pull request
- [ ] A change to `practice/limits.md` or the Hub probes passes `node .github/checks/hub-snapshot.mjs <circle-hub checkout>` at the pinned revisions
- [ ] A change to the skill keeps `skills/parameter-binding` usable on its own (`tests/skill-install.test.mjs`)
- [ ] Only synthetic data and documentation addresses (192.0.2.0/24): no session, workbook, business original, credential or local path
- [ ] Every commit is signed off (`git commit -s`), as the contributor terms in CONTRIBUTING.md require

<!-- Keep facts, model interpretations and engineering proposals apart. A result that did not run is reported as not run. -->
