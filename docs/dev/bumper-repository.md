# Repository bumper

This guide documents the **repository bumper**: the mechanism used to bump the
version, stage and revision across this repository in a single, consistent
operation.

It has two parts:

- **`tools/repository_bumper.sh`** — the shell script that performs all file
  edits. It is the engine and can be run locally.
- **`.github/workflows/5_bumper_repository.yml`** — the GitHub Actions workflow
  that runs the script in CI, then creates and merges a pull request with the
  result. CI workflows are prefixed by the Wazuh major version they target, so
  this `5.0.0` guide documents the `5_` bumper (see
  [Workflow version prefix](#workflow-version-prefix)).

## The bumper across Wazuh dashboard repositories

The bumper is a **shared mechanism**, not a single central script. Every Wazuh
dashboard repository keeps its **own** `tools/repository_bumper.sh` — a
per-repository fork adapted to that repository's file layout — wrapped by the same
GitHub Actions workflow: the `BUMP_SCRIPT_PATH=tools/repository_bumper.sh`
environment variable, a `wazuhci` signed committer, the `4_/5_/6_` version prefix,
and the extended `5_` generation described below.

What every fork has in common:

- It bumps the same **core** files: the repository's top-level `package.json`,
  `VERSION.json` and `CHANGELOG.md`. Every repository bumps a single root
  `package.json` **except this monorepo**, which bumps one `package.json` per
  tracked plugin (see [What the script modifies](#what-the-script-modifies)).
- It rewrites `default: main` workflow branch references to the **same** value in
  every fork: `v<version>[-<stage>]` when `--tag` is used, otherwise the plain
  `<version>`. No fork pins these references to a branch name — a checkout simply
  shows whatever the last bump wrote (`main` after a `--set-as-main` bump, a
  version on a release branch), so the value you see is a property of the branch,
  not of the repository.

What differs is the concrete file set. The workflow files a fork rewrites are
named after its **own** build artifact, so each fork's list is different; and
beyond the core, each fork bumps a different **kind** of extra file.

The rest of this guide describes the bumper as it exists in
**`wazuh-dashboard-plugins`**.

## Workflow version prefix

CI workflows that target a specific release line are prefixed by its **Wazuh
major version** in the filename (`4_*`, `5_*`, `6_*`); shared workflows
(`dev-environment.yml`, `manual-build.yml`, `playground.yml`) carry no prefix.
Some version-specific workflows also spell the major in their `name:` field
(e.g. `"(5.x) Run unit test"`), though not all do. The repository has matching
`5.0.0` and `6.0.0` release branches.

This guide documents **`5_bumper_repository.yml`**, the bumper for the `5.x` line.

---

## The script: `tools/repository_bumper.sh`

A pure-shell script (no `jq`/`yq` dependency for its core edits) that updates
version metadata across the repository. It is compatible with macOS and Linux
(it adapts `sed -i` and `sed -E`/`-r` per platform).

### Parameters

Derived from the script's `usage()` output and `validate_input` (parameter
names and required rules are exact; descriptions are summarized):

| Parameter           | Required                        | Description                                                                                                                                               |
| ------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--version VERSION` | Required unless `--tag` is used | Target version in `x.y.z` form (e.g. `4.6.0`).                                                                                                            |
| `--stage STAGE`     | Required unless `--tag` is used | Stage in `<letters><number>` form (e.g. `alpha0`, `beta1`, `rc2`).                                                                                        |
| `--tag`             | —                               | Use tag-like references. With `--stage` it produces `v<version>-<stage>`; without it, `v<version>`. When set, `--version` and `--stage` are not required. |
| `--set-as-main`     | —                               | Skip updating branch/URL references (used when bumping `main` itself). Version values are still bumped.                                                   |
| `--help`            | —                               | Print usage and exit.                                                                                                                                     |

Input validation (`validate_input`):

- `--version` must match `^[0-9]+\.[0-9]+\.[0-9]+$` (e.g. `5.0.0`).
- `--stage` must match `^[a-zA-Z]+[0-9]+$` (e.g. `alpha0`).
- If `--tag` is not set, both `--version` and `--stage` are required.

### What the script modifies

The paths below exist in this repository unless noted otherwise. The script targets
plugin files dynamically via `git ls-files`, so the lists reflect the tracked
files at run time.

| File / pattern                                                            | Field updated                                                                                                                                                          |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VERSION.json`                                                            | `version`, `stage`                                                                                                                                                     |
| `plugins/*/package.json` (tracked, excluding `test/cypress/package.json`) | `version`, `revision`                                                                                                                                                  |
| `plugins/*/opensearch_dashboards.json` (tracked)                          | `version` set to `<version>-<revision>`                                                                                                                                |
| `CHANGELOG.md`                                                            | Delegated to `tools/changelog_bump.sh` — resets to a single `## [vX.Y.Z]` entry and rebuilds `## Prior versions` (see [CHANGELOG behavior](#changelog-behavior) below) |
| `plugins/main/common/api-info/endpoints.json`                             | Documentation URLs `documentation.wazuh.com/<major.minor>`                                                                                                             |
| `.github/workflows/*.yml` (selected, see below)                           | `default:` branch references                                                                                                                                           |
| `docker/imposter/wazuh-config.yml`                                        | `specFile` Git reference in the URL                                                                                                                                    |

In this repository the tracked plugin files currently are:

- `plugins/main/package.json`, `plugins/wazuh-core/package.json`,
  `plugins/wazuh-check-updates/package.json`,
  `plugins/wazuh-ai-assistant/package.json`
- `plugins/main/opensearch_dashboards.json`,
  `plugins/wazuh-core/opensearch_dashboards.json`,
  `plugins/wazuh-check-updates/opensearch_dashboards.json`,
  `plugins/wazuh-ai-assistant/opensearch_dashboards.json`

> **Note**: For the API info files, the script first tries
> `yarn generate:api-data` (which regenerates `endpoints.json` and
> `security-actions.json`) followed by `yarn prettier --write`. If that command
> fails — for example when dependencies are not installed — it falls back to a
> `sed` rewrite of the `documentation.wazuh.com/<major.minor>` URLs in
> `endpoints.json` only. That `sed` fallback is **skipped** when the major.minor
> version does not change (`update_endpoints_json` compares `CURRENT_MAJOR_MINOR`
> against `NEW_MAJOR_MINOR`); the `yarn` path, when it succeeds, regenerates the
> files unconditionally.

> **Note**: `plugins/main/common/schemas/wazuh-manager.schema.json` is a copy of
> the schema the manager validates its configuration file with
> (`src/shared_modules/manager_config/schema/wazuh-manager.schema.json` in the
> `wazuh/wazuh` repository). The configuration form takes the validation, the
> defaults and the descriptions from it. The script does not update it: when the
> schema changes in the manager, replace the file, run `yarn prettier --write` on
> it and run the unit tests, which fail if a setting of the form is no longer in
> the schema.

### Revision logic

The revision is computed by comparing the new `--version` against the current
`version` in `VERSION.json`:

- New version **greater** (major, minor or patch increased) → revision reset to
  `00`. A version **lower** than the current one is rejected with an error.
- New version **identical** to the current one → the current revision is read
  from `plugins/main/package.json`:
  - if `--stage` is provided **and differs** from the current stage → revision is
    incremented (e.g. `03` → `04`);
  - otherwise the revision is kept unchanged.

### CHANGELOG behavior

`CHANGELOG.md` updates are delegated to `tools/changelog_bump.sh`, not handled inline by
`repository_bumper.sh`. From 5.x, `CHANGELOG.md` only ever holds **one** version's changes
(`## [vX.Y.Z]`, with empty Added/Changed/Removed/Fixed tables) plus a `## Prior versions` section
linking out to the two most recent minors (every patch of each, newest first) — it is reset on
each version bump, not appended to. A stage-only bump (version unchanged) or tag generation
(`--tag`) only resyncs the `## Prior versions` section and leaves the current entry untouched.

### Branch reference updates

When `--set-as-main` is **not** used, `update_branch_reference_defaults` rewrites
`default: main` references (bare, single- or double-quoted) to the bump target in
this fixed list of workflows:

```
.github/workflows/5_testunit_jest.yml
.github/workflows/5_builderpackage_plugins.yml
.github/workflows/5_builderprecompiled_base-dev-environment.yml
.github/workflows/dev-environment.yml
.github/workflows/manual-build.yml
.github/workflows/playground.yml
.github/workflows/wazuh-build-push-docker-action.yml
```

The replacement value is `v<version>[-<stage>]` when `--tag` is set, otherwise the
plain `<version>`. The script guards each path with an existence check, so any
file in the list that is not present is skipped with a `WARNING`.
`wazuh-build-push-docker-action.yml` is not currently in `.github/workflows/`, so it
is always skipped. This list is specific to `wazuh-dashboard-plugins` (see
[The bumper across Wazuh dashboard repositories](#the-bumper-across-wazuh-dashboard-repositories)).

`docker/imposter/wazuh-config.yml` is updated the same way: the
`specFile: https://raw.githubusercontent.com/wazuh/wazuh/<ref>/…` reference is
rewritten to the bump target (skipped when `--set-as-main` is used).

### `--set-as-main`

`--set-as-main` sets the internal `SKIP_URLS=yes` flag, which **skips** both
`update_branch_reference_defaults` and the imposter `specFile` update. Version,
revision, changelog and JSON files are still bumped. It is meant for bumping the
`main` branch, whose references must keep pointing at `main`.

### Logging

Every run writes a timestamped log file `repository_bumper_<timestamp>.log` in the
`tools/` directory (the script's own folder). The script must be run from inside
the git repository.

### Usage examples

```bash
# Version + stage bump
./tools/repository_bumper.sh --version 5.0.0 --stage alpha0

# Tag-like references, with stage  → v5.0.0-alpha1
./tools/repository_bumper.sh --tag --stage alpha1

# Tag-like references, stageless   → v5.0.0
./tools/repository_bumper.sh --tag

# Bump main without rewriting branch/URL references
./tools/repository_bumper.sh --version 5.1.0 --stage alpha0 --set-as-main
```

---

## The workflow

`5_bumper_repository.yml` has this shape (the bumper generations share it):

- **Trigger:** `workflow_dispatch` only (manual run from the Actions tab or
  `gh workflow run`).
- **Runner:** an AWS CodeBuild runner
  (`codebuild-github-actions-codebuild-runner-dashboard-amd-…`).
- **Permissions:** `contents: write`, `pull-requests: write`.
- **Environment:** GPG signing key, a bumper token, and
  `BUMP_SCRIPT_PATH=tools/repository_bumper.sh`.

High-level steps:

1. Dump the event payload.
2. Import the GPG key and configure git for signed commits.
3. Checkout the repository (using the bumper token).
4. Build the script parameters and the branch name (`Determine branch name`).
5. Create the bump branch, run the script, commit and push.
6. Create a pull request against the triggering branch and merge it with
   `--admin` (branch checks are intentionally bypassed).
7. Print the branch, PR URL and the bumper log.

### Inputs

`5_bumper_repository.yml` exposes these `workflow_dispatch` inputs:

| Input             | Required | Type    | Default | Description                                                                                    |
| ----------------- | -------- | ------- | ------- | ---------------------------------------------------------------------------------------------- |
| `version`         | no       | string  | `''`    | Target version (e.g. `1.2.3`).                                                                 |
| `stage`           | no       | string  | `''`    | Version stage (e.g. `alpha0`).                                                                 |
| `tag`             | no       | boolean | `false` | Change branch references to tag-like references (e.g. `v4.12.0-alpha7`).                       |
| `issue-link`      | **yes**  | string  | —       | Issue link `https://github.com/wazuh/<REPO>/issues/<NUMBER>`.                                  |
| `id`              | no       | string  | —       | Optional identifier shown in the run name.                                                     |
| `set_as_main`     | no       | boolean | `false` | Bump version values only; keep branch references pointing to `main` (maps to `--set-as-main`). |
| `bump-issue-link` | no       | string  | —       | Issue link used in the original bump; needed for revert when it differs from `issue-link`.     |
| `revert`          | no       | boolean | `false` | Revert the bump previously applied for the issue.                                              |

### How inputs map to script parameters

The `Determine branch name` step translates the inputs into script flags:

| Inputs provided                             | Script call                           |
| ------------------------------------------- | ------------------------------------- |
| `version` **and** `stage`, `tag` = false    | `--version <version> --stage <stage>` |
| `stage` only, `tag` = true                  | `--stage <stage> --tag`               |
| neither `version` nor `stage`, `tag` = true | `--tag`                               |
| `set_as_main` = true                        | the above **plus** `--set-as-main`    |

> **Important**: any other combination produces **empty** parameters. In
> particular, providing `version` without `stage`, or providing `version`
> together with `tag = true`, yields no parameters and the script then fails its
> own validation. Use either `version` + `stage`, or `tag` (optionally with
> `stage`).

The bump branch is named `enhancement/wqa<issue_number>-bump-<ref_name>`
(the `<issue_number>` is the trailing path segment of `issue-link`). The PR is
opened against the branch the workflow was triggered on (`github.ref_name`).

### The extended `5_` generation

`5_bumper_repository.yml` is the **extended** generation. The simpler base
generation (`4_`, and the scaffolded `6_`) only ever runs the script, commits, and
creates and merges a PR. `5_` adds:

- **`set_as_main` input** → appends `--set-as-main` to the script call.
- **No-op detection** (`Check for changes`): if the script produces no diff, the
  workflow skips commit/PR/merge and reports a no-op instead of failing.
- **Revert support** (`revert` + `bump-issue-link`): when `revert = true` the
  script is **not** run. Instead the workflow finds the original merged bump PR
  (branch `enhancement/wqa<bump_issue>-bump-<ref_name>`), reverts its merge commit
  with `git revert -m 1 --no-commit`, restores `VERSION.json`, `CHANGELOG.md`, the
  plugin `package.json`/`opensearch_dashboards.json` files, and commits only the
  remaining branch-reference reversions. The revert branch is
  `enhancement/wqa<issue_number>-revert-bump-<ref_name>`.
- **`fetch-depth: 0`** on checkout (full history, required to locate and revert the
  original commit).
