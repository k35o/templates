// ---------------------------------------------------------------------------
// Shared k8o base files — identical across the `library` and `web` templates.
// Template-specific files (pnpm-workspace, tsconfig, vite.config, CI, renovate)
// live in ./library.ts and ./web.ts.
// ---------------------------------------------------------------------------

import { TOOLS, VERSIONS } from './versions.ts';

export type GenerateOptions = {
  name: string;
  description?: string | undefined;
};

/** Derive repo coordinates from a (possibly scoped) package name. */
export const coords = (name: string): { bare: string; repo: string } => {
  if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/u.test(name)) {
    throw new Error(
      `Invalid package name "${name}" — expected an (optionally @scoped) npm package name.`,
    );
  }
  const bare = name.replace(/^@[^/]+\//u, '');
  return { bare, repo: `k35o/${bare}` };
};

export const NPMRC = `registry=https://registry.npmjs.org/
@k8o:registry=https://registry.npmjs.org/

engine-strict=true
`;

export const GITIGNORE = `node_modules
dist
*.tgz
coverage
*.log
.DS_Store
*.tsbuildinfo
.env*
*.local
.vscode/*
!.vscode/extensions.json
settings.local.json
.vitest/
`;

// vite-plus ships Vite as @voidzero-dev/vite-plus-core. The catalog points
// `vite` at that core, the override makes every package in the graph that asks
// for vite get it too, and the peer rule accepts the core's own version number
// where a package peers on vite ^8. This is the layout `vp migrate` writes.
export const VITE_PLUS_CATALOG = `  vite: npm:@voidzero-dev/vite-plus-core@${VERSIONS['vite-plus']}
  vite-plus: ${VERSIONS['vite-plus']}
`;

export const VITE_PLUS_WORKSPACE = `overrides:
  vite@*: 'catalog:'

peerDependencyRules:
  allowAny:
    - vite
  allowedVersions:
    vite: '*'
`;

export const MISE_TOML = `[tools]
node = "${TOOLS.node}"
pnpm = "${TOOLS.pnpm}"
`;

export const INSTALL_ACTION = `name: Install
description: Sets up mise and runs install

runs:
  using: composite
  steps:
    - name: Setup mise
      uses: jdx/mise-action@1648a7812b9aeae629881980618f079932869151 # v4.0.1
      with:
        cache: true

    - name: Install dependencies
      shell: bash
      run: pnpm install --frozen-lockfile
`;

export const RELEASE_YML = `name: Release

on:
  push:
    branches:
      - main
  workflow_dispatch:

concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}

# Git and API writes go through the App token; GITHUB_TOKEN only needs the
# id-token for npm OIDC trusted publishing.
permissions:
  contents: read
  id-token: write

jobs:
  release:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - name: Generate token
        id: app-token
        uses: actions/create-github-app-token@1b10c78c7865c340bc4f6099eb2f838309f1e8c3 # v3.1.1
        with:
          client-id: \${{ secrets.K35O_BOT_CLIENT_ID }}
          private-key: \${{ secrets.K35O_BOT_PRIVATE_KEY }}

      - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6.0.2
        with:
          fetch-depth: 0
          token: \${{ steps.app-token.outputs.token }}

      - name: Install
        uses: ./.github/composite-actions/install

      - name: Release
        uses: k35o/pnpm-release-action@abdd69df2359bf7fb442a544c79f9eb14a842518 # v0.2.1
        with:
          build: pnpm build
          github-token: \${{ steps.app-token.outputs.token }}
`;

export const k8owlYml = (instructions: string): string => `name: k8owl

on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
  pull_request_review_comment:
    types: [created]
  issue_comment: # zizmor: ignore[dangerous-triggers]
    types: [created]

permissions: {}

jobs:
  k8owl:
    # Cheap pre-filter so ordinary PR comments don't spin up a runner just to be skipped by the gate.
    if: \${{ github.event_name != 'issue_comment' || startsWith(github.event.comment.body, '/k8owl') }}
    uses: k35o/k8owl/.github/workflows/review.yml@c00c40f6a263b3d8c70b4527293d07cf1c07dd76 # main
    permissions:
      contents: read
    with:
      instructions: ${instructions}
    secrets:
      K35O_BOT_CLIENT_ID: \${{ secrets.K35O_BOT_CLIENT_ID }}
      K35O_BOT_PRIVATE_KEY: \${{ secrets.K35O_BOT_PRIVATE_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: \${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
`;

export const LICENSE = `MIT License

Copyright (c) k8o

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
