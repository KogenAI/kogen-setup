# Refuse more package-runner servers in init

Slug: init-refuse-more-package-runner-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-more-package-runner-servers/acceptance.feature
- features/steps/init-refuse-more-package-runner-servers__validate.js
- features/steps/init-refuse-more-package-runner-servers__driver/main.go

The long-running command check in setup/init.go (initLongRunning) matches literal command words such as npm start, npm run dev and yarn dev, and misses common spellings of the same never-exiting server commands; a proposed command that uses them hangs until the 10 minute timeout, twice during verification. Extend that check to also recognize these literal command forms: npm run start, pnpm start, pnpm run dev, pnpm run serve, pnpm run start, yarn run dev, yarn run start, yarn serve and pnpm serve. Match them only as the leading words of a command part, exactly as the existing forms are matched, so echo-prefixed or piped-into occurrences stay allowed. Validate refuses them in checks, setup commands and fix commands with the existing does-not-exit-on-its-own diagnostics; other run scripts such as pnpm run build, yarn run test and npm run lint stay accepted by this rule. Nothing is retired and no setting, option or other command vocabulary is added.

Implementation scope is setup/init.go (the prefix list in initLongRunning) and setup/init_test.go, where focused table cases are added for the new forms; useful existing tests in setup/init_long_running_test.go stay. Acceptance invokes the public Validate interface with proposals; it never runs the proposed commands.

## Decisions
- Add the nine named literal forms to the existing leading-words prefix list of initLongRunning, so they are refused wherever the existing forms are: checks, setup commands and fix commands, with the existing role-specific does-not-exit-on-its-own diagnostics. (decision: D1, round 1) (constraint: Match only as the leading words of a command part; do not refuse other pnpm/yarn/npm run scripts such as build, test or lint.) (evidence: setup/init.go; setup/init_long_running_test.go) (source: request)
- Add focused table cases for the new forms (refused as check and fix commands, plus setup coverage) and for the still-accepted pnpm run build, yarn run test and npm run lint to setup/init_test.go. (decision: D2, round 1) (constraint: Keep the existing long-running test tables and their cases.) (evidence: setup/init_long_running_test.go) (source: request)

## Source comparison
- Addressed: the nine requested literal forms map to the prefix-list extension in initLongRunning and to acceptance scenarios 1 to 3 (pnpm run dev as a check named web, npm run start as a setup command, yarn run dev as a fix command), each with the exact diagnostic text of the request.
- Addressed: the acceptance for the three accepted checks maps to the fourth scenario, which asserts no does-not-exit-on-its-own problem for pnpm run build, yarn run test and npm run lint.
- Addressed: controls.json holds the four requested counterexamples: omitting pnpm run dev, leaving setup unchecked, leaving fix unchecked, and refusing every package-runner run command.
- No requested behavior or non-secret literal is omitted, conflicting or superseded.

## Tests
- Refuse the nine new server command forms in checks and fix commands: add table cases to the long-running validation tests in setup/init_test.go (unit)
- Refuse a new form in setup commands with the setup diagnostic: add a Validate case in setup/init_test.go (unit)
- Keep pnpm run build, yarn run test and npm run lint free of the long-running diagnostic: add negative table cases in setup/init_test.go (regression)
- Refuse and accept through the public Validate interface with exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"diagnostic-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-more-package-runner-servers/observer-good.json",".kogen/intents/init-refuse-more-package-runner-servers/observer-bad.json","features/steps/init-refuse-more-package-runner-servers__driver/main.go"],"observers":["features/steps/init-refuse-more-package-runner-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-more-package-runner-servers__validate.js --observer .kogen/intents/init-refuse-more-package-runner-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-more-package-runner-servers__validate.js --observer .kogen/intents/init-refuse-more-package-runner-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
