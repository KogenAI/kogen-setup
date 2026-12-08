Feature: Init names a missing program when a verification command exits with status 127
  This feature runs Init on a committed repository with a model proposal and reads the left-out line Init prints for a command that fails in the init copy.

  Scenario: A proposed check whose command is `definitely-missing-tool --version` runs in the init copy
    When init-failure-names-missing-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"missing","run":"definitely-missing-tool --version"}],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-missing-program: the left-out entry for "missing" contains "failed with status 127"
    And init-failure-names-missing-program: the left-out entry for "missing" states that "definitely-missing-tool" was not found on this machine

  Scenario: A proposed setup command that runs `definitely-missing-tool` and fails the same way
    When init-failure-names-missing-program: Init runs with:
      """
      {"proposal":{"setup":["definitely-missing-tool"],"fix":[],"checks":[],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-missing-program: the left-out entry for "setup-1" states that "definitely-missing-tool" was not found on this machine

  Scenario: A proposed check whose command is `sh -c 'exit 127'` exits with status 127 but prints no "not found" message
    When init-failure-names-missing-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"c127","run":"sh -c 'exit 127'"}],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-missing-program: the left-out entry for "c127" contains "failed with status 127"
    And init-failure-names-missing-program: the left-out entry for "c127" does not claim that any program was not found

  Scenario: A proposed check whose command is `sh -c 'exit 1'`
    When init-failure-names-missing-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"c1","run":"sh -c 'exit 1'"}],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-missing-program: the left-out entry for "c1" reads exactly "c1 (sh -c 'exit 1') failed with status 1"
