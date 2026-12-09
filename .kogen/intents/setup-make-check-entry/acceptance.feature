Feature: One make check entry point
  This feature adds a Makefile check target that runs the repository's checks in order and stops at the first failure with that command's exit code.

  Scenario: `make check` runs the listed checks in order
    When setup-make-check-entry: I run make -n check at the repository root
    Then setup-make-check-entry: the printed commands are, in order:
      """
      test -z "$(gofmt -l .)"
      go build ./...
      go vet ./...
      GOFLAGS=-trimpath go test ./...
      """

  Scenario: It stops at the first failure
    Given setup-make-check-entry: a scratch directory with stub gofmt and go programs
    And setup-make-check-entry: the stub gofmt lists an unformatted file
    When setup-make-check-entry: I run make check in the scratch directory
    Then setup-make-check-entry: make exits non-zero reporting exit code 1 of the failing command, having run the stub programs exactly as follows:
      """
      gofmt -l .
      """
    Given setup-make-check-entry: the stub gofmt lists no files
    And setup-make-check-entry: the stub go fails with exit code 7 on its vet subcommand
    When setup-make-check-entry: I run make check in the scratch directory
    Then setup-make-check-entry: make exits non-zero reporting exit code 7 of the failing command, having run the stub programs exactly as follows:
      """
      gofmt -l .
      go build ./...
      go vet ./...
      """

  Scenario: The README names it
    Then setup-make-check-entry: the README tells the reader to run make check before finishing a change

  Scenario: Nothing else changes
    Then setup-make-check-entry: the project configuration file is byte-for-byte the base commit version
    And setup-make-check-entry: no tracked file other than Makefile and README.md differs from the base commit
    And setup-make-check-entry: the repository root has a Makefile
