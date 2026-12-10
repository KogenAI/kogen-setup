# Recognize replay driver executions

Slug: recognize-commands-that-execute-replay-drivers
Model: not applicable — command-text recognition is a stateless filtering rule, not a state transition system.
Acceptance:
- .kogen/intents/recognize-commands-that-execute-replay-drivers/acceptance.feature
- features/steps/recognize-commands-that-execute-replay-drivers__init.js
- features/steps/recognize-commands-that-execute-replay-drivers__driver/driver_test.go.txt

Change `initRunsDriver` in `setup/init_spec.go` (the Request’s root-relative `/setup/init_spec.go`) so a declared npm script or Make recipe counts as a replay check only when its command text executes a tracked replay driver. Replace its current anywhere-in-the-text substring test with recognition of execution: a bare invocation, an invocation through an interpreter, and an invocation after a shell separator or inside a Make recipe line. Printing the path or placing it in a comment must not qualify. A command that prints the path and subsequently executes the driver must still qualify; rejecting every path mention or rejecting an entire command because it contains echo is incorrect.

This is a local recognition fix. Preserve discovery of drivers beside Quint models, arbitrary project-chosen script/target names, and the existing downstream qualification of detected checks. Do not execute shell text merely to discover whether it contains a replay invocation. No new settings, dependencies, commands, configuration formats, provider behavior or application scaffolding are requested.

## Decisions
- Count declared commands only when they execute a replay driver; support bare invocations, invocations through an interpreter, and invocations after shell separators or inside Make recipe lines, including print-then-run commands. Do not count a mention of the path as an argument to echo or printf, or inside a comment. (decision: D1, round 1) (evidence: setup/init_spec.go) (source: request)
- Keep discovery read-only and preserve driver eligibility, declared check names and downstream Init qualification; change the command-text recognizer rather than introducing discovery-time execution or a setting. (decision: D2, round 1) (evidence: setup/init_spec.go; setup/init.go) (source: request)
- Exercise the real Init entry point with committed local repositories and the existing synthetic provider fixture, and inspect the resulting configured check commands; no live provider call or new state model is needed. (decision: D3, round 1) (evidence: setup/init_test.go; setup/init_spec_test.go) (source: request)

## Source comparison
- Addressed — Request Background and Build 1: the substring behavior in `setup/init_spec.go:initRunsDriver` is replaced by execution recognition; the scope prose and D1 cover all requested supported forms and exclusions. Existing driver discovery and check qualification in `setup/init_spec.go:initDiscoverSpec` and `setup/init.go:initConfigure` remain in scope only as preserved wiring (D2).
- Addressed — Request Acceptance 1: the feature's exact requested Printed path scenario runs Init for package.json and Makefile fixtures and asserts absence from configured replay checks, including the supplied echo-only command. It also covers the explicitly requested printf and comment exclusions without mistaking quoted separators in printed text for commands.
- Addressed — Request Acceptance 2: the exact requested Direct invocation scenario asserts registration for both declaration sources, with bare and interpreter execution and the supplied Make invocation. The reject-every-driver control must fail this scenario.
- Addressed — Request Acceptance 3: the exact requested Mixed command scenario asserts registration for both declaration sources and preserves the supplied print-then-run recipe, plus shell-separator and separate-recipe-line execution. The drop-echo control must fail this scenario.
- Addressed — Request artifact requirements: the supplied slug, all three full Scenario names, step prefixes and owned helper paths are carried by this complete package. README testing conventions and configured checks remain unchanged. Examples and their expected registration results are executable in acceptance.feature rather than prose-only promises.
- Superseded — only the erroneous substring-based classification is replaced. No supported route, check command, test, configuration field or compatibility path is retired. Omitted/conflicting requested behavior: none.

## Tests
- Exclude printed and commented mentions: add focused result-based table coverage of the filtering rule in setup/init_spec_test.go and reproduce the echo-only bug through Init in the Printed path scenario (regression)
- Recognize bare and interpreter execution: extend setup/init_spec_test.go coverage of initRunsDriver and discovery results; the Direct invocation scenario additionally proves registration through the real Init boundary (unit)
- Recognize execution after separators and on Make recipe lines without an echo veto: add focused command-text cases in setup/init_spec_test.go; the Mixed command scenario proves that those detections survive Init qualification into configured checks (integration)

## Feasibility
- The first scratch compilation timed out after 110 seconds while trying to download Go dependencies into the probe's isolated HOME. This was an environment failure, not a product result. A focused rerun using the already installed local module/build caches completed in 39.7 seconds and observed successful Init runs for bare, interpreter, mixed and echo-only declarations; the last reproduced erroneous registration. These cache paths are probe-only, not acceptance settings.
- A scratch-only correct implementation overlay produced the expected Init configuration for six representative declarations across both sources in 7.6 seconds. observer-fixtures.json retains those observed result fields and deliberately corrupted synthetic counterparts; the synthetic counterparts are observer controls, not historical product output. This does not claim exhaustive shell interpretation.
- evidence: {"id":"registration-observer","kind":"observer","inputs":[".kogen/intents/recognize-commands-that-execute-replay-drivers/observer-fixtures.json","features/steps/recognize-commands-that-execute-replay-drivers__driver/driver_test.go.txt"],"observers":["features/steps/recognize-commands-that-execute-replay-drivers__init.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/recognize-commands-that-execute-replay-drivers__init.js --observer .kogen/intents/recognize-commands-that-execute-replay-drivers/observer-fixtures.json good","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/recognize-commands-that-execute-replay-drivers__init.js --observer .kogen/intents/recognize-commands-that-execute-replay-drivers/observer-fixtures.json bad","exit":1,"output":"rejected\n"}]}
