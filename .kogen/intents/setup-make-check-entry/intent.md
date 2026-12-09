# Add a make check entry point

Slug: setup-make-check-entry
Model: not applicable — a static Makefile and README sentence with no state
Acceptance:
- .kogen/intents/setup-make-check-entry/acceptance.feature
- features/steps/setup-make-check-entry__make-check.js

This repository has no single command that runs its checks; `.kogen/project.yaml` lists them separately. Add a `Makefile` at the repository root with a `check` target that runs exactly these commands, in this order, and stops at the first failure with that command's exit code:

1. `test -z "$(gofmt -l .)"`
2. `go build ./...`
3. `go vet ./...`
4. `GOFLAGS=-trimpath go test ./...`

In the Makefile the first command is written `test -z "$$(gofmt -l .)"` so that make hands `$(gofmt -l .)` to the shell. README.md gets a sentence, in its Testing section, telling the reader to run `make check` before a change is finished. `.kogen/project.yaml` stays as it is; no checks are added, no commands changed, no tests touched. Nothing is replaced or removed.

## Decisions
- Add a repository-root Makefile with a .PHONY check target whose recipe is exactly the four commands in the requested order, the first written as test -z "$$(gofmt -l .)" so make passes the literal $(gofmt -l .) to the shell; no other target or variable. (constraint: recipe lines carry no leading - and are not joined with ;, and none rewrites the failing command's exit code) (evidence: .kogen/project.yaml; generate/templates/phoenix/Makefile) (source: request)
- make check stops at the first failure with that command's exit code: no later command runs, and the failing command's own exit code is the one make reports (Error <code>) with make exiting non-zero. (evidence: .kogen/project.yaml) (assumption: open limit beside the guarantee: GNU make's own process exit status for a failed recipe line is 2 and a Makefile cannot make make exit with another status, so the failing command's code is observable in make's Error <code> report, not as the process status) (source: request)
- README.md gets one sentence in the Testing section telling the reader to run make check before a change is finished; no other README text changes. (decision: D3, round 1) (evidence: README.md) (source: request)
- Leave .kogen/project.yaml, tests and every other file unchanged; acceptance pins project.yaml by the sha256 of the base commit. (evidence: .kogen/project.yaml) (source: request)
- Add a repository-root Makefile with a .PHONY check target whose recipe is exactly the four commands in the requested order, with the first written as test -z "$$(gofmt -l .)" so make passes the literal $(gofmt -l .) to the shell; no other target or variable. (decision: D1, round 1) (constraint: recipe lines are plain, with no leading - and not joined with ; or &&-less chains, so a failing line stops make) (evidence: .kogen/project.yaml; generate/templates/phoenix/Makefile) (source: request)
- Stopping at the first failure is make's default recipe behavior; acceptance checks that make check exits non-zero and that none of the later commands run. (decision: D2, round 1) (evidence: .kogen/project.yaml) (assumption: The request says the failing command's exit code; GNU make reports a failed recipe line as its own exit status 2, so acceptance asserts non-zero only. This is a limit of make, stated beside the stop guarantee.) (source: request)
- Leave .kogen/project.yaml, tests and all other files unchanged; acceptance pins project.yaml by sha256 of the base commit. (decision: D4, round 1) (evidence: .kogen/project.yaml) (source: request)
- Add a repository-root Makefile with a .PHONY check target whose recipe is exactly the four commands in the requested order, the first written as test -z "$$(gofmt -l .)" so make passes the literal $(gofmt -l .) to the shell; no other target or variable. (decision: D5, round 1) (constraint: recipe lines carry no leading - and are not joined with ;, and none rewrites the failing command's exit code) (evidence: .kogen/project.yaml; generate/templates/phoenix/Makefile) (source: request)
- make check stops at the first failure with that command's exit code: no later command runs, and the failing command's own exit code is the one make reports (Error <code>) with make exiting non-zero. (decision: D6, round 1) (evidence: .kogen/project.yaml) (assumption: Open limit beside the guarantee: GNU make's own process exit status for a failed recipe line is 2, and a Makefile cannot make make exit with another status; the failing command's code is observable in make's Error <code> report, not as the process status.) (source: request)
- Leave .kogen/project.yaml, tests and every other file unchanged; acceptance pins project.yaml by the sha256 of the base commit. (decision: D7, round 1) (evidence: .kogen/project.yaml) (source: request)

## Source comparison
- Addressed: acceptance 1, the four commands in order, by the Makefile check target and the scenario "`make check` runs the listed checks in order" using make -n check.
- Addressed: acceptance 2, stops at the first failure with that command's exit code, by the scenario "It stops at the first failure" run in a scratch directory with stub gofmt and go programs that log each invocation and fail with a known exit code; make must report that exit code (Error <code>), exit non-zero and run no later command. Open limit: make's own process status is 2.
- Addressed: acceptance 3, README names make check, by the scenario "The README names it".
- Addressed: acceptance 4, nothing else changes, by the scenario "Nothing else changes" (project.yaml sha256 and no other tracked file differing).

## Tests
- make -n check prints the four commands in order: scenario "`make check` runs the listed checks in order" (scenario)
- make check stops at the first failure with that command's exit code and runs no later command: scenario "It stops at the first failure" (scenario)
- README tells the reader to run make check before finishing a change: scenario "The README names it" (scenario)
- .kogen/project.yaml and tests are untouched: scenario "Nothing else changes" (scenario)

## Feasibility
- none
