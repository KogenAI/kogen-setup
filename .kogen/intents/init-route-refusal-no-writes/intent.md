# Test Init route refusal leaves no writes

Slug: init-route-refusal-no-writes
Model: not applicable — the change adds one regression test; the behavior it pins already exists and the Intent adds no state.
Acceptance:
- .kogen/intents/init-route-refusal-no-writes/acceptance.feature
- features/steps/init-route-refusal-no-writes__tests.js

This change adds an Init-level regression test to `contract/exit_test.go`. With several supported routes available, no `KOGEN_INIT_ROUTE` set and a standard input that is not a terminal, `setup.Init` must refuse route selection. The existing selector test checks the selector helper directly but not this refusal through Init.

The test requires:
- Init returns a `*sys.Error` of class `provider`, reason `selection_required`, with exit 4, and the returned exit is 4.
- The error text names all three available routes: `chatgpt`, `anthropic` and `claude-code`.
- The refusal sends no model request to the fake provider.
- The refusal writes no configuration and makes no commit: HEAD and `git status --porcelain` are the same before and after the Init call, and no `.kogen` directory exists.

Fixture: the test uses a pipe as standard input (`os.Pipe`, installed as `os.Stdin` and restored in cleanup), following the existing selector fixture. A character device such as `/dev/null` can enter the interactive branch and does not stand in for it. It keeps the fake local route providers (the fixture's ChatGPT credentials plus fake `anthropic` and `claude-code` credential files) and the fixture's request counter, and clears `KOGEN_INIT_ROUTE` in the session environment.

Baseline of the acceptance observer: "the HEAD suite" in the scenarios means the contract suite run with `contract/exit_test.go` from the signed pre-candidate commit `b0927f1cff6c127fce46f6140e736ed91bfe3865`, not from the verification copy's `HEAD`, which can already contain the candidate. Acceptance runs in a single-commit copy without Git history, so the step file embeds that file's bytes (base64) and checks their SHA-256 `694b58cc96dfdcdbfd769bea377fd4046f4bee12c71e04672660a100eab26c51`; damaged bytes fail with a diagnostic naming the signed baseline. The scope scenario checks the working tree against HEAD and, when the checkout has that commit, also against it.

Out of scope: changing route discovery or selection behavior, and any production file. Only `contract/exit_test.go` changes.

## Decisions
- The regression is one new test in `contract/exit_test.go` that calls `setup.Init` through the existing contract fixture, not the selector helper. (constraint: only contract/exit_test.go changes) (constraint: no production change) (evidence: contract/exit_test.go; contract/helper_test.go; setup/init_route.go; setup/init_route_env_test.go) (source: request)
- Acceptance does not name the new test: it runs the whole contract package and compares passing and failing test names with the suite from the signed pre-candidate commit's contract/exit_test.go. (evidence: contract/exit_test.go) (source: request)
- No scenario over a collection of records applies: nothing here processes a collection. (assumption: the request adds one test and no operation over a collection of records) (source: request)
- The regression is one new top-level test in contract/exit_test.go that calls setup.Init through the existing contract fixture with a pipe as os.Stdin, three fake routes, KOGEN_INIT_ROUTE cleared, and compares HEAD and status before and after. (decision: D1, round 1) (constraint: only contract/exit_test.go changes) (constraint: no production change) (evidence: contract/exit_test.go; contract/helper_test.go; setup/init_route.go; setup/init_route_env_test.go) (source: request)
- Acceptance does not name the new test: it runs the whole contract package and compares passing/failing test names to the baseline suite. (decision: D2, round 1) (evidence: contract/exit_test.go) (source: request)
- No collection scenario applies: nothing here processes a collection of records. (decision: D3, round 1) (assumption: The request adds one test and no operation over a collection.) (source: request)
- The baseline suite comes from the signed commit b0927f1cff6c127fce46f6140e736ed91bfe3865's contract/exit_test.go, embedded in the step file with its SHA-256 because the fresh acceptance copy has no history, never from HEAD, because a candidate HEAD would make the new test part of its own baseline and fail seven of eight scenarios. The mutations, the wrong-implementation controls and the scenario texts are unchanged. (decision: D4, refinement) (constraint: acceptance observer only) (evidence: features/steps/init-route-refusal-no-writes__tests.js) (source: request)

## Source comparison
- Request item 1 (multiple routes, no `KOGEN_INIT_ROUTE`, nonterminal stdin: provider selection-required error, exit 4, available routes named): addressed, unchanged, by the new test and by the scenarios that reject an Init refusing without the routes or with another class and exit.
- Request item 2 (no model request, no configuration, no commit): addressed, unchanged, by the request, HEAD, status and `.kogen` checks and by the scenarios that reject an untracked file, a written configuration, a commit and a model request before the refusal.
- Verified nonterminal input fixture (pipe stdin, fake route providers, request counter, cleared `KOGEN_INIT_ROUTE`, HEAD and status compared): addressed, unchanged.
- Acceptance observer baseline (compare against `contract/exit_test.go` from the signed commit `b0927f1c…`, fail clearly when unavailable, keep the pipe-based regression, all wrong-implementation checks and the source scope): addressed. The step file now takes the baseline suite from that commit's `contract/exit_test.go`, embedded with its SHA-256 because Kogen's acceptance copy has no Git history (a first attempt that read the commit with `git show` failed there), instead of from `HEAD`; a damaged embedding fails with a diagnostic. The scope step also compares against the commit when it exists. Superseded: the earlier baseline of `HEAD:contract/exit_test.go`.
- Out of scope (changing route discovery or selection behavior): omitted; a scenario still requires that no path other than `contract/exit_test.go` differs from HEAD (and from the signed commit when available).

## Tests
- Init refuses route selection on nonterminal input with provider/selection_required, exit 4, naming the routes, sending no request and writing nothing: add a test to `contract/exit_test.go` (regression)
- The test fails on each wrong Init behavior (stray file, written configuration, commit, model request, routes not named, other class and exit): `.kogen/intents/init-route-refusal-no-writes/acceptance.feature` runs the contract package against each mutated Init and compares with the signed baseline suite (scenario)
- Production code stays unchanged: a scenario checks that only `contract/exit_test.go` differs from HEAD, and from the signed baseline commit when available (scenario)

## Feasibility
- none
