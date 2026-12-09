Feature: Refuse site generator dev servers in init proposals
  This feature checks that validation refuses never-exiting site generator and meta-framework dev server commands with the existing diagnostic.
  Proposed commands are inspected, never executed.

  Background:
    Given init-refuse-site-generator-dev-servers: the Validate driver is built

  Scenario: A proposal whose check named `a` runs `nuxt dev` is validated
    When init-refuse-site-generator-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "nuxt dev"}]}
      """
    Then init-refuse-site-generator-dev-servers: problems equal:
      """
      ["check a (nuxt dev) does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal whose setup commands are `astro dev` and `gatsby develop --host` is validated
    When init-refuse-site-generator-dev-servers: Validate the proposal:
      """
      {"setup": ["astro dev", "gatsby develop --host"]}
      """
    Then init-refuse-site-generator-dev-servers: problems equal:
      """
      ["setup command astro dev does not exit on its own (watch or server mode); use a command that runs once", "setup command gatsby develop --host does not exit on its own (watch or server mode); use a command that runs once"]
      """
    When init-refuse-site-generator-dev-servers: Validate the proposal:
      """
      {"setup": ["ember serve", "remix dev", "hugo serve"]}
      """
    Then init-refuse-site-generator-dev-servers: problems equal:
      """
      ["setup command ember serve does not exit on its own (watch or server mode); use a command that runs once", "setup command remix dev does not exit on its own (watch or server mode); use a command that runs once", "setup command hugo serve does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal whose fix commands are `cd site && hugo server -D` and `jekyll serve` is validated
    When init-refuse-site-generator-dev-servers: Validate the proposal:
      """
      {"fix": ["cd site && hugo server -D", "jekyll serve"]}
      """
    Then init-refuse-site-generator-dev-servers: problems equal:
      """
      ["fix command cd site && hugo server -D does not exit on its own (watch or server mode); use a command that runs once", "fix command jekyll serve does not exit on its own (watch or server mode); use a command that runs once"]
      """

  Scenario: A proposal runs `nuxt build`, `astro build`, `gatsby build`, `hugo --minify`, `jekyll build`, `ember test`, `remix build` and `echo nuxt dev` as checks
    When init-refuse-site-generator-dev-servers: Validate the proposal:
      """
      {"checks": [{"name": "a", "run": "nuxt build"}, {"name": "b", "run": "astro build"}, {"name": "c", "run": "gatsby build"}, {"name": "d", "run": "hugo --minify"}, {"name": "e", "run": "jekyll build"}, {"name": "f", "run": "ember test"}, {"name": "g", "run": "remix build"}, {"name": "h", "run": "echo nuxt dev"}]}
      """
    Then init-refuse-site-generator-dev-servers: no problem contains "does not exit on its own"
