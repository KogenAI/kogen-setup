# Commit leftover gitignore without recovery

Slug: release-held-kogen-setup-v2
Model: not applicable — the change widens one set of permitted paths in a stateless precondition check
Acceptance:
- .kogen/intents/release-held-kogen-setup-v2/acceptance.feature
- features/steps/release-held-kogen-setup-v2__init.js

When `.kogen/local/init-recovery.json` does not exist and the uncommitted setup paths are a subset of `.kogen/project.yaml`, `.kogen/models.yaml` and `.gitignore`, none of them a symlink, `kogen init` commits them and exits 0. It creates one commit changing exactly those files, without rewriting them or disturbing unrelated staged files. When the recovery record exists, any mismatching path or content edit, including `.gitignore`, is still refused with `environment/init_recovery_mismatch` and exit 5. When there is no recovery record and `.gitignore` is a symlink, init refuses with `environment/symlink_target` and exit 5 without committing. Nothing is replaced or removed, and there is no flag, setting or environment variable.

## Decisions
- Without a failed-Init recovery record, `initRequireRecovery` accepts a dirty set that is a subset of `.kogen/project.yaml`, `.kogen/models.yaml` and `.gitignore`, and still refuses any other dirty path (for example `features/steps/README.md`) with `environment/init_recovery_mismatch` and exit 5, then refuses symlinks. (constraint: no comments, fallbacks, options or settings) (evidence: setup/init_recovery.go; setup/init.go) (assumption: observed only in a scratch copy where the one-path change makes the standalone command commit the three files with exit 0) (source: request)
- With a recovery record present, `initRequireRecovery` is unchanged: every mismatching path set or content, including `.gitignore`, is refused with `environment/init_recovery_mismatch` and exit 5. (constraint: recovery branch code untouched) (evidence: setup/init_recovery.go) (source: request)
- A symlinked `.gitignore` without a recovery record is already refused with `environment/symlink_target` and exit 5 by the existing symlink check before any commit, so no new code is needed and acceptance pins that behavior. (constraint: no commit is made on refusal) (evidence: setup/init.go; setup/init_integrity.go) (source: request)
- Acceptance drives the real standalone command built from `./cmd/kogen-setup` on temporary Git repositories with hand-written setup files; the subset scenario commits `.kogen/models.yaml` first because the leftover path needs a loadable models file, so its dirty subset is `.kogen/project.yaml` plus `.gitignore`. (constraint: no model request is needed on the leftover-commit path) (evidence: cmd/kogen-setup/main.go; features/steps/init-refuse-symlink-write-targets__init.js) (assumption: a subset with no models file anywhere fails with project_config_invalid today and the request does not change that) (source: request)
- Without a failed-Init recovery record, initRequireRecovery accepts a dirty set that is a subset of .kogen/project.yaml, .kogen/models.yaml and .gitignore, and still refuses any other dirty path (for example features/steps/README.md) with environment/init_recovery_mismatch, exit 5, then refuses symlinks. (decision: D1, round 1) (constraint: no comments, fallbacks, options or settings) (evidence: setup/init_recovery.go; setup/init.go) (assumption: Observed in a scratch copy only: with the one-token change the standalone command commits the three files with exit 0; this is not retained Kogen evidence.) (source: request)
- With a recovery record present, initRequireRecovery is unchanged: every mismatching path set or content, including .gitignore, is refused with environment/init_recovery_mismatch and exit 5. (decision: D2, round 1) (constraint: recovery branch code untouched) (evidence: setup/init_recovery.go) (assumption: none) (source: request)
- A symlinked .gitignore without a recovery record is already refused with environment/symlink_target and exit 5 by the existing initRefuseSymlinks call before any commit; no new code is needed and acceptance keeps that behavior pinned. (decision: D3, round 1) (constraint: no commit is made on refusal) (evidence: setup/init.go; setup/init_integrity.go) (assumption: Observed in a scratch copy only.) (source: request)
- Acceptance drives the real standalone command built from ./cmd/kogen-setup on temporary Git repositories with hand-written setup files; the subset scenario commits .kogen/models.yaml first because the leftover path requires a loadable models file (project_config_invalid otherwise), so the dirty subset is project.yaml plus .gitignore. (decision: D4, round 1) (constraint: no model request is needed on the leftover-commit path) (evidence: cmd/kogen-setup/main.go; features/steps/init-refuse-symlink-write-targets__init.js) (assumption: A subset without models.yaml anywhere fails with project_config_invalid, an existing behavior the request does not change.) (source: request)

## Source comparison
- Addressed: wanted 1 (a dirty subset of the three setup files without a recovery record is committed, exit 0) by the first two scenarios of acceptance.feature; the unchanged tree refuses with `init_recovery_mismatch`.
- Addressed: wanted 2 (one commit changing exactly the three files, bytes untouched, unrelated staged file undisturbed) by the first scenario.
- Addressed: wanted 3 (recovery record present still refuses mismatching path or content, including `.gitignore`) by the fourth and fifth scenarios.
- Addressed: wanted 4 (symlinked `.gitignore` without a recovery record refused with `environment/symlink_target`, exit 5, no commit) by the third scenario.
- Addressed: wanted 5 (`go test ./...` passes) by the Go tests listed below and the existing suite, which keeps `TestInitRefusesHandWrittenConfigurationWithoutRecovery` unchanged; the sixth scenario keeps files outside the three refused.
- Omitted by scope: anything beyond these outcomes.

## Tests
- A dirty subset of the three setup files without a recovery record is accepted, and any other dirty path is still refused: a new test in setup/init_recovery_test.go calling initRequireRecovery on temporary directories (unit)
- With a recovery record, a changed or unlisted `.gitignore` is refused with init_recovery_mismatch: a new test in setup/init_recovery_test.go (unit)
- Init commits project.yaml, models.yaml and .gitignore left uncommitted without a recovery record as one commit, leaving the files and unrelated staged work unchanged, and refuses a symlinked `.gitignore` with symlink_target: a new test next to TestInitCommitFailureLeavesTheFilesUncommitted in setup/init_test.go (integration)
- The refusals and commits through the real command: the six scenarios of acceptance.feature (scenario)
- The hand-written configuration with a steps README and no recovery stays refused: TestInitRefusesHandWrittenConfigurationWithoutRecovery in setup/init_test.go (existing)

## Feasibility
- none
