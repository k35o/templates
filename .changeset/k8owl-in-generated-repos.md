---
'@k8o/create': minor
---

Generated repos get a `k8owl.yml` that has k8owl review every pull request: `default,typescript` instructions for `library`, `default,react,typescript` for `web`. The caller pins k8owl's `main` by digest, so the repo's own Renovate bumps it, and passes only the `K35O_BOT_CLIENT_ID`, `K35O_BOT_PRIVATE_KEY` and `CLAUDE_CODE_OAUTH_TOKEN` secrets.
