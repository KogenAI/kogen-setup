Feature: Generate runs the create, build, test and run commands of any stack in stack.menu
  This feature runs the built kogen-setup program with its generate subcommand against a local menu server, selected with the --menu flag, with fake go, cargo, uv, uvx, mix and make placed first on the PATH so that no real toolchain runs.
  The local copies of the published go-service, python-fastapi and rust-cli generator files each declare the four commands create, build, test and run in the first entry of starting_points; the fixtures list them in a different order than the one they must run in.
  Each fake tool appends a line naming itself, its arguments and the directory it ran in.

  Background:
    Given setup-generate-any-stack-menu-stack: kogen-setup is built and fake go, cargo, uv, uvx, mix and make come first on the PATH

  Scenario: Go generator file is accepted and its four commands run in order
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "go-service" generator file declaring all four commands
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "go-service" and app "my_app"
    Then setup-generate-any-stack-menu-stack: the recorded commands are, with <target> standing for the target directory:
      """
      go mod init example.com/my_app in <target>/my_app
      go build ./... in <target>/my_app
      go test ./... in <target>/my_app
      go run . in <target>/my_app
      """
    And setup-generate-any-stack-menu-stack: the result is one JSON object reporting exit 0 and the generated app path
    And setup-generate-any-stack-menu-stack: the generated app has no Makefile and no Git repository

  Scenario: Python generator file is accepted and its four commands run in order
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "python-fastapi" generator file declaring all four commands
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "python-fastapi" and app "my_app"
    Then setup-generate-any-stack-menu-stack: the recorded commands are, with <target> standing for the target directory:
      """
      uvx fastapi-new my_app in <target>
      uv sync --locked in <target>/my_app
      uv run pytest in <target>/my_app
      uv run fastapi dev in <target>/my_app
      """
    And setup-generate-any-stack-menu-stack: the result is one JSON object reporting exit 0 and the generated app path
    And setup-generate-any-stack-menu-stack: the generated app has no Makefile and no Git repository

  Scenario: Rust generator file is accepted and its four commands run in order
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "rust-cli" generator file declaring all four commands
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "rust-cli" and app "my_app"
    Then setup-generate-any-stack-menu-stack: the recorded commands are, with <target> standing for the target directory:
      """
      cargo new my_app --bin in <target>
      cargo build --locked in <target>/my_app
      cargo test --locked in <target>/my_app
      cargo run in <target>/my_app
      """
    And setup-generate-any-stack-menu-stack: the result is one JSON object reporting exit 0 and the generated app path
    And setup-generate-any-stack-menu-stack: the generated app has no Makefile and no Git repository

  Scenario: A generator file missing one of the four commands is refused
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "rust-cli" generator file without the "create" command
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "rust-cli" and app "my_app"
    Then setup-generate-any-stack-menu-stack: no command was recorded
    And setup-generate-any-stack-menu-stack: no target directory was created
    And setup-generate-any-stack-menu-stack: the result is one JSON object with a non-zero exit and an error naming only the missing command "create"
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "rust-cli" generator file without the "build" command
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "rust-cli" and app "my_app"
    Then setup-generate-any-stack-menu-stack: no command was recorded
    And setup-generate-any-stack-menu-stack: no target directory was created
    And setup-generate-any-stack-menu-stack: the result is one JSON object with a non-zero exit and an error naming only the missing command "build"
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "rust-cli" generator file without the "test" command
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "rust-cli" and app "my_app"
    Then setup-generate-any-stack-menu-stack: no command was recorded
    And setup-generate-any-stack-menu-stack: no target directory was created
    And setup-generate-any-stack-menu-stack: the result is one JSON object with a non-zero exit and an error naming only the missing command "test"
    Given setup-generate-any-stack-menu-stack: a menu server serves the local copy of the published "rust-cli" generator file without the "run" command
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "rust-cli" and app "my_app"
    Then setup-generate-any-stack-menu-stack: no command was recorded
    And setup-generate-any-stack-menu-stack: no target directory was created
    And setup-generate-any-stack-menu-stack: the result is one JSON object with a non-zero exit and an error naming only the missing command "run"

  Scenario: Phoenix generation behaves as before
    Given setup-generate-any-stack-menu-stack: a menu server serves "elixir-phoenix-liveview" with the commands:
      """
      mix archive.install hex phx_new --force
      mix phx.new {{app}} --database postgres --install
      cd {{app}}
      yes y | mix phx.gen.auth Accounts User users
      mix deps.get
      """
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-any-stack-menu-stack: the recorded commands up to and including "make check" are, with <target> standing for the target directory:
      """
      mix archive.install hex phx_new --force
      mix phx.new my_app --database postgres --install
      mix phx.gen.auth Accounts User users
      mix deps.get
      make check
      """
    And setup-generate-any-stack-menu-stack: the commands recorded after "make check" are:
      """
      mix format --check-formatted
      MIX_ENV=test mix compile --warnings-as-errors
      mix test
      """
    And setup-generate-any-stack-menu-stack: the result is one JSON object reporting exit 0 and the generated app path
    And setup-generate-any-stack-menu-stack: config/dev.exs and config/test.exs read PGHOST and PGPORT with the defaults "localhost" and "5432"
    And setup-generate-any-stack-menu-stack: the generated app has exactly one Git commit
    Given setup-generate-any-stack-menu-stack: the fake make exits 1
    When setup-generate-any-stack-menu-stack: generate runs with --menu for stack "elixir-phoenix-liveview" and app "my_app"
    Then setup-generate-any-stack-menu-stack: the generated app has no Git commit
    And setup-generate-any-stack-menu-stack: the result is one JSON object with a non-zero exit and an error naming "make check"
