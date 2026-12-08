# Refuse Init checks that start framework dev

Slug: init-refuse-framework-dev-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-framework-dev-servers/acceptance.feature
- features/steps/init-refuse-framework-dev-servers__validate.js
- features/steps/init-refuse-framework-dev-servers__driver/main.go

The long-running command detector `initLongRunning` in `/setup/init.go` already refuses `npm run dev`, `rails server` and `flask run`, but framework dev servers started directly still pass validation, so Init runs them in its copy until the command timeout, twice during verification.

After this change a command part is also long running when its leading words are `next dev`, `ng serve`, `webpack serve`, `vite dev`, `vite serve` or `vite preview`. This holds for checks, setup commands and fix commands, and for any part joined with `&&`, `;`, `||` or a pipe (for example `cd web && vite preview`). The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reported with the existing role-specific wording. Commands such as `next build`, `ng build`, `ng test`, `webpack --mode production`, `vite build` and `echo next dev` are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `/setup/init.go` (`initLongRunning`) and the table test in `/setup/init_long_running_test.go`, where the new forms are added as refused cases and the near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Extend initLongRunning's first leading-words prefix list (the pipe-aware loop) with next dev, ng serve, webpack serve, vite dev, vite serve, vite preview; acceptance observes the public Validate function through a Go driver. (decision: D1, round 1) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-more-package-runner-servers__validate.js) (assumption: A scratch copy with the correct patch produced exactly the expected problems for all four scenarios; the full Cucumber suite was not run by this session.) (source: request)

## Source comparison
- Addressed: `next dev` as a check named `a` is refused with the check wording (scenario 1).
- Addressed: `ng serve` and `webpack serve --mode development` as setup commands are refused with the setup wording (scenario 2).
- Addressed: `cd web && vite preview` and `vite dev` as fix commands are refused with the fix wording, including behind a joiner (scenario 3); controls.json holds a wrong implementation that checks only the first word of the whole command.
- Addressed: `next build`, `ng test`, `vite build`, `webpack --mode production` and `echo next dev` are accepted (scenario 4); controls.json holds wrong implementations refusing every next/ng/webpack/vite command and any command containing `next dev`.
- The request's added table cases in `/setup/init_long_running_test.go` map to the Tests lines below.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse next dev, ng serve, webpack serve, vite dev, vite serve and vite preview (including behind `cd web &&`) as check, setup and fix commands: add cases to the refused tables of `TestInitValidateLongRunning` in `/setup/init_long_running_test.go` (unit)
- Accept next build, ng build, ng test, webpack --mode production, vite build and echo next dev as not long running: add cases to the accepted list in `/setup/init_long_running_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-framework-dev-servers/observer-good.json",".kogen/intents/init-refuse-framework-dev-servers/observer-bad.json","features/steps/init-refuse-framework-dev-servers__driver/main.go"],"observers":["features/steps/init-refuse-framework-dev-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-framework-dev-servers__validate.js --observer .kogen/intents/init-refuse-framework-dev-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-framework-dev-servers__validate.js --observer .kogen/intents/init-refuse-framework-dev-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
