Feature: Refuse more package-runner server commands in init proposals
  This feature checks that validation refuses never-exiting package-runner server commands with the existing diagnostics.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-more-package-runner-servers: the Validate driver is built

  Scenario: A proposed check named web whose command is pnpm run dev is refused by validation
    When init-refuse-more-package-runner-servers: Validate the proposal:
      """
      {"checks": [{"name": "web", "run": "pnpm run dev"}]}
      """
    Then init-refuse-more-package-runner-servers: problems equal:
      """
      ["check web (pnpm run dev) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed setup command of npm run start is refused by validation
    When init-refuse-more-package-runner-servers: Validate the proposal:
      """
      {"setup": ["npm run start"]}
      """
    Then init-refuse-more-package-runner-servers: problems equal:
      """
      ["setup command npm run start does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed fix command of yarn run dev is refused by validation
    When init-refuse-more-package-runner-servers: Validate the proposal:
      """
      {"fix": ["yarn run dev"]}
      """
    Then init-refuse-more-package-runner-servers: problems equal:
      """
      ["fix command yarn run dev does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal with the checks pnpm run build, yarn run test and npm run lint is accepted by validation
    When init-refuse-more-package-runner-servers: Validate the proposal:
      """
      {"checks": [{"name": "build", "run": "pnpm run build"}, {"name": "test", "run": "yarn run test"}, {"name": "lint", "run": "npm run lint"}]}
      """
    Then init-refuse-more-package-runner-servers: no problem contains "does not exit on its own"
