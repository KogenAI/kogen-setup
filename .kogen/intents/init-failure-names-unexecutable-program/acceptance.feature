Feature: Init names the program a verification command could not run when it exits with status 126
  This feature runs Init on a committed repository with a model proposal and reads the left-out line Init prints for a command that fails in the init copy.

  Scenario: A proposed check `./check.sh` whose committed file lacks the executable bit is left out with its reason naming the file
    When init-failure-names-unexecutable-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"script","run":"./check.sh"}],"protect":[]},"files":{"README.md":"x\n","check.sh":"#!/bin/sh\nexit 0\n"}}
      """
    Then init-failure-names-unexecutable-program: the left-out entry for "script" contains "failed with status 126"
    And init-failure-names-unexecutable-program: the left-out entry for "script" reads exactly "script (./check.sh) failed with status 126: ./check.sh could not be run (permission denied)"

  Scenario: A proposed setup command `./prepare.sh` on a non-executable committed file gets the same explanation
    When init-failure-names-unexecutable-program: Init runs with:
      """
      {"proposal":{"setup":["./prepare.sh"],"fix":[],"checks":[],"protect":[]},"files":{"README.md":"x\n","prepare.sh":"#!/bin/sh\nexit 0\n"}}
      """
    Then init-failure-names-unexecutable-program: the left-out entry for "setup-1" ends with "./prepare.sh could not be run (permission denied)"

  Scenario: A check that exits with status 126 on its own without any permission message is reported without a program claim
    When init-failure-names-unexecutable-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"c126","run":"sh -c 'exit 126'"}],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-unexecutable-program: the left-out entry for "c126" contains "failed with status 126"
    And init-failure-names-unexecutable-program: the left-out entry for "c126" does not claim that any program could not be run
    And init-failure-names-unexecutable-program: the left-out entry for "c126" reads exactly "c126 (sh -c 'exit 126') failed with status 126"

  Scenario: A check that prints `Permission denied` but exits with an ordinary status is reported plainly
    When init-failure-names-unexecutable-program: Init runs with:
      """
      {"proposal":{"setup":[],"fix":[],"checks":[{"name":"data","run":"sh -c 'echo ./data.txt: Permission denied && exit 1'"}],"protect":[]},"files":{"README.md":"x\n"}}
      """
    Then init-failure-names-unexecutable-program: the left-out entry for "data" reads exactly "data (sh -c 'echo ./data.txt: Permission denied && exit 1') failed with status 1"
