Feature: Generate reads the generator commands from stack.menu
  This feature runs the built kogen-setup program with its generate subcommand against a local menu server, selected with the --menu flag, and a fake mix and make placed first on the PATH.
  The fake mix records every invocation and creates the files a real phx.new run creates, and the real Makefile that generate adds is executed by the real make.
  The first scenario follows the request's example: a menu listing the commands echo one {{app}}, cd {{app}} and echo two makes a run for app my_app issue echo one my_app in the parent directory and then echo two in my_app, with cd never run as a process. Its commands additionally write the log lines and create my_app through the fake mix, so that the order and the directories are observable.

  Background:
    Given setup-generate-reads-stack-menu: kogen-setup is built and a fake mix and make come first on the PATH

  Scenario: Commands come from the menu
    Given setup-generate-reads-stack-menu: a menu server serves "elixir-phoenix-liveview" with the commands:
      """
      echo one {{app}} >> "$FAKE_LOG_DIR/commands.log" && pwd -P >> "$FAKE_LOG_DIR/commands.log" && mix phx.new {{app}}
      cd {{app}}
      echo two >> "$FAKE_LOG_DIR/commands.log" && pwd -P >> "$FAKE_LOG_DIR/commands.log"
      """
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: the recorded commands up to and including "make check" are, with <target> standing for the target directory:
      """
      one my_app
      <target>
      mix phx.new my_app
      two
      <target>/my_app
      make check
      """
    And setup-generate-reads-stack-menu: the result is one JSON object reporting exit 0 and the generated app path

  Scenario: No hard-coded generator commands remain
    Then setup-generate-reads-stack-menu: the file "generate/generate.go" contains neither "phx.new" nor "phx.gen.auth"

  Scenario: A bad or missing menu stops early
    Given setup-generate-reads-stack-menu: a menu server answers 404 to every request
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: no command was recorded
    And setup-generate-reads-stack-menu: the result is one JSON object with a non-zero exit and an error naming the menu address of "elixir-phoenix-liveview"
    Given setup-generate-reads-stack-menu: a menu server serves "elixir-phoenix-liveview" with the commands:
      """
      echo ran {{app}} >> "$FAKE_LOG_DIR/commands.log"
      echo {{name}} >> "$FAKE_LOG_DIR/commands.log"
      """
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: no command was recorded
    And setup-generate-reads-stack-menu: the result is one JSON object with a non-zero exit and an error naming "{{name}}"
    Given setup-generate-reads-stack-menu: a menu server serves "elixir-phoenix-liveview" without any commands
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: no command was recorded
    And setup-generate-reads-stack-menu: the result is one JSON object with a non-zero exit and an error naming "commands"

  Scenario: The rest is unchanged
    Given setup-generate-reads-stack-menu: a menu server serves "elixir-phoenix-liveview" with the commands:
      """
      mix archive.install hex phx_new --force
      mix phx.new {{app}} --database postgres --install
      cd {{app}}
      yes y | mix phx.gen.auth Accounts User users
      mix deps.get
      """
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: the recorded commands up to and including "make check" are, with <target> standing for the target directory:
      """
      mix archive.install hex phx_new --force
      mix phx.new my_app --database postgres --install
      mix phx.gen.auth Accounts User users
      mix deps.get
      make check
      """
    And setup-generate-reads-stack-menu: the commands recorded after "make check" are:
      """
      mix format --check-formatted
      MIX_ENV=test mix compile --warnings-as-errors
      mix test
      """
    And setup-generate-reads-stack-menu: phx.gen.auth read a yes answer on standard input
    And setup-generate-reads-stack-menu: config/dev.exs and config/test.exs read PGHOST and PGPORT with the defaults "localhost" and "5432"
    And setup-generate-reads-stack-menu: the generated app has exactly one Git commit
    Given setup-generate-reads-stack-menu: the fake make exits 1
    When setup-generate-reads-stack-menu: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-reads-stack-menu: the generated app has no Git commit
    And setup-generate-reads-stack-menu: the result is one JSON object with a non-zero exit and an error naming "make check"
    When setup-generate-reads-stack-menu: the existing generate, setup, contract and cmd Go tests run
    Then setup-generate-reads-stack-menu: the existing Go tests pass
