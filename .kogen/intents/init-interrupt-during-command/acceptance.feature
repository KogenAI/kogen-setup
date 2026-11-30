Feature: Interrupting Init while a project command runs
  This feature checks the contract test that interrupts Init after a verification command has started. The test must pass on the real Init and must fail on each plausible wrong Init.

  Scenario: The contract test passes on the unchanged production code and covers the running command
    When init-interrupt-during-command: the Init interrupt contract test runs against the unchanged production code
    Then init-interrupt-during-command: the test passes and at least 5 interrupt cases ran

  Scenario: Production code and its signal and timeout behavior are left unchanged
    Then init-interrupt-during-command: no path other than contract/exit_test.go differs from HEAD in production or test code

  Scenario: An interrupt that arrives before a verification command starts is not enough
    When init-interrupt-during-command: the Init interrupt contract test runs against production code that is interrupted before a verification command starts
    Then init-interrupt-during-command: a case other than the four existing ones fails

  Scenario: A numeric exit code without the typed interrupt error is rejected
    When init-interrupt-during-command: the Init interrupt contract test runs against production code that reports the interrupt as a plain numeric exit
    Then init-interrupt-during-command: a case other than the four existing ones fails

  Scenario: A staged change left by an interrupted run is rejected
    When init-interrupt-during-command: the Init interrupt contract test runs against production code that stages a file when the interrupt arrives
    Then init-interrupt-during-command: a case other than the four existing ones fails

  Scenario: A configuration committed by an interrupted run is rejected
    When init-interrupt-during-command: the Init interrupt contract test runs against production code that commits a configuration when the interrupt arrives
    Then init-interrupt-during-command: a case other than the four existing ones fails
