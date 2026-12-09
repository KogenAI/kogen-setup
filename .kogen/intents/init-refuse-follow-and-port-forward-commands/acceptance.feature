Feature: Refuse log-following and port-forwarding commands in init proposals
  This feature checks that validation refuses never-exiting log follow, port forward and watch commands with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-follow-and-port-forward-commands: the Validate driver is built

  Scenario: Validate is given one check named `a` whose command is `kubectl port-forward svc/db 5432:5432`. The proposal is refused for that check
    When init-refuse-follow-and-port-forward-commands: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "kubectl port-forward svc/db 5432:5432"}]}
      """
    Then init-refuse-follow-and-port-forward-commands: problems equal:
      """
      ["check a (kubectl port-forward svc/db 5432:5432) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Validate is given a setup list with `docker logs --follow web` and a second proposal whose setup list is `journalctl -u app -f`. Both are refused as setup commands
    When init-refuse-follow-and-port-forward-commands: Validate the proposal:
      """
      {"setup": ["docker logs --follow web"]}
      """
    Then init-refuse-follow-and-port-forward-commands: problems equal:
      """
      ["setup command docker logs --follow web does not exit on its own (watch or server mode); use a command that runs once"]
      """
    When init-refuse-follow-and-port-forward-commands: Validate the proposal:
      """
      {"setup": ["journalctl -u app -f"]}
      """
    Then init-refuse-follow-and-port-forward-commands: problems equal:
      """
      ["setup command journalctl -u app -f does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Validate is given a fix list with `cd ops && kubectl logs -f web` and `watch ls`. Both are refused as fix commands, including the one behind a joiner
    When init-refuse-follow-and-port-forward-commands: Validate the proposal:
      """
      {"fix": ["cd ops && kubectl logs -f web", "watch ls"]}
      """
    Then init-refuse-follow-and-port-forward-commands: problems equal:
      """
      ["fix command cd ops && kubectl logs -f web does not exit on its own (watch or server mode); use a command that runs once", "fix command watch ls does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: Validate is given checks named by letter with the commands `kubectl get pods`, `kubectl logs web`, `docker logs web`, `journalctl -n 5` and `echo watch`. One-shot log and status commands stay accepted
    When init-refuse-follow-and-port-forward-commands: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "kubectl get pods"}, {"name": "b", "run": "kubectl logs web"}, {"name": "c", "run": "docker logs web"}, {"name": "d", "run": "journalctl -n 5"}, {"name": "e", "run": "echo watch"}]}
      """
    Then init-refuse-follow-and-port-forward-commands: no problem contains "does not exit on its own"
