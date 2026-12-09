# Refuse bun and deno dev servers in init

Slug: init-refuse-bun-and-deno-dev-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-bun-and-deno-dev-servers/acceptance.feature
- features/steps/init-refuse-bun-and-deno-dev-servers__validate.js
- features/steps/init-refuse-bun-and-deno-dev-servers__driver/main.go

The long-running command detector `initLongRunning` in `/setup/init.go` refuses npm, yarn and pnpm server commands but has no entry for the bun and deno runners, so a proposed command such as `bun run dev` or `deno task start` passes validation and then hangs until the 10 minute verification timeout.

After this change a command part is also long running when its leading words are `bun dev`, `bun start`, `bun run dev`, `bun run start`, `bun run serve`, `deno task dev`, `deno task start` or `deno task serve`. They are matched only as the leading words of a command part, exactly as the existing npm, yarn and pnpm forms are, so an echo-prefixed occurrence (`echo bun run dev`) and an occurrence piped into (`cat | bun dev`) stay allowed. The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reused for checks, setup commands and fix commands with its existing role-specific wording. Commands such as `bun run build`, `deno task test` and `echo bun run dev` are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `/setup/init.go` (`initLongRunning`) and the table test `TestInitValidatePackageRunnerServers` in `/setup/init_test.go`, where the new forms are added as refused cases and near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Add the eight bun and deno forms to the prefix list of the second loop of initLongRunning, the one holding the npm, yarn and pnpm forms and matching only the leading words of a command part split on the joiners; acceptance observes the public Validate function through a Go driver. (evidence: setup/init.go; setup/init_test.go; features/steps/init-refuse-framework-dev-servers__validate.js; features/steps/init-refuse-framework-dev-servers__driver/main.go) (assumption: A scratch copy with the correct patch produced exactly the expected problems for all four scenarios; the full Cucumber suite was not run by this session.) (source: request)
- Add the eight bun and deno forms to the prefix list of the second loop of initLongRunning (the npm/yarn/pnpm list, leading words of each command part only); acceptance observes public Validate via a Go driver. (decision: D1, round 1) (constraint: No option or setting is added) (constraint: Matching only at leading words of a command part) (evidence: setup/init.go; setup/init_test.go) (assumption: A scratch copy with the correct patch gave exactly the expected problems for all four scenarios; the full Cucumber suite was not run.) (source: request)

## Source comparison
- Addressed: `bun run dev` as a check named `web` is refused with the check wording (scenario 1); controls.json holds a wrong implementation that lacks the `bun run dev` form.
- Addressed: `deno task start` as a setup command is refused with the setup wording (scenario 2); a wrong implementation omits the deno forms.
- Addressed: `bun dev` as a fix command is refused with the fix wording (scenario 3); a wrong implementation omits that form.
- Addressed: `bun run build`, `deno task test` and `echo bun run dev` are accepted by this rule (scenario 4); wrong implementations refuse every `bun run` and `deno task` command, and match `bun run dev` anywhere in the command.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse bun dev, bun start, bun run dev, bun run start, bun run serve, deno task dev, deno task start and deno task serve as check, setup and fix commands: add the commands to the refused list of `TestInitValidatePackageRunnerServers` in `/setup/init_test.go` (unit)
- Accept bun run build, deno task test and echo bun run dev as not long running: add them to the accepted list in `/setup/init_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-bun-and-deno-dev-servers/observer-good.json",".kogen/intents/init-refuse-bun-and-deno-dev-servers/observer-bad.json","features/steps/init-refuse-bun-and-deno-dev-servers__driver/main.go"],"observers":["features/steps/init-refuse-bun-and-deno-dev-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-bun-and-deno-dev-servers__validate.js --observer .kogen/intents/init-refuse-bun-and-deno-dev-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-bun-and-deno-dev-servers__validate.js --observer .kogen/intents/init-refuse-bun-and-deno-dev-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
