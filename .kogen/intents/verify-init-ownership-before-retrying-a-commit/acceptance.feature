Feature: Guard Init commit retry
  This feature binds retry commits to the output of the failed Init, rather than treating a valid local configuration as proof of ownership.

  Scenario: Hand-written config
    Given verify-init-ownership-before-retrying-a-commit: the Init command is compiled
    Then verify-init-ownership-before-retrying-a-commit: the hand-written config is refused without a commit
      """
      {"config":"# hand-edited, not produced by Init\nversion: 1\ncommands:\n  setup: []\n  fix: []\n  checks: []\nprotect: []\n","localReadme":"Unrelated local steps documentation\n","localIgnore":"local-build/\n","paths":[".gitignore",".kogen/project.yaml",".kogen/models.yaml","features/steps/README.md"]}
      """

  Scenario: Owned retry
    Given verify-init-ownership-before-retrying-a-commit: the Init command is compiled
    Then verify-init-ownership-before-retrying-a-commit: unchanged failed Init output is committed exactly
      """
      {"hookMessage":"hook says no","paths":[".gitignore",".kogen/project.yaml",".kogen/models.yaml","features/steps/README.md"]}
      """

  Scenario: Edited after failure
    Given verify-init-ownership-before-retrying-a-commit: the Init command is compiled
    Then verify-init-ownership-before-retrying-a-commit: changed failed Init output is refused without a commit
      """
      {"hookMessage":"hook says no","paths":[".gitignore",".kogen/project.yaml",".kogen/models.yaml","features/steps/README.md"],"edits":[{"path":".kogen/project.yaml","append":"# edited after failed Init\n"},{"path":".kogen/models.yaml","append":"# unrelated lineup edit\n"},{"path":".gitignore","append":"unrelated-local-build/\n"},{"path":"features/steps/README.md","append":"Unrelated local documentation\n"}]}
      """

  Scenario: Existing checks
    Given verify-init-ownership-before-retrying-a-commit: the Init command is compiled
    Then verify-init-ownership-before-retrying-a-commit: the configured check "format" passes
    And verify-init-ownership-before-retrying-a-commit: the configured check "compile" passes
    And verify-init-ownership-before-retrying-a-commit: the configured check "vet" passes
    And verify-init-ownership-before-retrying-a-commit: the configured check "go-test" passes
