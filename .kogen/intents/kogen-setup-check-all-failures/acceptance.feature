Feature: make check reports every failing check in one run
  This feature makes make check keep going after a failing command and print one summary of every command, with the full output of each failed command above it.

  Scenario: All pass
    Given kogen-setup-check-all-failures: a scratch directory with the repository Makefile, its scripts folder and stub gofmt and go programs
    And kogen-setup-check-all-failures: the stub gofmt lists no files
    When kogen-setup-check-all-failures: I run make check in the scratch directory
    Then kogen-setup-check-all-failures: it exits zero
    And kogen-setup-check-all-failures: the summary block lists exactly:
      """
      PASS test -z "$(gofmt -l .)"
      PASS go build ./...
      PASS go vet ./...
      PASS GOFLAGS=-trimpath go test ./...
      """
    And kogen-setup-check-all-failures: the stub programs ran exactly:
      """
      gofmt -l .
      go build ./... GOFLAGS=
      go vet ./... GOFLAGS=
      go test ./... GOFLAGS=-trimpath
      """

  Scenario: Two failures shown together
    Given kogen-setup-check-all-failures: a scratch directory with the repository Makefile, its scripts folder and stub gofmt and go programs
    And kogen-setup-check-all-failures: the stub gofmt lists no files
    And kogen-setup-check-all-failures: the stub go fails on its vet and test subcommands
    When kogen-setup-check-all-failures: I run make check in the scratch directory
    Then kogen-setup-check-all-failures: it exits non-zero
    And kogen-setup-check-all-failures: under the line "== FAIL go vet ./..." and above the summary the output shows exactly:
      """
      vet-out
      vet-err
      vet-end
      """
    And kogen-setup-check-all-failures: under the line "== FAIL GOFLAGS=-trimpath go test ./..." and above the summary the output shows exactly:
      """
      test-out
      test-err
      test-end
      """
    And kogen-setup-check-all-failures: the summary block lists exactly:
      """
      PASS test -z "$(gofmt -l .)"
      PASS go build ./...
      FAIL go vet ./...
      FAIL GOFLAGS=-trimpath go test ./...
      """
    And kogen-setup-check-all-failures: the stub programs ran exactly:
      """
      gofmt -l .
      go build ./... GOFLAGS=
      go vet ./... GOFLAGS=
      go test ./... GOFLAGS=-trimpath
      """

  Scenario: Later commands still run
    Given kogen-setup-check-all-failures: a scratch directory with the repository Makefile, its scripts folder and stub gofmt and go programs
    And kogen-setup-check-all-failures: the stub gofmt lists an unformatted file
    When kogen-setup-check-all-failures: I run make check in the scratch directory
    Then kogen-setup-check-all-failures: it exits non-zero
    And kogen-setup-check-all-failures: the summary block lists exactly:
      """
      FAIL test -z "$(gofmt -l .)"
      PASS go build ./...
      PASS go vet ./...
      PASS GOFLAGS=-trimpath go test ./...
      """
    And kogen-setup-check-all-failures: the stub programs ran exactly:
      """
      gofmt -l .
      go build ./... GOFLAGS=
      go vet ./... GOFLAGS=
      go test ./... GOFLAGS=-trimpath
      """
