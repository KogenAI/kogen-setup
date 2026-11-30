Feature: Init refuses route selection on nonterminal input without side effects
  This feature checks the contract test for Init's refusal to choose among several routes when standard input is not a terminal. The test must pass on the real Init and must fail on each plausible wrong Init.

  Scenario: The contract tests pass on the unchanged production code and include the new regression test
    When init-route-refusal-no-writes: the contract tests run against the unchanged production code
    Then init-route-refusal-no-writes: the suite passes and a test that the HEAD suite lacks ran and passed

  Scenario: Only the contract test file changes
    Then init-route-refusal-no-writes: only contract/exit_test.go differs from HEAD in production or test code

  Scenario: An Init that leaves an untracked file before refusing is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that leaves an untracked file behind before refusing
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails

  Scenario: An Init that writes the configuration before refusing is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that writes the configuration before refusing
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails

  Scenario: An Init that commits before refusing is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that commits a file before refusing
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails

  Scenario: An Init that sends a model request before refusing is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that sends a model request before refusing
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails

  Scenario: An Init that refuses without naming the available routes is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that refuses without naming the available routes
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails

  Scenario: An Init that refuses with another class and exit is rejected
    When init-route-refusal-no-writes: the contract tests run against Init that refuses with another class and exit
    Then init-route-refusal-no-writes: a test that the HEAD suite lacks fails
