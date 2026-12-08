Feature: Refuse framework dev servers in init proposals
  This feature checks that validation refuses never-exiting framework dev server commands with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-framework-dev-servers: the Validate driver is built

  Scenario: A Next.js dev server check is refused. Validate is given one check named `a` whose command is `next dev`
    When init-refuse-framework-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "next dev"}]}
      """
    Then init-refuse-framework-dev-servers: problems equal:
      """
      ["check a (next dev) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Angular and webpack serve setup commands are refused. Validate is given a setup list with `ng serve` and a second proposal with `webpack serve --mode development`
    When init-refuse-framework-dev-servers: Validate the proposal:
      """
      {"setup": ["ng serve"]}
      """
    Then init-refuse-framework-dev-servers: problems equal:
      """
      ["setup command ng serve does not exit on its own (watch or server mode); use a command that runs once"]
      """
    When init-refuse-framework-dev-servers: Validate the proposal:
      """
      {"setup": ["webpack serve --mode development"]}
      """
    Then init-refuse-framework-dev-servers: problems equal:
      """
      ["setup command webpack serve --mode development does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Vite serving fix commands are refused behind a joiner. Validate is given a fix list with `cd web && vite preview` and `vite dev`
    When init-refuse-framework-dev-servers: Validate the proposal:
      """
      {"fix": ["cd web && vite preview", "vite dev"]}
      """
    Then init-refuse-framework-dev-servers: problems equal:
      """
      ["fix command cd web && vite preview does not exit on its own (watch or server mode); use a command that runs once", "fix command vite dev does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: One-shot build and test checks stay accepted. Validate is given checks named by letter with the commands `next build`, `ng test`, `vite build`, `webpack --mode production` and `echo next dev`
    When init-refuse-framework-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "next build"}, {"name": "b", "run": "ng test"}, {"name": "c", "run": "vite build"}, {"name": "d", "run": "webpack --mode production"}, {"name": "e", "run": "echo next dev"}]}
      """
    Then init-refuse-framework-dev-servers: no problem contains "does not exit on its own"
