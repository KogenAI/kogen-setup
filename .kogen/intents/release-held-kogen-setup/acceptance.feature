Feature: Release-held kogen-setup accepts the files a Kogen consumer hand-writes
  This feature keeps kogen-setup's Init usable by its consumer kogen while the failed-Init recovery guard stays in force.

  Scenario: Hand-written Kogen configuration files are committed
    Given release-held-kogen-setup: the Init command is compiled
    Then release-held-kogen-setup: hand-written Kogen files are committed in one commit and a second run reports them initialized
      """
      {"config":"version: 1\ncommands:\n  setup: []\n  fix: []\n  checks:\n    - name: test\n      run: 'true'\n  acceptance:\n    run: 'true'\n    steps_dir: features/steps\nprotect: []\n","models":"models:\n  shape:\n    model: gpt-6.1-sol\n    effort: high\n  build:\n    model: gpt-6.1-sol\n    effort: medium\n  review:\n    model: gpt-6.1-terra\n    effort: medium\n","subject":"Add Kogen configuration","paths":[".kogen/models.yaml",".kogen/project.yaml"]}
      """

  Scenario: Hand-written files with unrelated local edits are refused
    Given release-held-kogen-setup: the Init command is compiled
    Then release-held-kogen-setup: hand-written Kogen files with unrelated local edits are refused without a commit
      """
      {"config":"version: 1\ncommands:\n  setup: []\n  fix: []\n  checks:\n    - name: test\n      run: 'true'\n  acceptance:\n    run: 'true'\n    steps_dir: features/steps\nprotect: []\n","models":"models:\n  shape:\n    model: gpt-6.1-sol\n    effort: high\n  build:\n    model: gpt-6.1-sol\n    effort: medium\n  review:\n    model: gpt-6.1-terra\n    effort: medium\n","localReadme":"Unrelated local steps documentation\n","localIgnore":"local-build/\n","paths":[".gitignore",".kogen/project.yaml",".kogen/models.yaml","features/steps/README.md"]}
      """

  Scenario: Failed-Init recovery guard is kept
    Then release-held-kogen-setup: the existing failed-Init recovery tests pass
