Feature: Generate a new Phoenix application before Init
  This feature runs the built kogen-setup program with its generate subcommand against a fake mix and a make wrapper placed first on the PATH.
  The fake mix records every invocation and creates the files a real phx.new run creates, so the real Makefile that generate adds is executed by the real make.

  Background:
    Given setup-generate-phoenix-app: kogen-setup is built and a fake mix and make come first on the PATH

  Scenario: The subcommand runs the generator steps in order without prompts
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-phoenix-app: the recorded commands up to and including "make check" are:
      """
      mix phx.new my_app --database postgres --install
      mix phx.gen.auth Accounts User users
      mix deps.get
      make check
      """
    And setup-generate-phoenix-app: phx.gen.auth read a yes answer on standard input
    And setup-generate-phoenix-app: the result is one JSON object reporting exit 0 and the generated app path
    And setup-generate-phoenix-app: the generated app has exactly one Git commit

  Scenario: The template is applied
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-phoenix-app: the generated app has a Makefile
    And setup-generate-phoenix-app: config/dev.exs and config/test.exs read PGHOST and PGPORT with the defaults "localhost" and "5432"
    And setup-generate-phoenix-app: the commands recorded after "make check" are:
      """
      mix format --check-formatted
      MIX_ENV=test mix compile --warnings-as-errors
      mix test
      """
    Given setup-generate-phoenix-app: the fake mix.exs lists :credo
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-phoenix-app: the commands recorded after "make check" are:
      """
      mix format --check-formatted
      MIX_ENV=test mix compile --warnings-as-errors
      mix credo --strict
      mix test
      """

  Scenario: Nothing is committed when checks fail
    Given setup-generate-phoenix-app: the fake make exits 1
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-phoenix-app: the recorded commands up to and including "make check" are:
      """
      mix phx.new my_app --database postgres --install
      mix phx.gen.auth Accounts User users
      mix deps.get
      make check
      """
    And setup-generate-phoenix-app: the generated app has no Git commit
    And setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error naming "make check"

  Scenario: A non-empty target is refused
    Given setup-generate-phoenix-app: the target directory holds the file "keep.txt" containing "keep me"
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-phoenix-app: no command was recorded
    And setup-generate-phoenix-app: the file "keep.txt" in the target directory still contains "keep me" and nothing else is there
    And setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error

  Scenario: An unsupported stack or an app name that is not snake_case is refused
    When setup-generate-phoenix-app: generate runs for stack "ruby-rails" and app "my_app"
    Then setup-generate-phoenix-app: no command was recorded
    And setup-generate-phoenix-app: no target directory was created
    And setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error
    When setup-generate-phoenix-app: generate runs for stack "elixir-phoenix-liveview" and app "My App; touch pwned"
    Then setup-generate-phoenix-app: no command was recorded
    And setup-generate-phoenix-app: no target directory was created
    And setup-generate-phoenix-app: the result is one JSON object with a non-zero exit and an error

  Scenario: Existing behaviour is unchanged
    Given setup-generate-phoenix-app: a directory that is not a Git repository
    When setup-generate-phoenix-app: kogen-setup runs with the arguments "<repo>"
    Then setup-generate-phoenix-app: the result is the Init JSON object with exit, configuration and error and a non-zero exit
    And setup-generate-phoenix-app: no command was recorded
    When setup-generate-phoenix-app: kogen-setup runs with the arguments "generate"
    Then setup-generate-phoenix-app: the result is the generate usage error with exit 2
    When setup-generate-phoenix-app: the existing cmd and contract Go tests run
    Then setup-generate-phoenix-app: the existing Go tests pass
