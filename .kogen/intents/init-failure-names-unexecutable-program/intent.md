# Name the program that cannot be run on Init status

Slug: init-failure-names-unexecutable-program
Model: not applicable — the change formats one failure message from a command's status and output; it adds no state.
Acceptance:
- .kogen/intents/init-failure-names-unexecutable-program/acceptance.feature
- features/steps/init-failure-names-unexecutable-program__tests.js

When `kogen-setup init` runs a proposed setup, fix or check command in its copy and the command fails, the failure line comes from the failure-text function in `/setup/init.go` (`initCommandFailure`). It already appends `: <program> was not found on this machine` for shell status 127 with a not-found message. A command that starts a file the copy cannot run (for example `./check.sh` committed without the executable bit: the shell exits with status 126 and prints `Permission denied`) still reads only `failed with status 126`, which looks like a broken project.

Change the failure-text function in `setup/init.go` so that when the status is 126 and the output contains a shell line of the form `<program>: Permission denied` (the dash-style `sh: 1: ./check.sh: Permission denied` and the bash-style `bash: ./check.sh: Permission denied`), the existing wording is kept and `: <program> could not be run (permission denied)` is appended, where `<program>` is the path the shell reported, taken from the last such line. The status 127 hint (`: <program> was not found on this machine`), the timeout wording and every other failure (status 126 without such a line, any other status with such a line) keep their current text exactly. Because the helper is shared, the hint appears for setup, fix and check commands alike. No option, setting or environment variable is added.

Nothing is retired or replaced. Tests for the change go in `setup/init_test.go`, next to the existing table test of the failure text.

## Decisions
- Append `: <program> could not be run (permission denied)` to the existing failure text when the status is 126 and the output has a `<program>: Permission denied` shell line. (constraint: only status 126 with such a line gets the hint) (constraint: the status 127 hint `: <program> was not found on this machine`, the timeout wording and all other failures keep their exact text) (evidence: setup/init.go; setup/init_test.go) (source: request)
- `<program>` is the path the shell reported, taken from the last `<program>: Permission denied` line of the output; a line is recognised by its trailing `<non-space text>: Permission denied`, so the dash and bash prefixes both work. (decision: D2, round 1) (evidence: setup/init.go) (assumption: Other shells' message formats were not all observed; a program printing `x: Permission denied` and exiting 126 would also be reported, and a program path containing spaces is not recognised.) (source: request)
- The hint is added inside the shared failure-text function, so setup, fix and check commands all get it, and no setting is added. (decision: D3, round 1) (evidence: setup/init.go; setup/init_test.go) (source: request)
- Append ': <program> could not be run (permission denied)' to the failure text when status is 126 and output has a '<program>: Permission denied' line; last such line wins; all other failures unchanged. (decision: D1, round 1) (constraint: only status 126 with such a line gets the hint) (constraint: 127 hint, timeout wording and other failures keep exact text) (evidence: setup/init.go; setup/init_test.go) (assumption: Other shells' message formats not all observed; path containing spaces not recognised. A scratch run in a copy of the checkout showed dash output for non-executable ./check.sh and ./prepare.sh producing the expected left-out lines.) (source: request)

## Source comparison
- Check `./check.sh` on a committed file without the executable bit: Init's left-out line reads `failed with status 126: ./check.sh could not be run (permission denied)`: addressed by scenario 1.
- Setup command `./prepare.sh` on a non-executable committed file gets the same explanation: addressed by scenario 2.
- Check `sh -c 'exit 126'` prints no permission message: the line reads exactly `failed with status 126`: addressed by scenario 3.
- Check printing `./data.txt: Permission denied` and exiting with status 1: the line reads exactly `failed with status 1`: addressed by scenario 4.
- Status 127 hint `: <program> was not found on this machine` and timeout wording unchanged: covered by the existing 127 and timeout unit tests plus cases in the new unit test.
- Tests in `setup/init_test.go` and the feature and steps at the requested paths: addressed in Tests.

## Tests
- Status 126 with a `<program>: Permission denied` line names the program (dash and bash styles, last line wins); status 126 without it, another status with it, status 127 and a timed-out result keep their wording: add a unit test of `initCommandFailure` in `setup/init_test.go` next to the existing failure-text table test (unit)
- A non-executable check and setup command are reported on Init's left-out line: add an Init test in `setup/init_test.go` using `initNewFx` that commits `check.sh` and `prepare.sh` without the executable bit and proposes them as a check and a setup command (integration)
- Existing left-out expectations such as `failed with status 1` and the status 127 hint stay as they are: the existing `setup/init_test.go`, `setup/init_output_test.go`, `setup/init_timeout_test.go` and `contract/files_test.go` tests (existing)
- The four requested behaviors end to end through Init: `.kogen/intents/init-failure-names-unexecutable-program/acceptance.feature` (scenario)

## Feasibility
- none
