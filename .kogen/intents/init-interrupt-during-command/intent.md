# Test Init interrupt during a project command

Slug: init-interrupt-during-command
Model: not applicable — the change adds one regression test; the behavior it pins already exists and the Intent adds no state.
Acceptance:
- .kogen/intents/init-interrupt-during-command/acceptance.feature
- features/steps/init-interrupt-during-command__tests.js

This change adds a regression case to `TestInitInterruptsExitWithTheSignalsCode` in `contract/exit_test.go`. The case interrupts `setup.Init` after a verification command it runs has actually started, then checks the returned error, the exit code and the repository state. The four existing cases (SIGINT, SIGTERM and SIGHUP before execution, and an interrupt during the model request) stay as they are.

The case works like this:
- It adds a model-free verification command that signals when it starts and stays running until it is interrupted.
- The test waits for that start signal, and only then interrupts the session. If Init finishes without the command ever having started, the test fails with a message saying so.
- The case requires a `*sys.Interrupted` error whose exit code is 143, with the returned exit equal to 143.
- It records HEAD and the staged diff before running and requires both unchanged afterwards. It also requires that `.kogen` does not exist and that `git status --porcelain` is empty.

Out of scope: signal codes, timeout behavior and any production file. Only `contract/exit_test.go` changes.

## Decisions
- The new case is a subtest of the existing `TestInitInterruptsExitWithTheSignalsCode`, beside the existing "during the model request" case, and uses the fixture helpers `newInitFx`, `submit`, `runSession`, `wantInterrupted` and `equal`. (evidence: contract/exit_test.go; contract/helper_test.go) (source: request)
- The signal used is SIGTERM with exit code 143, as in the existing model-request case; signal codes are not changed. (decision: D2, round 1) (evidence: contract/exit_test.go) (source: request)
- The verification command may be a fake program written with `f.program` that writes to a named pipe (`syscall.Mkfifo`) and then runs `exec sleep 600`; the pipe makes the wait for the start synchronized, with no polling or sleeping in the test. This mechanism is a builder detail, not asserted by acceptance. (evidence: contract/helper_test.go; setup/init.go) (assumption: Linux and macOS, where the repository's session code already relies on process groups, are the only supported platforms for this contract test) (source: request)
- The interrupted run must leave HEAD and the staged diff as they were before the run, create no `.kogen` directory, and leave a clean `git status`. (evidence: contract/exit_test.go; setup/init.go) (source: request)
- The test must detect an interrupt that happens before the command starts (it fails with "never started"), a numeric exit code returned without `*sys.Interrupted` (via `wantInterrupted`), and an interrupted run that commits configuration or leaves changes staged. (evidence: contract/exit_test.go) (source: request)
- Acceptance runs `go test -run '^TestInitInterruptsExitWithTheSignalsCode$' ./contract` in a copy of the tree. It does not name the new case, because the Build chooses its name. It counts at least five passing subtests, then applies four production mutations to the copy and requires that a subtest other than the four existing ones fails for each. (evidence: contract/exit_test.go; setup/init.go) (source: request)
- A scenario that runs the operation over a collection of records of different sizes is not applicable: nothing here processes a collection. (assumption: the request adds only one interrupt test and no operation over a collection of records) (source: request)
- The new case is a subtest of the existing TestInitInterruptsExitWithTheSignalsCode using the existing fixture helpers. (decision: D1, round 1) (evidence: contract/exit_test.go; contract/helper_test.go) (source: request)
- The verification command is a fake program that writes to a named pipe and then runs exec sleep 600, making the wait for start synchronized. (decision: D3, round 1) (evidence: contract/helper_test.go; setup/init.go) (assumption: Linux and macOS, where the session code already relies on process groups, are the only supported platforms for this contract test) (source: request)
- The interrupted run must leave HEAD and the staged diff unchanged, create no .kogen directory and leave a clean git status. (decision: D4, round 1) (evidence: contract/exit_test.go; setup/init.go) (source: request)
- The test must detect an interrupt before the command starts, a numeric exit without *sys.Interrupted, and a committed configuration or staged changes. (decision: D5, round 1) (evidence: contract/exit_test.go) (source: request)
- Acceptance runs the existing test name, counts at least five passing subtests, and applies four production mutations requiring an added subtest to fail. (decision: D6, round 1) (evidence: contract/exit_test.go; setup/init.go) (source: request)
- No collection scenario is applicable: nothing here processes a collection. (decision: D7, round 1) (assumption: the request adds only one interrupt test and no operation over a collection of records) (source: request)

## Source comparison
- Request item 1 (interrupt after a verification command has started returns `*sys.Interrupted` with the matching signal exit code): addressed by the new case and by the scenarios that reject interrupting before the command starts and returning a numeric exit without the typed error.
- Request item 2 (the interrupted run does not commit a configuration or leave staged changes): addressed by the HEAD, staged diff, `.kogen` and status checks and by the scenarios that reject a staged file and a committed configuration.
- Fixture clarification (model-free command that signals its start, wait for the signal before interrupting, compare HEAD and staged state before and after, keep production signal and timeout behavior unchanged): addressed as described above. A separate scenario requires that no path under `contract`, `setup`, `cmd`, `go.mod` and `go.sum` other than `contract/exit_test.go` differs from HEAD.
- Out of scope (changing signal codes or timeout behavior): omitted.

## Tests
- Interrupting Init while a verification command runs returns `*sys.Interrupted` with exit 143, commits nothing and stages nothing: add a subtest to `TestInitInterruptsExitWithTheSignalsCode` in `contract/exit_test.go` (regression)
- The test fails on wrong Init behavior (interrupt before the command starts, numeric exit without the typed error, staged file, committed configuration): `.kogen/intents/init-interrupt-during-command/acceptance.feature` runs the contract test against each wrong production behavior (scenario)
- Production signal and timeout behavior stay unchanged: a scenario checks that only `contract/exit_test.go` may differ from HEAD (scenario)

## Feasibility
- none
