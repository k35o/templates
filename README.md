# @k8o/create

k8o's project generator for [Vite+](https://viteplus.dev). One command scaffolds
a new repository with the conventions already wired in — supply-chain rules,
oxlint / oxfmt via [`@k8o/oxc-config`](https://github.com/k35o/oxc-config),
pnpm release management, GitHub Actions CI/release, mise, and Renovate.

## Usage

`@k8o/create` is the package behind the `create` shorthand, so every entry point
runs the same generator:

```sh
vp create @k8o            # interactive: pick library / web, enter a name
pnpm create @k8o
npm create @k8o
npx @k8o/create

# non-interactive — pass options after `--` (npx takes them directly):
vp create @k8o   -- --kind library --name @k8o/foo --description "..."
pnpm create @k8o -- --kind web --name @k8o/foo
npx @k8o/create --kind library --name @k8o/foo
```

`--directory <dir>` sets the target directory; `--offline` skips the
post-scaffold network steps.

## Kinds

| `--kind`  | Emits                                                                                      |
| --------- | ------------------------------------------------------------------------------------------ |
| `library` | Single-package TypeScript library (`vp pack` → ESM + `.d.mts`).                            |
| `web`     | Monorepo: `packages/<name>` React lib + `apps/playground`, on @k8ordo/ui with CSS Modules. |

Both generated repos pass `check` (fmt + lint, plus the
[better-css-modules](https://github.com/k35o/better-css-modules) check for
`web`), `typecheck`, `test`, and `build` out of the box.

## What gets generated

<details>
<summary><code>--kind library</code></summary>

```
<name>/
├─ src/index.ts
├─ tests/index.test.ts
├─ .github/
│  ├─ composite-actions/install/action.yml
│  └─ workflows/{ci.yml, release.yml, k8owl.yml}
├─ package.json  pnpm-workspace.yaml  tsconfig.json  vite.config.ts
├─ .gitignore  .npmrc  mise.toml  renovate.json
└─ LICENSE  README.md
```

</details>

<details>
<summary><code>--kind web</code></summary>

```
<name>/
├─ packages/<name>/        # publishable React lib (uses @k8ordo/ui)
│  ├─ src/index.ts
│  ├─ src/components/{hello.tsx, hello.test.tsx}
│  ├─ src/helpers/{cn.ts, cn.test.ts}
│  └─ package.json  tsconfig.json  vite.config.ts
├─ apps/playground/        # private Vite app to preview the stack
│  ├─ src/{main.tsx, app.tsx, app.module.css, styles.css, vite-env.d.ts}
│  └─ index.html  package.json  tsconfig.json  vite.config.ts
│     better-css-modules.config.ts
├─ .github/{composite-actions, workflows}
├─ package.json  pnpm-workspace.yaml (catalog)  tsconfig.json  vite.config.ts
├─ commitlint.config.js  .gitignore  .npmrc  mise.toml  renovate.json
└─ LICENSE  README.md
```

</details>

### Conventions every generated repo gets

- **Supply-chain rules** — `pnpm-workspace.yaml` with `blockExoticSubdeps`,
  `minimumReleaseAge`, `strictDepBuilds`, `verifyDepsBeforeRun`, `saveExact`,
  `autoInstallPeers: false`.
- **Lint / format** — `@k8o/oxc-config` presets via `vp check`.
- **Versioning / release** —
  [pnpm's built-in release management](https://pnpm.io/versioning) driven by
  [k35o/pnpm-release-action](https://github.com/k35o/pnpm-release-action), with
  a `release.yml` that publishes to npm with provenance via OIDC trusted
  publishing and the `K35O_BOT` GitHub App.
- **CI** — `ci.yml` (lint / types / tests / change intent) on a composite,
  mise-based install action.
- **Review** — `k8owl.yml` calls [k8owl](https://github.com/k35o/k8owl)'s
  reusable workflow, pinned to a digest of its `main` that Renovate bumps.
  k8owl reviews every pull request and approves the owner's when its review
  leaves no 🔴 / 🟡 findings, its threads are resolved, the diff stays within
  800 lines (or carries the `k8owl:large` label) and nothing was left unread.
- **Toolchain** — pinned `mise.toml`, `renovate.json` extending
  `github>k35o/renovate-config`.

## Repository setup

The generator only writes files. After `gh repo create k35o/<name> --public
--source=. --push`, apply the GitHub settings the files cannot carry.

Workflows on pull requests from outside contributors wait for approval, first-time
or not:

```sh
gh api -X PUT repos/k35o/<name>/actions/permissions/fork-pr-contributor-approval \
  -f approval_policy=all_external_contributors
```

`main` takes changes only through pull requests with signed commits, one
approval and every review thread resolved. k8owl gives that approval on the
owner's pull requests; Renovate's and other people's need the owner's. Admins
can bypass through a pull request. The status check contexts must match the job
`name:`s in the generated `ci.yml`: `Lint / Format / Types` for `library`,
`Build / Lint / Types` for `web`, plus `Tests` and `Change intent`.

```sh
gh api repos/k35o/<name>/rulesets -X POST --input - <<'JSON'
{
  "name": "main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_signatures" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["merge"]
    } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": false,
        "required_status_checks": [
          { "context": "Lint / Format / Types" },
          { "context": "Tests" },
          { "context": "Change intent" }
        ]
    } }
  ],
  "bypass_actors": [
    { "actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "pull_request" }
  ]
}
JSON
```

`release.yml` and `k8owl.yml` read three repository secrets. `K35O_BOT_CLIENT_ID`
and `K35O_BOT_PRIVATE_KEY` belong to the `K35O_BOT` GitHub App, which must also
be installed on the repository; `CLAUDE_CODE_OAUTH_TOKEN` comes from
`claude setup-token`. `gh secret set` reads each value from standard input:

```sh
gh secret set K35O_BOT_CLIENT_ID -R k35o/<name>
gh secret set K35O_BOT_PRIVATE_KEY -R k35o/<name>
gh secret set CLAUDE_CODE_OAUTH_TOKEN -R k35o/<name>
```

## How emitted versions stay current (Renovate)

The dependency versions written into generated repos live in
[`src/versions.ts`](src/versions.ts) — the single source of truth. They are
TypeScript literals (not a `package.json`), so each carries a `// renovate:`
annotation that a **custom manager** in [`renovate.json`](renovate.json) matches.
Renovate then opens PRs to bump them; merging a bump and cutting a release ships
fresh versions to every newly generated repo.

> Renovate must be enabled on this repository (via the Renovate GitHub App) for
> that to run.

## Source layout

```
bin/index.ts       # Bingo runTemplateCLI entry (bundled to dist/index.mjs)
src/
  template.ts      # createTemplate: { kind, name, description } → dispatch
  library.ts       # produceLibrary()
  web.ts           # produceWeb()
  shared.ts        # base files shared by both kinds
  versions.ts      # emitted dependency versions (Renovate-managed)
tests/produce.test.ts
```

The published `bin` is the bundled `dist/index.mjs` (`vp pack`): Node refuses to
strip TypeScript types under `node_modules`, so the bin must ship as JavaScript.

## Adding a kind

Add a value to the `kind` enum in [`src/template.ts`](src/template.ts), write a
`produce*()` in `src/<kind>.ts` reusing `src/shared.ts` + `src/versions.ts`, and
dispatch to it. No new package to publish.

## Develop

```sh
pnpm install
pnpm check       # fmt + lint
pnpm typecheck
pnpm test        # generator smoke tests
pnpm dev -- --kind library --name @k8o/scratch --directory /tmp/scratch --offline
pnpm change      # describe a change before merging (writes .changeset/<name>.md)
```
