Feature: Restore export-ignored inputs in the verification copy
  This feature covers how init prepares the copy of the committed tree on which it verifies the project's commands.

  Scenario: Export-ignored input
    Given restore-committed-verification-inputs: the kogen-setup checkout
    When restore-committed-verification-inputs: init runs on a repository whose tracked export-ignored files have uncommitted edits
    Then restore-committed-verification-inputs: init keeps the check that reads the committed bytes of every edited export-ignored file
    And restore-committed-verification-inputs: the uncommitted edits are still in the working tree

  Scenario: Existing checks
    Given restore-committed-verification-inputs: the kogen-setup checkout
    Then restore-committed-verification-inputs: gofmt lists no file
    And restore-committed-verification-inputs: go build passes
    And restore-committed-verification-inputs: go vet passes
    And restore-committed-verification-inputs: the existing tests of the committed copy pass
