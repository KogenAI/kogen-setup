# Refuse Init checks that follow logs or forward

Slug: init-refuse-follow-and-port-forward-commands
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-follow-and-port-forward-commands/acceptance.feature
- features/steps/init-refuse-follow-and-port-forward-commands__validate.js
- features/steps/init-refuse-follow-and-port-forward-commands__driver/main.go

The long-running command detector in `setup/init.go` (`initLongRunning`) already refuses watch flags, dev servers, `tail -f` and an attached `docker compose up`, but other commands that never exit on their own still pass validation, so Init runs them in its copy until the command timeout, twice during verification.

After this change a command part is also long running when its first two words are `kubectl port-forward`, when it starts with `kubectl logs`, `docker logs` or `journalctl` and a later word is `-f` or `--follow`, or when its first word is `watch`. This holds for checks, setup commands and fix commands, and for any part joined with `&&`, `;`, `||` or a pipe (for example `cd ops && kubectl logs -f web`). The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reused with its existing role-specific wording. One-shot commands such as `kubectl get pods`, `kubectl logs web`, `docker logs web`, `journalctl -n 5` and `echo watch` are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `setup/init.go` (`initLongRunning`) and the table test in `setup/init_long_running_test.go`, where the new forms are added as refused cases and the near misses as accepted cases. Acceptance invokes the public `Validate` function with proposals and never runs the proposed commands.

## Decisions
- Extend the pipe-aware first loop of initLongRunning (the one already matching leading words per command part split on joiners and pipes) with `kubectl port-forward` as a two-word prefix, `watch` as the first word, and a follow rule: first words `kubectl logs`, `docker logs` or `journalctl` plus a `-f` or `--follow` word anywhere after them; acceptance observes the public Validate function through a Go driver. (decision: D1, round 1) (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part, so `echo watch` is accepted) (constraint: A part is refused only when it has -f or --follow, so `kubectl logs web`, `docker logs web` and `journalctl -n 5` are accepted) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-site-generator-dev-servers__validate.js; features/steps/init-refuse-site-generator-dev-servers__driver/main.go) (assumption: A scratch copy with the correct patch produced exactly the expected problems for the scenario inputs; the full Cucumber suite was not run by this session.) (source: request)

## Source comparison
- Addressed: `kubectl port-forward svc/db 5432:5432` as a check named `a` is refused with the check wording (scenario 1); controls.json holds a wrong implementation that omits port-forward.
- Addressed: `docker logs --follow web` and `journalctl -u app -f` as setup commands in two proposals each get a setup-wording problem (scenario 2); controls.json holds a wrong implementation that matches only `logs -f` word order.
- Addressed: `cd ops && kubectl logs -f web` and `watch ls` as fix commands each get a fix-wording problem, including the one behind `cd ops &&` (scenario 3); controls.json holds wrong implementations that check only the first part of the command and that omit `watch`.
- Addressed: `kubectl get pods`, `kubectl logs web`, `docker logs web`, `journalctl -n 5` and `echo watch` are accepted (scenario 4); controls.json holds wrong implementations that refuse every logs/journalctl command, every command containing `watch`, and every kubectl command.
- The request's added table cases in `setup/init_long_running_test.go` map to the Tests lines below.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse kubectl port-forward, kubectl logs / docker logs / journalctl with -f or --follow, and watch (including behind `cd ops &&`) as check, setup and fix commands: add the commands to the refused tables of `TestInitValidateLongRunning` in `setup/init_long_running_test.go` (unit)
- Accept kubectl get pods, kubectl logs web, docker logs web, journalctl -n 5 and echo watch as not long running: add them to the accepted list in `setup/init_long_running_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-follow-and-port-forward-commands/observer-good.json",".kogen/intents/init-refuse-follow-and-port-forward-commands/observer-bad.json","features/steps/init-refuse-follow-and-port-forward-commands__driver/main.go"],"observers":["features/steps/init-refuse-follow-and-port-forward-commands__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-follow-and-port-forward-commands__validate.js --observer .kogen/intents/init-refuse-follow-and-port-forward-commands/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-follow-and-port-forward-commands__validate.js --observer .kogen/intents/init-refuse-follow-and-port-forward-commands/observer-bad.json","exit":1,"output":"rejected\n"}]}
