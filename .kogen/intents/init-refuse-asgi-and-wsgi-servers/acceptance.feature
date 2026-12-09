Feature: Refuse ASGI and WSGI servers in init proposals
  This feature checks that validation refuses never-exiting Python application server commands with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-asgi-and-wsgi-servers: the Validate driver is built

  Scenario: A check named `a` whose command is `uvicorn app:app --port 8000` is refused
    When init-refuse-asgi-and-wsgi-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "uvicorn app:app --port 8000"}]}
      """
    Then init-refuse-asgi-and-wsgi-servers: problems equal:
      """
      ["check a (uvicorn app:app --port 8000) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Setup commands `gunicorn app.wsgi` and `fastapi dev main.py` are each refused
    When init-refuse-asgi-and-wsgi-servers: Validate the proposal:
      """
      {"setup": ["gunicorn app.wsgi", "fastapi dev main.py"]}
      """
    Then init-refuse-asgi-and-wsgi-servers: problems equal:
      """
      ["setup command gunicorn app.wsgi does not exit on its own (watch or server mode); use a command that runs once", "setup command fastapi dev main.py does not exit on its own (watch or server mode); use a command that runs once"]
      """
    When init-refuse-asgi-and-wsgi-servers: Validate the proposal:
      """
      {"setup": ["fastapi run main.py", "daphne app.asgi:application", "python -m uvicorn app:app", "python -m flask run", "python3 -m flask run"]}
      """
    Then init-refuse-asgi-and-wsgi-servers: problems equal:
      """
      ["setup command fastapi run main.py does not exit on its own (watch or server mode); use a command that runs once", "setup command daphne app.asgi:application does not exit on its own (watch or server mode); use a command that runs once", "setup command python -m uvicorn app:app does not exit on its own (watch or server mode); use a command that runs once", "setup command python -m flask run does not exit on its own (watch or server mode); use a command that runs once", "setup command python3 -m flask run does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Fix commands `cd api && hypercorn app:app` and `python3 -m uvicorn app:app` are refused even behind a leading directory change
    When init-refuse-asgi-and-wsgi-servers: Validate the proposal:
      """
      {"fix": ["cd api && hypercorn app:app", "python3 -m uvicorn app:app"]}
      """
    Then init-refuse-asgi-and-wsgi-servers: problems equal:
      """
      ["fix command cd api && hypercorn app:app does not exit on its own (watch or server mode); use a command that runs once", "fix command python3 -m uvicorn app:app does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Checks named `b`, `c`, `d` and `e` with commands `pytest`, `python -m pytest`, `echo uvicorn app:app` and `pip show gunicorn` are proposed
    When init-refuse-asgi-and-wsgi-servers: Validate the proposal:
      """
      {"checks": [{"name": "b", "run": "pytest"}, {"name": "c", "run": "python -m pytest"}, {"name": "d", "run": "echo uvicorn app:app"}, {"name": "e", "run": "pip show gunicorn"}]}
      """
    Then init-refuse-asgi-and-wsgi-servers: no problem contains "does not exit on its own"
