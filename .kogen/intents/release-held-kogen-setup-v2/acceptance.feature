Feature: Init commits the setup files a failed init commit left behind
  This feature runs the standalone setup command on temporary Git repositories that hold hand-written setup files left uncommitted.

  Scenario: The three setup files are committed without a failed-Init recovery record
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .kogen/models.yaml, .gitignore"
    And release-held-kogen-setup-v2: the file "other.txt" is staged but not part of setup
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init succeeds with exit 0
    And release-held-kogen-setup-v2: exactly one commit was added and it changes exactly ".gitignore, .kogen/models.yaml, .kogen/project.yaml"
    And release-held-kogen-setup-v2: the committed and working files are byte for byte the files that were left behind
    And release-held-kogen-setup-v2: the staged file "other.txt" is still staged and was not committed

  Scenario: A subset of the setup files is committed without a failed-Init recovery record
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the committed hand-written files ".kogen/models.yaml"
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .gitignore"
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init succeeds with exit 0
    And release-held-kogen-setup-v2: exactly one commit was added and it changes exactly ".gitignore, .kogen/project.yaml"
    And release-held-kogen-setup-v2: the committed and working files are byte for byte the files that were left behind

  Scenario: A symlinked .gitignore is refused without a failed-Init recovery record
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .kogen/models.yaml"
    And release-held-kogen-setup-v2: the uncommitted file ".gitignore" is a symlink to an outside file
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init is refused with exit 5 and the error "environment/symlink_target"
    And release-held-kogen-setup-v2: no commit was made and the repository state is unchanged
    And release-held-kogen-setup-v2: the symlink and its outside file are unchanged

  Scenario: A .gitignore edited after the failed-Init recovery record is refused
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .kogen/models.yaml, .gitignore"
    And release-held-kogen-setup-v2: a failed-Init recovery record of the current contents of ".kogen/project.yaml, .kogen/models.yaml, .gitignore"
    And release-held-kogen-setup-v2: the file ".gitignore" is then edited after the recovery record
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init is refused with exit 5 and the error "environment/init_recovery_mismatch"
    And release-held-kogen-setup-v2: no commit was made and the repository state is unchanged

  Scenario: A .gitignore the failed-Init recovery record does not list is refused
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .kogen/models.yaml, .gitignore"
    And release-held-kogen-setup-v2: a failed-Init recovery record of the current contents of ".kogen/project.yaml, .kogen/models.yaml"
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init is refused with exit 5 and the error "environment/init_recovery_mismatch"
    And release-held-kogen-setup-v2: no commit was made and the repository state is unchanged

  Scenario: A hand-written file outside the three setup files is refused without a failed-Init recovery record
    Given release-held-kogen-setup-v2: a repository with one commit that has no failed-Init recovery record
    And release-held-kogen-setup-v2: the uncommitted hand-written files ".kogen/project.yaml, .kogen/models.yaml, .gitignore, features/steps/README.md"
    When release-held-kogen-setup-v2: init is run
    Then release-held-kogen-setup-v2: init is refused with exit 5 and the error "environment/init_recovery_mismatch"
    And release-held-kogen-setup-v2: no commit was made and the repository state is unchanged
