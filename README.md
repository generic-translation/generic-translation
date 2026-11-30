# Generic Translation

AI-powered internationalization: open-source i18n libraries, a CLI, a hosted translation API
with a CDN, a dashboard, and a docs site.

- Docs and marketing site: https://generic-translation.pages.dev
- Dashboard: https://generic-translation-dashboard.jacobfv123.workers.dev
- API: https://generic-translation-api.jacobfv123.workers.dev (`/openapi.json` describes every route)

This is the parent repository. Each component lives in its own repository and is included here
as a git submodule.

| Path | Repository | Visibility | What it is |
|---|---|---|---|
| `packages/core` | [generic-translation-core](https://github.com/generic-translation/generic-translation-core) | public (MIT) | `@generic-translation/core`: ICU messages, hashing, locale utilities, formatting, API client. Zero dependencies. |
| `packages/react` | [generic-translation-react](https://github.com/generic-translation/generic-translation-react) | public (MIT) | `@generic-translation/react`: `<T>`, hooks, server components, Next.js integration. |
| `packages/node` | [generic-translation-node](https://github.com/generic-translation/generic-translation-node) | public (MIT) | `@generic-translation/node`: server-side i18n with Express, Fastify and Hono adapters. |
| `packages/cli` | [generic-translation-cli](https://github.com/generic-translation/generic-translation-cli) | public (MIT) | `@generic-translation/cli` (command `generic-translation`): extract, translate, validate, publish; plus a GitHub Action. |
| `packages/vue` | [generic-translation-vue](https://github.com/generic-translation/generic-translation-vue) | public (MIT) | `@generic-translation/vue`: Vue 3 plugin, components and composables. |
| `packages/react-native` | [generic-translation-react-native](https://github.com/generic-translation/generic-translation-react-native) | public (MIT) | `@generic-translation/react-native`. Not yet run on a device. |
| `packages/tanstack-start` | [generic-translation-tanstack-start](https://github.com/generic-translation/generic-translation-tanstack-start) | public (MIT) | `@generic-translation/tanstack-start`: server-side locale resolution and loaders. |
| `packages/python` | [generic-translation-python](https://github.com/generic-translation/generic-translation-python) | public (MIT) | Python SDK with Flask, FastAPI and Django integrations. |
| `packages/integrations` | [generic-translation-integrations](https://github.com/generic-translation/generic-translation-integrations) | public (MIT) | Sanity, Storyblok and Google Drive integrations. Experimental: never run against the real services. |
| `services/api` | generic-translation-api | private | Cloudflare Worker (Hono, D1, KV, Workers AI): translation engine, jobs, files, CDN. |
| `apps/dashboard` | generic-translation-dashboard | private | React dashboard: projects, translation editor, glossary, keys, publishing. |
| `apps/web` | generic-translation-web | private | Astro marketing and documentation site. |

The private submodules need access to those repositories; the public ones work for everyone.

## Getting started

```sh
git clone --recurse-submodules https://github.com/generic-translation/generic-translation
cd generic-translation
pnpm run bootstrap   # install + build every checked-out sub-repo, core first
pnpm run test
```

Each sub-repo is a standalone pnpm project (there is no root workspace). Packages depend on
`@generic-translation/core` through `link:` paths that assume this directory layout, so build from the parent
checkout. The packages are not published to npm yet.

## How the pieces fit

1. Write UI text in `<T>` components or `t()` calls (`@generic-translation/react`, `@generic-translation/node`).
2. `generic-translation translate` extracts every message as an ICU string, hashes it, and submits it to the API.
3. The API translates with an LLM, validates that variables, tags and plural structure survived, and caches by hash.
4. Review and edit in the dashboard, then publish to the CDN.
5. The libraries load `{hash: translation}` maps from local files or the CDN at runtime.

[`SPEC.md`](./SPEC.md) is the cross-repo contract: message format, hashing, HTTP API, config file.

## Status

- Nothing is published to npm or PyPI yet. The CLI package is `@generic-translation/cli`.
- Billing (Stripe) and the GitHub App agent are implemented in the API but switched off on the hosted instance until
  their credentials are added; see `docs/stripe.md` and `docs/github-app.md` in the API repo. Both are tested against mocks only.
- SSO (OIDC) is tested against an in-test identity provider only. SCIM is verified in production.
