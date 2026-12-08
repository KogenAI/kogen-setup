Feature: Refuse Python and PHP development servers in init proposals
  This feature checks that validation refuses proposed commands that start Python or PHP development servers, with the existing watch-or-server diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-python-and-php-dev-servers: the Validate driver is built

  Scenario: A proposed check `python3 -m http.server 8000` is refused by Init validation
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "python -m http.server 8000"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (python -m http.server 8000) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "python3 -m http.server 8000"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (python3 -m http.server 8000) does not exit on its own (watch or server mode); use a command that runs once"
      """

  Scenario: A proposed check `python manage.py runserver` is refused by Init validation, and so is the same command with `python3`
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "python manage.py runserver"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (python manage.py runserver) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "python3 manage.py runserver"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (python3 manage.py runserver) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "python manage.py test"}, {"name": "b", "run": "python3 manage.py test"}]}
      """
    Then init-refuse-python-and-php-dev-servers: no problem contains "does not exit on its own"

  Scenario: A proposed check `php artisan serve` is refused by Init validation
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "php artisan serve"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (php artisan serve) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "php artisan test"}]}
      """
    Then init-refuse-python-and-php-dev-servers: no problem contains "does not exit on its own"

  Scenario: A proposed check `php -S localhost:8000` that follows `cd public &&` is refused by Init validation
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "cd public && php -S localhost:8000"}]}
      """
    Then init-refuse-python-and-php-dev-servers: problems include:
      """
      "check a (cd public && php -S localhost:8000) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-python-and-php-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "php -l index.php"}]}
      """
    Then init-refuse-python-and-php-dev-servers: no problem contains "does not exit on its own"
