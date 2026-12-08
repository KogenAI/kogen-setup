Feature: Refuse dedicated file-watcher programs in init proposals
  This feature checks that validation refuses programs that only watch files and never exit, with the existing watch-or-server diagnostics.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-dedicated-watcher-programs: the Validate driver is built

  Scenario: A check named lint proposed as `nodemon --exec "npm test"` is refused
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"checks": [{"name": "lint", "run": "nodemon --exec \"npm test\""}]}
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "check lint (nodemon --exec \"npm test\") does not exit on its own (watch or server mode); use a command that runs once"
      """

  Scenario: A check named unit proposed as `cargo watch -x test` is refused
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"checks": [{"name": "unit", "run": "cargo watch -x test"}]}
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "check unit (cargo watch -x test) does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"checks": [{"name": "unit", "run": "cargo test"}]}
      """
    Then init-refuse-dedicated-watcher-programs: no problem contains "does not exit on its own"

  Scenario: A setup command `echo ready && npx vitest watch` is refused when the watcher follows another part
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"setup": ["echo ready && npx vitest watch"]}
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "setup command echo ready && npx vitest watch does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"setup": ["npx vitest run"]}
      """
    Then init-refuse-dedicated-watcher-programs: no problem contains "does not exit on its own"

  Scenario: A fix command `watchexec -e go -- go test` is refused
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"fix": ["watchexec -e go -- go test"]}
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "fix command watchexec -e go -- go test does not exit on its own (watch or server mode); use a command that runs once"
      """
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"fix": ["echo watchexec"]}
      """
    Then init-refuse-dedicated-watcher-programs: no problem contains "does not exit on its own"

  Scenario: A check named tests proposed as `ptw` is refused, and so is a plain `vitest watch`
    When init-refuse-dedicated-watcher-programs: Validate the proposal:
      """
      {"checks": [{"name": "tests", "run": "ptw"}, {"name": "ui", "run": "vitest watch"}]}
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "check tests (ptw) does not exit on its own (watch or server mode); use a command that runs once"
      """
    Then init-refuse-dedicated-watcher-programs: problems include:
      """
      "check ui (vitest watch) does not exit on its own (watch or server mode); use a command that runs once"
      """
