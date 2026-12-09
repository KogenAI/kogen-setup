Feature: Refuse package-manager watch scripts in init proposals
  This feature checks that validation refuses never-exiting package-manager watch scripts with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-package-manager-watch-scripts: the Validate driver is built

  Scenario: A proposed check named watch whose command is npm run test:watch is refused by validation
    When init-refuse-package-manager-watch-scripts: Validate the proposal:
      """
      {"checks": [{"name": "watch", "run": "npm run test:watch"}]}
      """
    Then init-refuse-package-manager-watch-scripts: problems equal:
      """
      ["check watch (npm run test:watch) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed setup command of yarn watch is refused by validation
    When init-refuse-package-manager-watch-scripts: Validate the proposal:
      """
      {"setup": ["yarn watch"]}
      """
    Then init-refuse-package-manager-watch-scripts: problems equal:
      """
      ["setup command yarn watch does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed fix command of pnpm run watch is refused by validation
    When init-refuse-package-manager-watch-scripts: Validate the proposal:
      """
      {"fix": ["pnpm run watch"]}
      """
    Then init-refuse-package-manager-watch-scripts: problems equal:
      """
      ["fix command pnpm run watch does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal with the checks pnpm run build, yarn test and npm run lint is accepted by validation
    When init-refuse-package-manager-watch-scripts: Validate the proposal:
      """
      {"checks": [{"name": "build", "run": "pnpm run build"}, {"name": "tests", "run": "yarn test"}, {"name": "lint", "run": "npm run lint"}]}
      """
    Then init-refuse-package-manager-watch-scripts: no problem contains "does not exit on its own"
