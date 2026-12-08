# Refuse Init checks that start Python or PHP

Slug: init-refuse-python-and-php-dev-servers
Model: not applicable — literal command classification has no meaningful state
Acceptance:
- .kogen/intents/init-refuse-python-and-php-dev-servers/acceptance.feature
- features/steps/init-refuse-python-and-php-dev-servers__validate.js
- features/steps/init-refuse-python-and-php-dev-servers__driver/main.go

The long-running command detector `initLongRunning` in `setup/init.go` already refuses `flask run`, `rails server` and `python -m http.server`, but several other commands that block until killed pass validation. Init then runs them in its copy until the command timeout instead of refusing them.

After this change a command part is also long running when its leading words are `python3 -m http.server`, `python manage.py runserver`, `python3 manage.py runserver`, `php artisan serve` or `php -S`. This holds for setup, fix and check commands alike and for any part of a command joined with `&&`, `;`, `||` or a pipe (for example `cd public && php -S localhost:8000`), so the existing refusal `does not exit on its own (watch or server mode); use a command that runs once` is reported with the existing role-specific wording, the same problem already returned for `python -m http.server`. Other commands, including `python manage.py test`, `python3 manage.py test`, `php artisan test` and `php -l index.php`, are not refused by this rule. No option or setting is added and nothing is removed.

Implementation scope is `setup/init.go` (`initLongRunning`) and the table test in `setup/init_long_running_test.go`, where the new forms are added as refused cases and the near misses as accepted cases. Acceptance invokes the public `Validate` interface with proposals and never runs the proposed commands.

## Decisions
- Extend initLongRunning so a command part whose leading words are python3 -m http.server, python manage.py runserver, python3 manage.py runserver, php artisan serve or php -S is long running, for checks, setup and fix commands and every part split on &&, ;, || and pipe, reusing the existing refusal text. (decision: D1, round 1) (constraint: Match only the leading words of a command part, so python manage.py test, python3 manage.py test, php artisan test, php -l index.php and echo php -S stay allowed.) (constraint: Do not refuse every manage.py command, every php artisan command or every php command.) (constraint: Add no option, setting or environment variable.) (evidence: setup/init.go; setup/init_long_running_test.go) (assumption: The acceptance observes the public Validate function, not a full Init run with a model; the Init refusal text comes from Validate's problems. A scratch run in a clone showed the added go test cases pass with the correct patch.) (source: request)

## Source comparison
- Addressed: `python3 -m http.server 8000` is refused with the same problem text as `python -m http.server`; acceptance scenario 1 asserts both texts.
- Addressed: `python manage.py runserver` and `python3 manage.py runserver` are refused, while `python manage.py test` and `python3 manage.py test` are accepted (scenario 2); controls.json holds a wrong implementation that refuses every `manage.py` command and one that omits the `python3` spelling.
- Addressed: `php artisan serve` is refused and `php artisan test` accepted (scenario 3); a wrong implementation refusing every `php artisan` command is in controls.json.
- Addressed: `cd public && php -S localhost:8000` is refused and `php -l index.php` accepted (scenario 4); a wrong implementation refusing every `php` command is in controls.json.
- Addressed: the request's added cases in `setup/init_long_running_test.go` map to the Tests lines below.
- The refusal text is asserted as an element of the problems list, because unrelated problems may legitimately accompany it.
- No requested behavior or non-secret literal is omitted, conflicting or superseded.

## Tests
- Refuse python3 -m http.server, python and python3 manage.py runserver, php artisan serve, php -S and a php -S part behind `cd public &&` as check commands: add cases to the refused list of `TestInitValidateLongRunning` in `setup/init_long_running_test.go` (unit)
- Accept python manage.py test, python3 manage.py test, php artisan test and php -l index.php as not long running: add cases to the accepted list in `setup/init_long_running_test.go` (regression)
- Refuse and accept through the public Validate interface with the exact diagnostics: the four acceptance scenarios (scenario)

## Feasibility
- evidence: {"id":"validate-observer","kind":"observer","inputs":[".kogen/intents/init-refuse-python-and-php-dev-servers/observer-good.json",".kogen/intents/init-refuse-python-and-php-dev-servers/observer-bad.json","features/steps/init-refuse-python-and-php-dev-servers__driver/main.go"],"observers":["features/steps/init-refuse-python-and-php-dev-servers__validate.js"],"checks":[{"name":"good","command":"\"$KOGEN_NODE\" features/steps/init-refuse-python-and-php-dev-servers__validate.js --observer .kogen/intents/init-refuse-python-and-php-dev-servers/observer-good.json","exit":0,"output":"accepted\n"},{"name":"bad","command":"\"$KOGEN_NODE\" features/steps/init-refuse-python-and-php-dev-servers__validate.js --observer .kogen/intents/init-refuse-python-and-php-dev-servers/observer-bad.json","exit":1,"output":"rejected\n"}]}
