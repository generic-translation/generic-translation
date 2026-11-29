# Loqua

AI-powered internationalization: open-source i18n libraries, a CLI, a hosted translation API
with a CDN, a dashboard, and a docs site.

- Docs and marketing site: https://loqua-web.jacobfv123.workers.dev
- Dashboard: https://loqua-dash.jacobfv123.workers.dev
- API: https://loqua-api.jacobfv123.workers.dev (`/openapi.json` describes every route)

This is the parent repository. Each component lives in its own repository and is included here
as a git submodule.

| Path | Repository | Visibility | What it is |
|---|---|---|---|
| `packages/core` | [loqua-core](https://github.com/JacobFV/loqua-core) | public (MIT) | `@loqua/core`: ICU messages, hashing, locale utilities, formatting, API client. Zero dependencies. |
| `packages/react` | [loqua-react](https://github.com/JacobFV/loqua-react) | public (MIT) | `@loqua/react`: `<T>`, hooks, server components, Next.js integration. |
| `packages/node` | [loqua-node](https://github.com/JacobFV/loqua-node) | public (MIT) | `@loqua/node`: server-side i18n with Express, Fastify and Hono adapters. |
| `packages/cli` | [loqua-cli](https://github.com/JacobFV/loqua-cli) | public (MIT) | `@loqua/cli` (command `loqua`): extract, translate, validate, publish; plus a GitHub Action. |
| `packages/vue` | [loqua-vue](https://github.com/JacobFV/loqua-vue) | public (MIT) | `@loqua/vue`: Vue 3 plugin, components and composables. |
| `packages/react-native` | [loqua-react-native](https://github.com/JacobFV/loqua-react-native) | public (MIT) | `@loqua/react-native`. Not yet run on a device. |
| `packages/tanstack-start` | [loqua-tanstack-start](https://github.com/JacobFV/loqua-tanstack-start) | public (MIT) | `@loqua/tanstack-start`: server-side locale resolution and loaders. |
| `packages/python` | [loqua-python](https://github.com/JacobFV/loqua-python) | public (MIT) | Python SDK with Flask, FastAPI and Django integrations. |
| `packages/integrations` | [loqua-integrations](https://github.com/JacobFV/loqua-integrations) | public (MIT) | Sanity, Storyblok and Google Drive integrations. Experimental: never run against the real services. |
| `services/api` | loqua-api | private | Cloudflare Worker (Hono, D1, KV, Workers AI): translation engine, jobs, files, CDN. |
| `apps/dashboard` | loqua-dashboard | private | React dashboard: projects, translation editor, glossary, keys, publishing. |
| `apps/web` | loqua-web | private | Astro marketing and documentation site. |

The private submodules need access to those repositories; the public ones work for everyone.

## Getting started

```sh
git clone --recurse-submodules https://github.com/JacobFV/loqua
cd loqua
pnpm run bootstrap   # install + build every checked-out sub-repo, core first
pnpm run test
```

Each sub-repo is a standalone pnpm project (there is no root workspace). Packages depend on
`@loqua/core` through `link:` paths that assume this directory layout, so build from the parent
checkout. The packages are not published to npm yet.

## How the pieces fit

1. Write UI text in `<T>` components or `t()` calls (`@loqua/react`, `@loqua/node`).
2. `loqua translate` extracts every message as an ICU string, hashes it, and submits it to the API.
3. The API translates with an LLM, validates that variables, tags and plural structure survived, and caches by hash.
4. Review and edit in the dashboard, then publish to the CDN.
5. The libraries load `{hash: translation}` maps from local files or the CDN at runtime.

[`SPEC.md`](./SPEC.md) is the cross-repo contract: message format, hashing, HTTP API, config file.

## Status

- Nothing is published to npm or PyPI yet. The unscoped npm name `loqua` belongs to someone else, so the CLI is `@loqua/cli`.
- Billing (Stripe) and the GitHub App agent are implemented in the API but switched off on the hosted instance until
  their credentials are added; see `docs/stripe.md` and `docs/github-app.md` in the API repo. Both are tested against mocks only.
- SSO (OIDC) is tested against an in-test identity provider only. SCIM is verified in production.
