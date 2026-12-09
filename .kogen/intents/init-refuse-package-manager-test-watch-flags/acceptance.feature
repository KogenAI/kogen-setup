Feature: Refuse package-manager test watch flags in init proposals
  This feature checks that validation refuses never-exiting package-manager test commands that pass a watch flag, with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-package-manager-test-watch-flags: the Validate driver is built

  Scenario: A proposal whose check named `unit` runs `npm test -- --watch` is refused by the public Validate function in setup/init.go
    When init-refuse-package-manager-test-watch-flags: Validate the proposal:
      """
      {"checks": [{"name": "unit", "run": "npm test -- --watch"}]}
      """
    Then init-refuse-package-manager-test-watch-flags: problems equal:
      """
      ["check unit (npm test -- --watch) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal whose setup command is `yarn run test --watchAll` is rejected in the same way
    When init-refuse-package-manager-test-watch-flags: Validate the proposal:
      """
      {"setup": ["yarn run test --watchAll"]}
      """
    Then init-refuse-package-manager-test-watch-flags: problems equal:
      """
      ["setup command yarn run test --watchAll does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal whose fix command is `pnpm test --coverage --watch` or `bun test --watch` is refused
    When init-refuse-package-manager-test-watch-flags: Validate the proposal:
      """
      {"fix": ["pnpm test --coverage --watch", "bun test --watch"]}
      """
    Then init-refuse-package-manager-test-watch-flags: problems include "fix command pnpm test --coverage --watch does not exit on its own (watch or server mode); use a command that runs once"
    And init-refuse-package-manager-test-watch-flags: problems include "fix command bun test --watch does not exit on its own (watch or server mode); use a command that runs once"

  Scenario: Proposals whose commands are `npm test -- --coverage`, `npm test -w pkg`, `yarn test`, `echo npm test --watch` and `cat | pnpm test --watch` are checked together
    When init-refuse-package-manager-test-watch-flags: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "npm test -- --coverage"}, {"name": "b", "run": "npm test -w pkg"}, {"name": "c", "run": "yarn test"}, {"name": "d", "run": "echo npm test --watch"}, {"name": "e", "run": "cat | pnpm test --watch"}]}
      """
    Then init-refuse-package-manager-test-watch-flags: no problem contains "does not exit on its own"
