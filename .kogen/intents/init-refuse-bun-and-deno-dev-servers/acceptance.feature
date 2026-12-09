Feature: Refuse bun and deno dev servers in init proposals
  This feature checks that validation refuses never-exiting bun and deno server commands with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-bun-and-deno-dev-servers: the Validate driver is built

  Scenario: A proposed check named web whose command is bun run dev is refused by validation
    When init-refuse-bun-and-deno-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "web", "run": "bun run dev"}]}
      """
    Then init-refuse-bun-and-deno-dev-servers: problems equal:
      """
      ["check web (bun run dev) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed setup command of deno task start is refused by validation
    When init-refuse-bun-and-deno-dev-servers: Validate the proposal:
      """
      {"setup": ["deno task start"]}
      """
    Then init-refuse-bun-and-deno-dev-servers: problems equal:
      """
      ["setup command deno task start does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposed fix command of bun dev is refused by validation
    When init-refuse-bun-and-deno-dev-servers: Validate the proposal:
      """
      {"fix": ["bun dev"]}
      """
    Then init-refuse-bun-and-deno-dev-servers: problems equal:
      """
      ["fix command bun dev does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Proposed checks named build, tests and echoed whose commands are bun run build, deno task test and echo bun run dev are accepted by this rule
    When init-refuse-bun-and-deno-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "build", "run": "bun run build"}, {"name": "tests", "run": "deno task test"}, {"name": "echoed", "run": "echo bun run dev"}]}
      """
    Then init-refuse-bun-and-deno-dev-servers: no problem contains "does not exit on its own"
