Feature: Recognize commands that execute replay drivers
  This feature distinguishes execution of a tracked replay driver beside a model
  from printing its path or mentioning it in a comment.

  Background:
    Given recognize-commands-that-execute-replay-drivers: the Init fixture driver is compiled

  Scenario: Printed path. A package.json script or Makefile recipe that only echoes a replay driver's path is not registered as a replay check
    When recognize-commands-that-execute-replay-drivers: Init runs for these declared commands:
      | source       | command                                                       |
      | package.json | echo tests/replay/run.sh                                       |
      | Makefile     | echo tests/replay/run.sh                                       |
      | package.json | printf '%s\\n' tests/replay/run.sh                              |
      | Makefile     | printf '%s\\n' tests/replay/run.sh                              |
      | package.json | # sh tests/replay/run.sh                                       |
      | Makefile     | # sh tests/replay/run.sh                                       |
      | package.json | echo 'starting; sh tests/replay/run.sh'                         |
      | Makefile     | printf '%s\\n' 'starting && sh tests/replay/run.sh'              |
      | package.json | echo starting # sh tests/replay/run.sh                         |
      | Makefile     | echo starting # sh tests/replay/run.sh                         |
    Then recognize-commands-that-execute-replay-drivers: replay registration is "absent" for every declared command

  Scenario: Direct invocation. A package.json script or Makefile recipe that runs a replay driver is registered as a replay check
    When recognize-commands-that-execute-replay-drivers: Init runs for these declared commands:
      | source       | command                     |
      | package.json | tests/replay/run.sh          |
      | Makefile     | tests/replay/run.sh          |
      | package.json | sh tests/replay/run.sh       |
      | Makefile     | sh tests/replay/run.sh       |
      | package.json | sh 'tests/replay/run.sh'     |
      | Makefile     | @sh tests/replay/run.sh      |
    Then recognize-commands-that-execute-replay-drivers: replay registration is "present" for every declared command

  Scenario: Mixed command. A command that prints the path and then runs the driver is still registered
    When recognize-commands-that-execute-replay-drivers: Init runs for these declared commands:
      | source       | command                                                               |
      | Makefile     | echo starting tests/replay/run.sh && sh tests/replay/run.sh             |
      | package.json | echo starting tests/replay/run.sh && sh tests/replay/run.sh             |
      | Makefile     | printf '%s\\n' tests/replay/run.sh; tests/replay/run.sh                   |
      | package.json | printf '%s\\n' tests/replay/run.sh; tests/replay/run.sh                   |
      | Makefile     | echo tests/replay/run.sh\nsh tests/replay/run.sh                        |
      | package.json | echo tests/replay/run.sh\nsh tests/replay/run.sh                        |
    Then recognize-commands-that-execute-replay-drivers: replay registration is "present" for every declared command
