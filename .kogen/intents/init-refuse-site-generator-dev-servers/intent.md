# Refuse Init commands that start site generator dev

Slug: init-refuse-site-generator-dev-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-site-generator-dev-servers/acceptance.feature
- features/steps/init-refuse-site-generator-dev-servers__validate.js
- features/steps/init-refuse-site-generator-dev-servers__driver/main.go

The long-running command detector in `/setup/init.go` (`initLongRunning`, which decides whether a command part does not exit on its own) refuses `next dev`, `ng serve` and `vite dev`, but other site generator and meta-framework servers still pass validation, so Init runs them in its copy until the ten-minute command timeout, twice during verification.

After this change a command part is also long running when its leading words are `nuxt dev`, `astro dev`, `gatsby develop`, `hugo server`, `hugo serve`, `jekyll serve`, `ember serve` or `remix dev`. This holds for checks, setup commands and fix commands, and for any part joined with `&&`, `;`, `||` or a pipe (for example `cd site && hugo server -D`). The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reused with its existing role-specific wording. Commands such as `nuxt build`, `astro build`, `gatsby build`, `hugo --minify`, `jekyll build`, `ember test`, `remix build` and `echo nuxt dev` are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `/setup/init.go` (`initLongRunning`) and the table test in `/setup/init_long_running_test.go`, where the new forms are added as refused cases and the near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Extend the first leading-words prefix list of initLongRunning (the pipe-aware loop that already holds next dev, ng serve and vite dev) with nuxt dev, astro dev, gatsby develop, hugo server, hugo serve, jekyll serve, ember serve and remix dev; acceptance observes the public Validate function through a Go driver. (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-package-manager-watch-scripts__validate.js; features/steps/init-refuse-package-manager-watch-scripts__driver/main.go) (assumption: A scratch copy with the correct patch produced exactly the expected problems for the scenario inputs; the full Cucumber suite was not run by this session.) (source: request)
- Extend the first leading-words prefix list of initLongRunning with nuxt dev, astro dev, gatsby develop, hugo server, hugo serve, jekyll serve, ember serve and remix dev; observe through the public Validate function via a Go driver. (decision: D1, round 1) (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-package-manager-watch-scripts__validate.js) (assumption: A scratch copy with the correct patch produced the expected problems for the scenario inputs; the Cucumber suite was not run by this session.) (source: request)

## Source comparison
- Addressed: `nuxt dev` as a check named `a` is refused with the check wording (scenario 1).
- Addressed: `astro dev` and `gatsby develop --host` as setup commands each get a setup-wording problem naming the command (scenario 2); the same scenario also refuses `ember serve`, `remix dev` and `hugo serve`. controls.json holds wrong implementations that omit `gatsby develop` or omit ember, remix and hugo serve.
- Addressed: `cd site && hugo server -D` and `jekyll serve` as fix commands each get a fix-wording problem, including the one behind `cd site &&` (scenario 3); controls.json holds a wrong implementation that checks only the first word of the whole command and one that omits `hugo server`.
- Addressed: `nuxt build`, `astro build`, `gatsby build`, `hugo --minify`, `jekyll build`, `ember test`, `remix build` and `echo nuxt dev` are accepted (scenario 4); controls.json holds wrong implementations that refuse every command of those programs and any command containing `nuxt dev`.
- The request's added table cases in `/setup/init_long_running_test.go` map to the Tests lines below.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse nuxt dev, astro dev, gatsby develop, hugo server, hugo serve, jekyll serve, ember serve and remix dev (including behind `cd site &&`) as check, setup and fix commands: add the commands to the refused tables of `TestInitValidateLongRunning` in `/setup/init_long_running_test.go` (unit)
- Accept nuxt build, astro build, gatsby build, hugo --minify, jekyll build, ember test, remix build and echo nuxt dev as not long running: add them to the accepted list in `/setup/init_long_running_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-site-generator-dev-servers/observer-good.json",".kogen/intents/init-refuse-site-generator-dev-servers/observer-bad.json","features/steps/init-refuse-site-generator-dev-servers__driver/main.go"],"observers":["features/steps/init-refuse-site-generator-dev-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-site-generator-dev-servers__validate.js --observer .kogen/intents/init-refuse-site-generator-dev-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-site-generator-dev-servers__validate.js --observer .kogen/intents/init-refuse-site-generator-dev-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
