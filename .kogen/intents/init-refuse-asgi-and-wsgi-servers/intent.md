# Refuse Init commands that start ASGI and WSGI

Slug: init-refuse-asgi-and-wsgi-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-asgi-and-wsgi-servers/acceptance.feature
- features/steps/init-refuse-asgi-and-wsgi-servers__validate.js
- features/steps/init-refuse-asgi-and-wsgi-servers__driver/main.go

The long-running command detector in `/setup/init.go` (`initLongRunning`, which decides whether a command part does not exit on its own and is used by the proposal validator for checks, setup commands and fix commands) refuses Python servers such as `python manage.py runserver` and `flask run`, but common Python application servers still pass validation, so Init runs them in its scratch copy until the command timeout, twice during verification.

After this change a command part is also long running when its leading words are `uvicorn`, `gunicorn`, `hypercorn`, `daphne`, `fastapi dev`, `fastapi run`, `python -m uvicorn`, `python3 -m uvicorn`, `python -m flask run` or `python3 -m flask run`. This holds for checks, setup commands and fix commands, and for any part joined with `&&`, `;`, `||` or a pipe. The existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reused with its existing role-specific wording. Commands that merely mention these programs, such as `echo uvicorn app:app` and `pip show gunicorn`, and other Python runners such as `pytest` and `python -m pytest`, are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `/setup/init.go` (`initLongRunning`) and the table test in `/setup/init_long_running_test.go`, where the new forms are added as refused cases and the near misses as accepted cases. Acceptance invokes the public `Validate` function with proposals and never runs the proposed commands.

## Decisions
- Extend the pipe-aware leading-words matching of initLongRunning (the loop over command parts split on `&&`, `;`, `||` and `|`) with uvicorn, gunicorn, hypercorn, daphne, fastapi dev, fastapi run, python -m uvicorn, python3 -m uvicorn, python -m flask run and python3 -m flask run, matching only at the leading words of a command part; acceptance observes the public Validate function through a Go driver. (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-site-generator-dev-servers__validate.js; features/steps/init-refuse-site-generator-dev-servers__driver/main.go) (assumption: A scratch copy with the correct patch produced exactly the expected problems for the scenario inputs; the full Cucumber suite was not run by this session.) (source: request)
- Extend the pipe-aware leading-words matching of initLongRunning with uvicorn, gunicorn, hypercorn, daphne, fastapi dev, fastapi run, python -m uvicorn, python3 -m uvicorn, python -m flask run and python3 -m flask run; observe via the public Validate function through a Go driver. (decision: D1, round 1) (constraint: No option or setting is added) (constraint: Matching only at the leading words of a command part) (evidence: setup/init.go; setup/init_long_running_test.go; features/steps/init-refuse-site-generator-dev-servers__validate.js) (assumption: A scratch copy with the correct change produced the expected problems for the scenario inputs; the Cucumber suite was not run by this session.) (source: request)

## Source comparison
- Addressed: `uvicorn app:app --port 8000` as a check named `a` is refused with the check wording (scenario 1); controls.json holds a wrong implementation that omits bare `uvicorn`.
- Addressed: `gunicorn app.wsgi` and `fastapi dev main.py` as setup commands each get a setup-wording problem naming the command (scenario 2); the same scenario also refuses `fastapi run`, `daphne`, `python -m uvicorn`, `python -m flask run` and `python3 -m flask run`. controls.json holds wrong implementations that omit `gunicorn`, omit `fastapi dev`, or omit daphne, fastapi run and the flask module forms.
- Addressed: `cd api && hypercorn app:app` and `python3 -m uvicorn app:app` as fix commands each get a fix-wording problem, including the one behind `cd api &&` (scenario 3); controls.json holds wrong implementations that omit `hypercorn` or `python3 -m uvicorn`.
- Addressed: `pytest`, `python -m pytest`, `echo uvicorn app:app` and `pip show gunicorn` as checks produce no does-not-exit problem (scenario 4); controls.json holds a wrong implementation that refuses any command containing the word uvicorn or gunicorn.
- The request's added table cases in `/setup/init_long_running_test.go` map to the Tests lines below.
- The refusal text is asserted as the exact problems list because each proposal contains only the commands under test.

## Tests
- Refuse uvicorn, gunicorn, hypercorn, daphne, fastapi dev, fastapi run, python -m uvicorn, python3 -m uvicorn, python -m flask run and python3 -m flask run (including behind `cd api &&`) as check, setup and fix commands: add the commands to the refused tables of `TestInitValidateLongRunning` in `/setup/init_long_running_test.go` (unit)
- Accept pytest, python -m pytest, echo uvicorn app:app and pip show gunicorn as not long running: add them to the accepted list in `/setup/init_long_running_test.go` (regression)
- Refuse and accept through the public Validate function with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-asgi-and-wsgi-servers/observer-good.json",".kogen/intents/init-refuse-asgi-and-wsgi-servers/observer-bad.json","features/steps/init-refuse-asgi-and-wsgi-servers__driver/main.go"],"observers":["features/steps/init-refuse-asgi-and-wsgi-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-asgi-and-wsgi-servers__validate.js --observer .kogen/intents/init-refuse-asgi-and-wsgi-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-asgi-and-wsgi-servers__validate.js --observer .kogen/intents/init-refuse-asgi-and-wsgi-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
