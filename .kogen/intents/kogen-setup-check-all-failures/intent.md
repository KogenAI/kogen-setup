# Report every failing check in one make check run

Slug: kogen-setup-check-all-failures
Model: not applicable — a static Makefile and a stateless shell runner with no meaningful state
Acceptance:
- .kogen/intents/kogen-setup-check-all-failures/acceptance.feature
- features/steps/kogen-setup-check-all-failures__runner.js

`make check` runs its commands in one recipe, so it stops at the first failing command and hides later failures. Add a runner script under `scripts/` and call it from the Makefile `check` target so that every command runs, in the same order as today, and one run shows every failure. The four commands stay: `test -z "$(gofmt -l .)"` (written `test -z "$$(gofmt -l .)"` in the Makefile), `go build ./...`, `go vet ./...`, `GOFLAGS=-trimpath go test ./...`. The runner replaces the plain multi-line recipe; no other file changes.

## Decisions
- The failed command's full output (stdout and stderr together) is printed on stdout under a line `== FAIL <command>`, above the summary; the summary is the last output of the runner: a line `check summary:` then one line `PASS <command>` or `FAIL <command>` per command, in command order. Output of passing commands is not printed. (constraint: Summary block lists every command exactly once, in command order) (evidence: Makefile) (assumption: Whether passing commands' output should be shown is not stated by the request; acceptance does not assert it.) (source: request)
- The runner and `make check` exit non-zero when any command failed and zero when all passed. (decision: D3, round 1) (constraint: Open limit beside the guarantee: GNU make reports a failed recipe as its own status 2; only non-zero is asserted) (evidence: Makefile) (source: request)
- Nothing else changes: .kogen/project.yaml, README.md, the generate package's Phoenix template Makefile and all tests stay as they are. (decision: D5, round 1) (evidence: README.md; .kogen/project.yaml) (source: request)
- Add a POSIX sh runner script under scripts/ that is called from the Makefile `check` recipe with the same four commands in the same order as today (the first written `test -z "$$(gofmt -l .)"` in the Makefile), runs every one of them and keeps going after a command fails. (decision: D6, round 1) (constraint: No new dependency) (constraint: Commands and their order unchanged: format test, go build, go vet, go test with GOFLAGS=-trimpath) (evidence: Makefile; .kogen/project.yaml) (revises: D1 because acceptance observes the runner only through make check, so how the script receives its commands is the builder's choice) (source: request)
- Acceptance runs `make check` in a scratch directory containing a copy of the repository Makefile and its scripts folder, with stub gofmt and go programs on PATH; two scenarios make some stub commands fail (two failing go subcommands, or a failing format check). It never runs the repository's real checks. (decision: D7, round 1) (evidence: .kogen/project.yaml; Makefile) (revises: D4 because replacing commands with failing stubs shows the behaviour through the real entry point without inventing the runner's argument interface) (source: request)
- Add scripts/check.sh, a POSIX sh runner that takes one shell command per argument, runs each in order with `sh -c` in the current directory even after one fails, and is called from the Makefile `check` recipe with the same four commands in the same order as today (the first written `test -z "$$(gofmt -l .)"` in the Makefile). (decision: D1, round 1) (constraint: No new dependency) (constraint: Recipe commands and their order unchanged: format test, go build, go vet, go test with GOFLAGS=-trimpath) (evidence: Makefile; .kogen/project.yaml) (source: request)
- The failed command's full output (stdout and stderr together) is printed on stdout under a line `== FAIL <command>`, above the summary; the summary is the last output of the runner: a line `check summary:` then one line `PASS <command>` or `FAIL <command>` per command in order. Output of passing commands is not printed. (decision: D2, round 1) (constraint: Summary block lists every command exactly once, in command order) (evidence: Makefile) (assumption: Whether passing commands' output should be shown is not stated by the request; acceptance does not assert it.) (source: request)
- Acceptance exercises make check in a scratch directory with stub gofmt and go programs on PATH, and the runner script directly on its own command list in a temporary directory; it never runs the repository's real checks. (decision: D4, round 1) (evidence: .kogen/project.yaml) (source: request)

## Source comparison
- Addressed: Build 1 (every command, same order, keeps going) by the Makefile recipe and the scenarios "All pass" and "Later commands still run", which check the stub programs run in order.
- Addressed: Build 2 (summary block and `== FAIL <command>` output above it) by the scenario "Two failures shown together", where two stub commands fail with output.
- Addressed: Build 3 (exit status) by "All pass" (zero) and the two failing scenarios (non-zero). Open limit: make's own status for a failed recipe is 2.
- Addressed: Build 4 (script under scripts/, no dependency) by the runner script; the scenarios copy the whole scripts folder.
- Addressed: Acceptance 1-3 by the three scenarios with the exact names. For acceptance 2 the failing commands are stubs in a temporary copy, observed through make check.
- Omitted: output of passing commands is unspecified by the request and is not asserted.

## Tests
- All commands pass: summary lists every command as PASS in order, stub programs ran in order, exit zero: scenario "All pass" (scenario)
- Two failures shown together with their output above the summary and a non-zero exit: scenario "Two failures shown together" (scenario)
- First command fails and every later command still runs and is listed: scenario "Later commands still run" (scenario)
- Existing configured checks pass unchanged: `.kogen/project.yaml` checks (existing)

## Feasibility
- none
