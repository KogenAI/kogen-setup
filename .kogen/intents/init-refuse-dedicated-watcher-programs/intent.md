# Refuse dedicated file-watcher programs in Init

Slug: init-refuse-dedicated-watcher-programs
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-dedicated-watcher-programs/acceptance.feature
- features/steps/init-refuse-dedicated-watcher-programs__validate.js
- features/steps/init-refuse-dedicated-watcher-programs__driver/main.go

The long-running command detector `initLongRunning` in `setup/init.go` refuses watch flags on jest, vitest, mocha and tsc and a fixed list of server prefixes, but programs that exist only to watch files and never exit still pass validation. Init then runs them in its copy until the command timeout and the proposal fails late.

After this change a command part is long running when its first word is `nodemon`, `ptw` or `watchexec`, or its first two words are `cargo watch` or `vitest watch` (the latter also behind `npx`). This holds for setup, fix and check commands alike and for any part of a command joined with `&&`, `;`, `||` or a pipe, so the existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reported with the existing role-specific wording. Other commands, including `cargo test`, `npx vitest run` and `echo watchexec`, are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `setup/init.go` (`initLongRunning`) and the table test in `setup/init_long_running_test.go`, where the new forms are added as refused check, setup and fix cases and the near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Add the dedicated watcher programs to `initLongRunning` as leading-word matches, so they are refused for checks, setup and fix commands and behind any `&&`, `;`, `||` or pipe separator, with the existing does-not-exit-on-its-own refusal text. (constraint: Match only the leading words of a command part, so `echo watchexec` stays allowed.) (constraint: Do not refuse cargo commands other than `cargo watch`, such as `cargo test`.) (constraint: Add no option, setting or environment variable.) (evidence: setup/init.go; setup/init_long_running_test.go) (assumption: The acceptance observes the public Validate function, not a full Init run with a model; the Init refusal text comes from Validate's problems.) (source: request)
- Extend initLongRunning so a command part whose first word is nodemon, ptw or watchexec, or whose first two words are cargo watch or vitest watch (vitest watch also after npx), is long running. It applies to checks, setup and fix commands, and to every part split on &&, ;, || and pipe, because initLongRunning is already called for all three roles on each split part. (decision: D1, round 1) (constraint: Match only the leading words of a command part, so echo watchexec stays allowed.) (constraint: Do not refuse cargo commands other than cargo watch, such as cargo test.) (constraint: Add no option, setting or environment variable.) (constraint: Reuse the existing does-not-exit-on-its-own refusal text unchanged.) (evidence: setup/init.go; setup/init_long_running_test.go) (assumption: The acceptance observes the public Validate function, not a full Init run with a model; the Init refusal text comes from Validate's problems.) (source: request)

## Source comparison
- Addressed: `nodemon`, `ptw`, `watchexec`, `cargo watch`, `vitest watch` and `npx vitest watch` are refused. Acceptance scenarios 1 to 4 use the request's own commands and exact refusal texts; the fifth scenario covers `ptw` and a plain `vitest watch`.
- Addressed: the counterexamples `cargo test`, `npx vitest run` and `echo watchexec` are asserted as not refused as long running, and controls.json holds a wrong implementation that refuses every `cargo` command and one that refuses `watchexec` anywhere in a part.
- Addressed: the request's table test addition maps to the Tests lines below.
- The refusal text is asserted as an element of the problems list, because other unrelated problems (for example a fix command that runs tests) may legitimately accompany it.
- No requested behavior or non-secret literal is omitted, conflicting or superseded.

## Tests
- Refuse nodemon, ptw, watchexec, cargo watch, vitest watch and npx vitest watch as check commands, including behind `&&`: add cases to the refused list of `TestInitValidateLongRunning` in `setup/init_long_running_test.go` (unit)
- Accept cargo test, npx vitest run and echo watchexec as not long running: add cases to the accepted list in `setup/init_long_running_test.go` (regression)
- Refuse the new forms as fix commands and setup commands with the role-specific diagnostics: add a fix case such as `watchexec -e go -- go test` and a setup case such as `echo ready && npx vitest watch` in `setup/init_long_running_test.go` (unit)
- Refuse and accept through the public Validate interface with the exact diagnostics: the five acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"include-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-dedicated-watcher-programs/observer-good.json",".kogen/intents/init-refuse-dedicated-watcher-programs/observer-bad.json","features/steps/init-refuse-dedicated-watcher-programs__driver/main.go"],"observers":["features/steps/init-refuse-dedicated-watcher-programs__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-dedicated-watcher-programs__validate.js --observer .kogen/intents/init-refuse-dedicated-watcher-programs/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-dedicated-watcher-programs__validate.js --observer .kogen/intents/init-refuse-dedicated-watcher-programs/observer-bad.json","exit":1,"output":"rejected\n"}]}
