# Name the missing program on Init status 127

Slug: init-failure-names-missing-program
Model: not applicable — the change formats one failure message from a command's status and output; it adds no state.
Acceptance:
- .kogen/intents/init-failure-names-missing-program/acceptance.feature
- features/steps/init-failure-names-missing-program__tests.js

When `kogen-setup init` runs a proposed setup, fix or check command in its copy and the command fails, the failure line comes from `initCommandFailure` in `setup/init.go`. Today it only says `<name> (<command>) failed with status <n>`, so a machine missing the program a command starts with (shell status 127) reads like a broken project.

Change `initCommandFailure` so that when the command's status is 127 and its output contains the shell's "not found" message, the line keeps the existing wording and appends `: <program> was not found on this machine`, where `<program>` is the name the shell reported as not found. Every other failing status, and status 127 with no "not found" message, keeps the current wording exactly. The timeout wording is unchanged. Because the helper is shared, the hint appears for setup, fix and check commands alike. No option, setting or environment variable is added.

Nothing is retired or replaced. Tests for the change go in `setup/init_test.go`.

## Decisions
- Append `: <program> was not found on this machine` to the existing failure text when status is 127 and the output has a shell not-found message. (decision: D1, round 1) (constraint: only status 127 with a not-found message gets the hint) (constraint: all other statuses keep exact wording) (evidence: setup/init.go; setup/init_test.go) (assumption: Exact trailing wording is the Shaper's choice.) (source: request)
- Extract the program name from the last `<name>: not found` / `<name>: command not found` output line. (decision: D2, round 1) (evidence: setup/init.go; features/steps/fix-k-setup-setup-fix-same-command__init.js) (assumption: Other shells' message formats were not all observed; a program printing `x: not found` and exiting 127 would also be reported.) (source: request)

## Source comparison
- Check command `definitely-missing-tool --version` fails with 127 and the line also states `definitely-missing-tool` was not found on this machine: addressed by scenario 1.
- Setup command `definitely-missing-tool` gets the same line, so an implementation handling only checks fails: addressed by scenario 2.
- Check `sh -c 'exit 127'` prints no "not found" message: the line says `failed with status 127` and claims no missing program: addressed by scenario 3.
- Check `sh -c 'exit 1'`: the line reads exactly `failed with status 1`, with no mention of a missing program: addressed by scenario 4.
- Tests in `setup/init_test.go`: addressed in Tests.

## Tests
- Status 127 with a "not found" message names the missing program, and status 127 without it or any other status keeps the existing wording: add a unit test of `initCommandFailure` in `setup/init_test.go` covering a dash-style message, a bash-style `command not found` message, status 127 with no message, status 1, and a timed-out result (unit)
- A missing program in a check and in a setup command is reported on Init's left-out line, and ordinary failures are unchanged: add an Init test in `setup/init_test.go` using `initNewFx` that proposes a check `definitely-missing-tool --version` and a setup command `definitely-missing-tool` (integration)
- Existing left-out expectations such as `failed with status 1`, `failed with status 4` and `failed with status 7` stay as they are: the existing `setup/init_test.go`, `setup/init_output_test.go` and `contract/files_test.go` tests (existing)
- The four requested behaviors end to end through Init: `.kogen/intents/init-failure-names-missing-program/acceptance.feature` (scenario)

## Feasibility
- none
