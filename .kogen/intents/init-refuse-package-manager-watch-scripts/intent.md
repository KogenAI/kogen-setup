# Refuse package-manager watch scripts in init

Slug: init-refuse-package-manager-watch-scripts
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-package-manager-watch-scripts/acceptance.feature
- features/steps/init-refuse-package-manager-watch-scripts__validate.js
- features/steps/init-refuse-package-manager-watch-scripts__driver/main.go

The long-running command detector `initLongRunning` in `/setup/init.go` refuses watch tools such as `nodemon` and `jest --watch` and server scripts such as `npm run dev`, but it accepts the common package-manager watch scripts, so a proposed command such as `npm run test:watch` passes validation and then hangs until the 10 minute verification timeout.

After this change a command part is also long running when its leading words are `npm run watch`, `npm run test:watch`, `yarn watch`, `yarn test:watch`, `yarn run watch`, `pnpm watch`, `pnpm test:watch`, `pnpm run watch` or `pnpm run test:watch`. They are matched only as the leading words of a command part, exactly as the existing npm, yarn and pnpm forms are, so an echo-prefixed occurrence (`echo npm run watch`) and an occurrence piped into (`cat | yarn watch`) stay allowed as today. The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reused for checks, setup commands and fix commands with its existing role-specific wording. Commands such as `pnpm run build`, `yarn test` and `npm run lint` are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `/setup/init.go` (`initLongRunning`) and the table test `TestInitValidatePackageRunnerServers` in `/setup/init_test.go`, where the new forms are added as refused cases and near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Add the nine package-manager watch forms to the prefix matching of the loop of initLongRunning that holds the npm, yarn and pnpm server forms, matching only the leading words of a command part split on the joiners, so echo-prefixed and piped-into occurrences stay as today; acceptance observes the public Validate function through a Go driver. (decision: D1, round 1) (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part) (evidence: setup/init.go; setup/init_test.go; features/steps/init-refuse-bun-and-deno-dev-servers__validate.js; features/steps/init-refuse-bun-and-deno-dev-servers__driver/main.go) (assumption: A scratch copy confirmed only that the correct and wrong overlay patches apply with git apply; the generated acceptance suite was not run by this session.) (source: request)

## Source comparison
- Addressed: `npm run test:watch` as a check named `watch` is refused with the check wording (scenario 1); controls.json holds a wrong implementation that adds only the npm forms.
- Addressed: `yarn watch` as a setup command is refused with the setup wording (scenario 2); a wrong implementation omits the yarn forms.
- Addressed: `pnpm run watch` as a fix command is refused with the fix wording (scenario 3); a wrong implementation omits that form.
- Addressed: `pnpm run build`, `yarn test` and `npm run lint` are accepted by this rule (scenario 4); a wrong implementation refuses every package-manager run or test command.
- Unchanged: echo-prefixed and piped-into occurrences stay allowed as today; they are added as accepted cases in the table test.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse npm run watch, npm run test:watch, yarn watch, yarn test:watch, yarn run watch, pnpm watch, pnpm test:watch, pnpm run watch and pnpm run test:watch as check, setup and fix commands: add the commands to the refused list of `TestInitValidatePackageRunnerServers` in `/setup/init_test.go` (unit)
- Accept pnpm run build, yarn test, npm run lint, echo npm run watch and cat | yarn watch as not long running: add them to the accepted list in `/setup/init_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-package-manager-watch-scripts/observer-good.json",".kogen/intents/init-refuse-package-manager-watch-scripts/observer-bad.json","features/steps/init-refuse-package-manager-watch-scripts__driver/main.go"],"observers":["features/steps/init-refuse-package-manager-watch-scripts__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-package-manager-watch-scripts__validate.js --observer .kogen/intents/init-refuse-package-manager-watch-scripts/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-package-manager-watch-scripts__validate.js --observer .kogen/intents/init-refuse-package-manager-watch-scripts/observer-bad.json","exit":1,"output":"rejected\n"}]}
