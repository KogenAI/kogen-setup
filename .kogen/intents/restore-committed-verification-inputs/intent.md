# Restore export-ignored inputs

Slug: restore-committed-verification-inputs
Model: not applicable — the change swaps how committed files are written into a copy; it adds no state or interacting rules
Acceptance:
- .kogen/intents/restore-committed-verification-inputs/acceptance.feature
- features/steps/restore-committed-verification-inputs__init.js
- features/steps/restore-committed-verification-inputs__driver/export_test.go

`initCommittedCopy` in setup/init.go prepares the copy of the committed tree on which init verifies the project's commands. It removes each changed path from the copy and restores the tracked ones by piping `git archive --format=tar HEAD -- <paths>` into `tar`. `git archive` honors `export-ignore` attributes, so a tracked file marked `export-ignore` in a gitattributes file that has uncommitted edits is removed from the copy and never restored.

The change: the tracked changed paths are restored from the committed tree by a method that does not apply export attributes, so the copy holds the committed bytes of such a file when the checks start. The `git archive` and `tar` restoration is replaced, not kept as a fallback. The existing git command-line size limit (32768 bytes of argv, counted with each argument's NUL terminator) still bounds every git command that lists paths, so a long list of changed paths is restored in several batches. The request changes only how tracked paths are restored in the verification copy.

## Decisions
- The tracked changed paths are restored with `git checkout-index --prefix=<clone>/ -- <paths>` run in the repository root, reading from a scratch index (`GIT_INDEX_FILE` at a temporary path outside the copy and the repository, filled by `git read-tree HEAD` once and removed afterwards) so the repository's own index is not touched. `checkout-index` applies no export attributes. `git restore` and `git checkout` are not used, because they would write the repository's own work tree or index. (decision: D1, round 1) (evidence: setup/init.go; setup/init_test.go) (assumption: a scratch probe in a copy of the repository showed `git archive` and `git --attr-source=<empty tree> archive` both skipping an export-ignored path and the scratch-index `checkout-index` writing its committed bytes with git 2.53.0; checkout-index applies the same smudge conversions as a checkout, which equals committed bytes for files without such filters) (source: request)
- The restoration keeps batching the paths under the existing 32768-byte argv limit; the fixed overhead is now `git`, `checkout-index`, the `--prefix=` argument and `--`, each with its NUL terminator, and a single path that cannot fit still fails with "path exceeds Git argv limit". The limit stays a constant; no setting is added. (decision: D2, round 1) (constraint: every batch stays within 32768 argv bytes) (evidence: setup/init.go) (source: request)
- The copy is still made by copying the working tree, removing every changed path, then restoring the tracked ones; untracked and ignored changed paths stay removed. When no tracked path needs restoring, no scratch index is created. (decision: D3, round 1) (evidence: setup/init.go) (source: request)
- Acceptance runs the real `Init` through the package's own test fixture: a driver test is copied into a scratch copy of the checkout, compiled with a build tag and run, as the route acceptance of this repository already does. The fixture marks `ignored-input.txt` and 800 files under `bulk/` `export-ignored`, commits them, rewrites each with uncommitted edits and proposes one check that passes only when every one of them holds the committed bytes. 800 paths exceed one argv batch, so the limit is exercised. (decision: D4, round 1) (evidence: setup/init_test.go; features/steps/setup-init-route-from-environment__route.js; features/steps/setup-init-route-from-environment__driver/route_test.go) (source: request)
- The "Existing checks" scenario runs the checks of `.kogen/project.yaml` that fit the per-step time limit as separate steps (gofmt listing, `go build ./...`, `go vet ./...`) and narrows `go test` to existing tests of the committed copy; the full `go-test` check is run by Kogen's configured checks. (decision: D5, round 1) (evidence: .kogen/project.yaml; setup/init_test.go; setup/init_git_copy_test.go) (source: request)

## Source comparison
- Acceptance 1 (export-ignored input, committed bytes in the copy where the file is missing today): addressed by scenario "Export-ignored input" and the added regression test.
- Build 1 (restore from the committed tree without export attributes, within the git command-line limit): addressed by D1 and D2; the 800-file fixture spans several batches.
- Acceptance 2 (checks in .kogen/project.yaml pass): addressed by scenario "Existing checks" and the configured checks.

## Tests
- A tracked file marked export-ignore with uncommitted edits holds its committed bytes in the verification copy, also across several argv batches: add a regression test beside the init copy tests in setup/init_git_copy_test.go through `Init`, and the scenario "Export-ignored input" (regression)
- The configured checks still pass and the existing copy tests TestInitRunsEveryProjectCommandOnACopyOfTheCommittedTree, TestInitCheckCleanupRestoresTheCopy and TestInitGitCopyHeadMatchesCommittedTree still pass: scenario "Existing checks" (existing)

## Feasibility
- none
