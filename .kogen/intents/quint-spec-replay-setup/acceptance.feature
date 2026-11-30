Feature: Init discovers and qualifies maintained spec checks
  This feature runs the real Init on small native fixtures with the model route stubbed: a fresh repository and an established initialized repository. The fresh fixture has a spec directory with prose, Gherkin, its bindings and a Quint model, plus a native replay command and an ordinary test command. The fixture names that continue with a suffix (no-replay, no-quint-tool, bad-replay) are the same fresh fixture run with one controlled variation. The established fixture declares its replay command under a different project-defined name than the fresh fixture does. The marker $REPLAY in an expectation stands for the replay command the fixture itself declares. A configured Quint check is recognized by its command naming the model path spec/model.qnt; its exact form is left to implementation.

  Background:
    Given quint-spec-replay-setup: the Init driver is built against the real setup package

  Scenario: A fresh repository's spec checks are discovered, verified and configured in place
    When quint-spec-replay-setup: Init runs on the "fresh" fixture
    Then quint-spec-replay-setup: the Init results match:
      """
      {"exit":0,"requests":1,"stepsDir":"spec/steps","checkRuns":[["npm run test"],["$REPLAY"],["spec/model.qnt"]],"stdoutContains":["spec/README.md","spec/behavior.feature","spec/steps","spec/model.qnt","$REPLAY"],"preserved":true,"absent":["features","features/steps/README.md"],"commitFiles":[".gitignore",".kogen/models.yaml",".kogen/project.yaml"],"headUnchanged":false,"statusClean":true}
      """

  Scenario: A missing replay command leaves no replay check and the spec is not reported qualified
    When quint-spec-replay-setup: Init runs on the "fresh-no-replay" fixture
    Then quint-spec-replay-setup: the Init results match:
      """
      {"exit":0,"requests":1,"stepsDir":"spec/steps","checkRuns":[["npm run test"],["spec/model.qnt"]],"noCheckRunWith":["replay"],"stdoutContains":["spec/model.qnt"],"noQualified":true,"preserved":true,"absent":["features"],"statusClean":true}
      """

  Scenario: An unavailable Quint tool leaves no typecheck and the spec is not reported qualified
    When quint-spec-replay-setup: Init runs on the "fresh-no-quint-tool" fixture
    Then quint-spec-replay-setup: the Init results match:
      """
      {"exit":0,"requests":1,"stepsDir":"spec/steps","checkRuns":[["npm run test"],["$REPLAY"]],"noCheckRunWith":["spec/model.qnt"],"stdoutContains":["spec/model.qnt"],"noQualified":true,"preserved":true,"absent":["features"],"statusClean":true}
      """

  Scenario: An incorrect replay is left out and the spec is not reported qualified
    When quint-spec-replay-setup: Init runs on the "fresh-bad-replay" fixture
    Then quint-spec-replay-setup: the Init results match:
      """
      {"exit":0,"requests":1,"stepsDir":"spec/steps","checkRuns":[["npm run test"],["spec/model.qnt"]],"noCheckRunWith":["$REPLAY"],"stdoutContains":["spec/model.qnt","$REPLAY"],"noQualified":true,"preserved":true,"absent":["features"],"statusClean":true}
      """

  Scenario: An established repository is reported on without writes and keeps its layout
    When quint-spec-replay-setup: Init runs on the "established" fixture
    Then quint-spec-replay-setup: the Init results match:
      """
      {"exit":0,"requests":0,"stepsDir":"spec/steps","checkRuns":[["npm run test"]],"noCheckRunWith":["$REPLAY","spec/model.qnt"],"stdoutContains":["already initialized"],"lines":[["configured","spec/model.qnt"],["configured","$REPLAY"]],"preserved":true,"absent":["features"],"headUnchanged":true,"statusClean":true}
      """
