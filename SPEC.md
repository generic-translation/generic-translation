# Generic Translation — shared contract

Generic Translation is an AI-powered internationalization platform: open-source i18n libraries, a CLI,
a hosted translation API with a CDN, a dashboard, and a marketing/docs site.
It is an original product. Do NOT copy the name, logo, copy, or visual design of any
existing company. Write all copy fresh.

This file is the single source of truth for cross-repo contracts. If you must deviate,
record it in your repo's `DEVIATIONS.md` so the integrator can reconcile.

## Layout (parent repo with one git submodule per directory)

| Dir                | Repo (github.com/JacobFV) | Visibility | Package          |
|--------------------|---------------------------|------------|------------------|
| `packages/core`    | `generic-translation-core`              | public     | `@generic-translation/core`    |
| `packages/react`   | `generic-translation-react`             | public     | `@generic-translation/react`   |
| `packages/node`    | `generic-translation-node`              | public     | `@generic-translation/node`    |
| `packages/cli`     | `generic-translation-cli`               | public     | `generic-translation` (bin `generic-translation`) |
| `services/api`     | `generic-translation-api`               | private    | Cloudflare Worker `generic-translation-api` |
| `apps/dashboard`   | `generic-translation-dashboard`         | private    | Cloudflare Worker `generic-translation-dash` |
| `apps/web`         | `generic-translation-web`               | private    | Cloudflare Worker `generic-translation-web` |

Rules for every directory:
- It is a standalone project: own `package.json`, own lockfile, own `node_modules`
  (pnpm, NO root workspace). TypeScript, ESM, Node >= 20. MIT `LICENSE` for public repos.
- Depend on core with `"@generic-translation/core": "link:../core"` (from `packages/*`) or
  `"link:../../packages/core"` (from `apps/*`). `@generic-translation/core` has ZERO runtime dependencies
  and builds to `dist/` (ESM + CJS + `.d.ts`, via tsup). `services/api` does NOT depend on core.
- Only touch files inside your own directory. Do not `git init`, commit, or push — the
  integrator does that. Include a `.gitignore` (node_modules, dist, .wrangler, .env*, .dev.vars).
- Include a `README.md` and real tests (vitest). `pnpm build` and `pnpm test` must pass.
- Never commit secrets.

## URLs

- API: `https://generic-translation-api.jacobfv123.workers.dev`  (DEFAULT_BASE_URL)
- CDN: `https://generic-translation-api.jacobfv123.workers.dev/cdn/{projectId}/{locale}.json`
- Dashboard: `https://generic-translation-dashboard.jacobfv123.workers.dev`
- Web/docs: `https://generic-translation.pages.dev`
- Deploys use `wrangler` v4 with `CLOUDFLARE_ACCOUNT_ID` set in the environment.

## Message format (the only wire format)

Every translatable unit is an **ICU MessageFormat string with numbered tags**:

    Hello <0>{name}</0>, you have {count, plural, one {# message} other {# messages}}.

- Arguments: `{name}`, `{n, number}`, `{n, number, ::currency/USD}`, `{d, date, short|medium|long|full}`,
  `{d, time, short|...}`, `{n, plural, =0 {..} one {..} other {..}}` (with `#` and `offset:`),
  `{n, selectordinal, ...}`, `{x, select, a {..} other {..}}`.
- Tags: `<0>..</0>`, self-closing `<1/>`. Tag names are non-negative integers (React) or
  identifiers (`<b>..</b>`, for hand-written messages).
- Escaping: ICU apostrophe rules (`'{'`, `''`).
- `dataFormat` is `"ICU"` (default) or `"STRING"` (opaque plain text, no parsing).

### Hash

`hash = first 32 hex chars of SHA-256( JSON.stringify([dataFormat, source, context ?? ""]) )` (UTF-8).
The hash is the key in every translation map. `id` is NOT part of the hash.

### Translation map (CDN payload, local files `public/_generic-translation/{locale}.json`)

    { "<hash>": "<translated ICU string>", ... }

Dictionary entries (keyed by user id like `nav.home`) are stored by hash too; the libraries
compute the hash from the source dictionary value (+ optional context).

## `@generic-translation/core` public API (zero deps; works in browsers, Node, Workers)

```ts
// constants
export const DEFAULT_BASE_URL: string;
export const DEFAULT_SOURCE_LOCALE = "en";
export type DataFormat = "ICU" | "STRING";

// hashing (async, WebCrypto) + sync variant (pure-JS sha256) — both MUST give identical output
export function hashSource(input: { source: string; context?: string; dataFormat?: DataFormat }): Promise<string>;
export function hashSourceSync(input: { source: string; context?: string; dataFormat?: DataFormat }): string;

// locales (BCP 47, built on Intl)
export function isValidLocale(locale: string): boolean;
export function standardizeLocale(locale: string): string;            // "en_us" -> "en-US"
export function getLocaleProperties(locale: string, displayLocale?: string): LocaleProperties;
export interface LocaleProperties { code: string; name: string; nativeName: string; languageCode: string;
  languageName: string; regionCode?: string; regionName?: string; scriptCode?: string; emoji: string; direction: "ltr" | "rtl"; }
export function getLocaleName(locale: string, displayLocale?: string): string;
export function getLocaleEmoji(locale: string): string;
export function getLocaleDirection(locale: string): "ltr" | "rtl";
export function isSameLanguage(a: string, b: string): boolean;
export function requiresTranslation(source: string, target: string, approved?: string[]): boolean;
export function determineLocale(requested: string | string[], supported: string[], fallback?: string): string | undefined;
export function parseAcceptLanguage(header: string): string[];        // sorted by q
export const SUPPORTED_LOCALES: string[];                              // 100+ common locales

// formatting (thin, cached Intl wrappers; `locales` = string | string[])
export function formatNum(value: number, opts?: { locales?: string | string[] } & Intl.NumberFormatOptions): string;
export function formatCurrency(value: number, currency: string, opts?: {...}): string;
export function formatDateTime(value: Date | number | string, opts?: { locales?: ... } & Intl.DateTimeFormatOptions): string;
export function formatRelativeTime(value: number, unit: Intl.RelativeTimeFormatUnit, opts?: {...}): string;
export function formatRelativeTimeFromDate(date: Date, opts?: { locales?: ...; now?: Date }): string;
export function formatList(items: string[], opts?: {...}): string;

// ICU
export type MessageNode = /* text | argument | number | date | time | plural | selectordinal | select | tag | pound */;
export function parseMessage(message: string): MessageNode[];          // throws MessageSyntaxError with position
export function validateMessage(message: string): { valid: boolean; error?: string };
export function formatMessage(message: string, values?: Record<string, unknown>, opts?: { locales?: string | string[]; dataFormat?: DataFormat }): string; // tags stripped to inner text unless values[tag] is (chunks: string) => string
export function renderMessage<T>(message: string | MessageNode[], values: Record<string, unknown>,
  opts: { locales?: string | string[]; tag: (name: string, children: (string | T)[], index: number) => T | string }): (string | T)[];
export function extractVariables(message: string): { name: string; type: string }[];
export function extractTags(message: string): string[];
export function messagesCompatible(source: string, translation: string): { ok: boolean; problems: string[] }; // same variables + tags
export function escapeMessage(text: string): string;                   // escape literal text for ICU

// API client
export class GenericTranslation {
  constructor(opts?: { projectId?: string; apiKey?: string; baseUrl?: string; sourceLocale?: string; fetch?: typeof fetch });
  translate(source: string, targetLocale: string, metadata?: { context?: string; dataFormat?: DataFormat; id?: string }): Promise<{ success: boolean; translation?: string; hash: string; error?: string }>;
  translateMany(requests: { source: string; context?: string; dataFormat?: DataFormat; id?: string }[], targetLocale: string): Promise<TranslationResult[]>;
  submitEntries(body: SubmitEntriesBody): Promise<{ jobId: string; total: number; cached: number }>;
  getJob(jobId: string): Promise<Job>;
  waitForJob(jobId: string, opts?: { timeoutMs?: number; intervalMs?: number; onProgress?: (job: Job) => void }): Promise<Job>;
  getTranslations(locale: string, opts?: { branch?: string }): Promise<Record<string, string>>;
  fetchCdn(locale: string): Promise<Record<string, string>>;             // no auth
  publish(opts?: { locales?: string[] }): Promise<{ published: string[] }>;
  uploadFile(body: UploadFileBody): Promise<{ fileId: string; jobId: string }>;
  listFiles(): Promise<FileRecord[]>;
  downloadFile(fileId: string, locale: string): Promise<{ status: "ready" | "pending"; content?: string; fileName: string }>;
  getProject(): Promise<Project>;
}
export class GenericTranslationApiError extends Error { status: number; code: string; }
```

Env vars read by libraries/CLI: `GENERIC_TRANSLATION_PROJECT_ID`, `GENERIC_TRANSLATION_API_KEY`, `GENERIC_TRANSLATION_API_URL`.
API keys must never reach browser bundles in production.

## HTTP API (`services/api`)

JSON everywhere. CORS: allow all origins, headers `authorization, content-type`.
Errors: `{ "error": "human text", "code": "snake_case" }` with proper status
(`invalid_request` 400, `unauthenticated` 401, `permission_missing` 403, `not_found` 404,
`conflict` 409, `rate_limited` 429, `internal` 500).

Auth: `Authorization: Bearer <token>`.
- Session tokens `gt-sess-…` (dashboard users; full access per org role).
- Project API keys `gt-api-…` (shown once; stored hashed). Permissions:
  `project:read`, `project:write`, `files:read`, `files:write`, `context:read`, `context:write`,
  `translations:generate` (runtime), `translations:enqueue` (batch jobs), `translations:write` (edit/publish).
  A project key only works on its own project. `:projectId` may be the literal `current` for key auth.
- Org roles: `owner`, `admin`, `member`, `viewer`.

IDs are prefixed nanoid-style strings: `usr_`, `org_`, `prj_`, `key_`, `job_`, `fil_`, `whk_`, `gls_`.

### Routes

    GET  /                                   -> { name, version, docs }
    GET  /health
    GET  /openapi.json                       -> OpenAPI 3.1 document for everything below

    POST /v1/auth/signup   { email, password, name }      -> { token, user, org }   (creates personal org)
    POST /v1/auth/login    { email, password }            -> { token, user }
    POST /v1/auth/logout
    GET  /v1/me                                           -> { user, orgs: [{...org, role}] }
    PATCH /v1/me           { name?, password? }

    GET/POST   /v1/orgs                        POST { name }
    GET/PATCH/DELETE /v1/orgs/:orgId
    GET/POST   /v1/orgs/:orgId/members         POST { email, role }  (user must exist)
    PATCH/DELETE /v1/orgs/:orgId/members/:userId
    GET  /v1/orgs/:orgId/usage?from&to         -> { totals: { sourceTokens, translatedStrings, cachedStrings, cdnRequests, runtimeRequests }, daily: [{ date, ... }], byProject: [...] }
    GET  /v1/orgs/:orgId/audit?cursor&limit    -> { items: [{ id, actor, action, target, metadata, createdAt }], nextCursor }
    GET/POST   /v1/orgs/:orgId/webhooks        POST { url, events: string[] } -> includes `secret` once
    PATCH/DELETE /v1/orgs/:orgId/webhooks/:webhookId
    GET  /v1/orgs/:orgId/webhooks/:webhookId/deliveries
    POST /v1/orgs/:orgId/webhooks/:webhookId/test

    GET/POST   /v1/orgs/:orgId/projects        POST { name, defaultLocale?, locales? }
    GET/PATCH/DELETE /v1/projects/:projectId   Project = { id, orgId, name, defaultLocale, locales: string[], cdnEnabled: boolean,
                                                 requiresReview: boolean, model: string, createdAt, updatedAt }
    GET  /v1/projects/:projectId/stats         -> { strings, locales: [{ locale, translated, approved, total, percent }], lastPublishedAt, files }

    GET/POST   /v1/projects/:projectId/keys    POST { name, permissions?: string[] } -> { key: "gt-api-…" (once), ...record }
    DELETE     /v1/projects/:projectId/keys/:keyId

    GET/PUT    /v1/projects/:projectId/context  { instructions: string }   (tone/style prompt)
    GET/POST   /v1/projects/:projectId/glossary POST { term, definition?, translations?: { [locale]: string }, caseSensitive?, doNotTranslate? }
    PATCH/DELETE /v1/projects/:projectId/glossary/:termId
    POST /v1/projects/:projectId/glossary/apply -> { jobId }  (re-translate strings containing glossary terms)

    # runtime (synchronous, cached by hash+locale)
    POST /v1/projects/:projectId/translate
         { targetLocale, sourceLocale?, requests: [{ source, context?, dataFormat?, id? }] }   (max 50)
      -> { results: [{ hash, success, translation?, cached, error? }] }

    # batch
    POST /v1/projects/:projectId/entries
         { locales?: string[] (default project locales), sourceLocale?, branch?: string (default "main"), force?: boolean,
           entries: [{ source, context?, dataFormat?, id?, hash? }] }   (max 2000 per call)
      -> { jobId, total, cached }        (total = entries × locales needing work)
    GET  /v1/jobs/:jobId
      -> Job = { id, projectId, type: "entries"|"file"|"glossary", status: "queued"|"running"|"completed"|"failed",
                 total, completed, failed, error?, createdAt, updatedAt, completedAt? }
         (polling this endpoint may also advance processing)
    GET  /v1/projects/:projectId/jobs?limit
    GET  /v1/projects/:projectId/translations/:locale?branch   -> { "<hash>": "<translation>" }   (latest, incl. unpublished)

    # editor
    GET  /v1/projects/:projectId/strings?locale&q&status=all|missing|unreviewed|approved&cursor&limit
      -> { items: [{ hash, source, context, dataFormat, id, translation?: { text, status: "machine"|"edited"|"approved", updatedAt, updatedBy } }], nextCursor, total }
    PUT  /v1/projects/:projectId/strings/:hash/:locale   { text?, approved?: boolean }   (validates ICU compat with source -> 400 `incompatible_message`)
    POST /v1/projects/:projectId/strings/:hash/:locale/retranslate
    GET  /v1/projects/:projectId/strings/:hash/:locale/history
    DELETE /v1/projects/:projectId/strings/:hash

    # files
    POST /v1/projects/:projectId/files   { fileName, fileFormat, content (utf-8 string), locales?, sourceLocale? } -> { fileId, jobId }
         fileFormat: json | yaml | md | mdx | txt | html | srt | po | strings | androidxml | resx | xliff | csv
    GET  /v1/projects/:projectId/files   -> [{ id, fileName, fileFormat, locales: [{ locale, status }], createdAt, updatedAt }]
    GET  /v1/projects/:projectId/files/:fileId/content?locale   -> { status: "ready"|"pending", content?, fileName }   (omit locale => source)
    DELETE /v1/projects/:projectId/files/:fileId

    # publish + CDN
    POST /v1/projects/:projectId/publish  { locales?: string[] } -> { published: string[], version }
    GET  /cdn/:projectId/:locale.json     (public, no auth; ETag + Cache-Control; 404 if cdn disabled/unpublished)
    GET  /cdn/:projectId/manifest.json    -> { projectId, defaultLocale, locales, version, publishedAt }

Webhook events: `job.completed`, `job.failed`, `translation.updated`, `translation.approved`, `project.published`.
Delivery: POST JSON `{ id, type, createdAt, data }` with header `generic-translation-signature: t=<unix>,v1=<hex hmac-sha256 of "<t>.<body>">`.

If `requiresReview` is true, only `approved` translations are published to the CDN.

## Library/CLI config: `generic-translation.config.json` (project root)

```json
{
  "projectId": "prj_…",
  "baseUrl": "https://generic-translation-api.jacobfv123.workers.dev",
  "defaultLocale": "en",
  "locales": ["es", "fr", "ja"],
  "src": ["src/**/*.{ts,tsx,js,jsx}", "app/**/*.{ts,tsx,js,jsx}"],
  "dictionary": "dictionary.json",
  "output": "public/_generic-translation/[locale].json",
  "publish": false,
  "files": { "json": { "include": ["locales/[locale]/*.json"] }, "md": { "include": ["docs/[locale]/**/*.md"] } }
}
```

In `files.*.include`, `[locale]` is replaced by the default locale to find sources and by each
target locale to write outputs.

## JSX serialization (shared by `@generic-translation/react` at runtime and the CLI at build time)

Both must produce byte-identical messages, so the algorithm lives in `@generic-translation/core`:

```ts
export type JsxNode =
  | { type: "text"; value: string }                         // already whitespace-cleaned
  | { type: "element"; children: JsxNode[] }                // any non-Generic Translation element/component/fragment-with-key
  | { type: "var"; kind: "var" | "num" | "currency" | "datetime"; name?: string; currency?: string }
  | { type: "plural"; name?: string; branches: Record<string, JsxNode[]> }   // keys: zero one two few many other
  | { type: "branch"; name?: string; branches: Record<string, JsxNode[]>; fallback: JsxNode[] };
export function serializeJsx(nodes: JsxNode[]): { message: string; variables: string[]; tagCount: number };
export function cleanJsxText(raw: string): string;          // the standard JSX whitespace algorithm (what Babel does to JSXText)
```

Rules implemented by `serializeJsx`:
- Adjacent text nodes merge; text is escaped with `escapeMessage`.
- `element` -> `<N>…</N>` (or `<N/>` when it has no children); N is assigned depth-first in
  document order starting at 0. Plain fragments are transparent (callers flatten them).
- `var` -> `{name}` / `{name, number}` / `{name, number, ::currency/USD}` / `{name, date, medium}`.
  Missing names are auto-assigned `v0`, `v1`, … from one counter in document order.
- `plural` -> `{name, plural, =0 {…} one {…} two {…} few {…} many {…} other {…}}`; name defaults to `n`;
  `zero` maps to `=0`; branches emitted in that fixed order, only those present; `other` is required
  (callers pass the element's children as `other` when no `other` prop exists).
- `branch` -> `{name, select, key {…} … other {fallback}}`; name defaults to `branch`; keys in given order.
- Numbering/naming counters continue through branch contents in emission order.

### React surface (what the CLI scans for)

Imports from `@generic-translation/react` (or `@generic-translation/react/next`, `@generic-translation/react/server`):
- `<T id? context?>…children…</T>`; inside it `<Var name?>`, `<Num name?>`, `<Currency name? currency>`,
  `<DateTime name?>`, `<Plural n name? zero? one? two? few? many? other?>`, `<Branch branch name? {...keys}>`.
  Non-literal `{expr}` children directly inside `<T>` are an error — wrap them in `<Var>`.
  String-literal expressions (`{"text"}`, `{' '}`) count as text.
- `const t = useGenericTranslation()` (client) / `const t = await getGenericTranslation()` (server):
  `t("Hello {name}", { name, $context?: string, $id?: string })` — first arg must be a string literal
  (or no-substitution template literal); it is an ICU message.
- `const d = useDictionary()` / `await getDictionary()`: `d("nav.home", values?)`. Dictionary file is nested JSON whose
  leaves are either `"message"` or `["message", { "context": "…" }]`; ids are dot paths.
- Also: `<GenericTranslationProvider>`, `useLocale()`, `useSetLocale()`, `useLocales()`, `<LocaleSelector>`,
  standalone `<Num>`, `<Currency>`, `<DateTime>`, `<RelativeTime>` formatting components, and `<Tx>` / `tx()` for runtime (on-demand) translation on the server.

# Addendum 2 — publishing, billing, SSO/SCIM, GitHub agent, more frameworks

## Publishing convention (all packages)

- The unscoped npm name `generic-translation` is taken. The CLI package is **`@generic-translation/cli`** (bin still `generic-translation`);
  the documented invocation is `npx @generic-translation/cli <command>` or, once installed as a devDependency, `generic-translation <command>` / `npx generic-translation`.
- Every package is version `0.1.0`, has `publishConfig: { "access": "public" }`, a `files` allow-list,
  `repository`, and a `prepublishOnly` that builds and tests.
- Cross-package deps use real ranges (`"@generic-translation/core": "^0.1.0"`), and local development links come from
  `pnpm-workspace.yaml` `overrides` (e.g. `"@generic-translation/core": "link:../core"`). That file stays settings-only (no `packages:`).
- New directories: `packages/vue` (`@generic-translation/vue`, repo `generic-translation-vue`), `packages/react-native` (`@generic-translation/react-native`,
  repo `generic-translation-react-native`), `packages/tanstack-start` (`@generic-translation/tanstack-start`, repo `generic-translation-tanstack-start`),
  `packages/python` (PyPI `generic-translation`, repo `generic-translation-python`), `packages/integrations` (repo `generic-translation-integrations`:
  `@generic-translation/sanity`, `@generic-translation/storyblok`, `@generic-translation/google-drive`). All public, MIT.

## New API routes

All gated features degrade cleanly: when the relevant secrets are absent the route returns
`501 { code: "<feature>_not_configured" }` and the `GET` status route reports `configured: false`.

### Billing (Stripe; secrets `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`)

Prepaid credits. Usage is priced per 1,000 source tokens; each org gets a free monthly allowance.
When Stripe is not configured the instance is in preview mode and never blocks on credits.

    GET  /v1/orgs/:orgId/billing
      -> { configured, plan: "preview"|"usage", creditsCents, freeAllowance: { tokens, usedTokens, resetsAt },
           rates: { batchPer1kTokensCents, runtimePer1kTokensCents }, autoReload: { enabled, thresholdCents, amountCents },
           transactions: [{ id, type: "topup"|"usage"|"adjustment", amountCents, description, createdAt }] }
    POST /v1/orgs/:orgId/billing/checkout   { amountCents (>= 500), returnUrl } -> { url }
    POST /v1/orgs/:orgId/billing/portal     { returnUrl } -> { url }
    PUT  /v1/orgs/:orgId/billing/auto-reload { enabled, thresholdCents, amountCents }
    POST /webhooks/stripe                   (Stripe-Signature verified; credits the org on checkout.session.completed)

When configured and an org has exhausted both allowance and credits: `402 { code: "credits_insufficient" }` on translate/entries/files.

### SSO (OIDC) and SCIM

    GET/PUT/DELETE /v1/orgs/:orgId/sso   { issuer, clientId, clientSecret (write-only), domains: string[], enforce: boolean, defaultRole }
                                         GET -> { configured, issuer?, clientId?, domains, enforce, defaultRole, redirectUri }
    GET  /v1/auth/sso/discover?email=    -> { sso: boolean, orgId? }
    GET  /v1/auth/sso/start?orgId=&returnTo=   -> 302 to the IdP (authorization code + PKCE, state in KV)
    GET  /v1/auth/sso/callback           -> 302 to `<dashboard>/sso/callback#token=gt-sess-…` (or `#error=…`); JIT-provisions the user into the org
    When `enforce` is true, password login is rejected (`403 sso_required`) for users whose email domain matches.

    POST   /v1/orgs/:orgId/scim/token    -> { token: "gt-scim-…" } (once; stored hashed; rotates)
    DELETE /v1/orgs/:orgId/scim/token
    SCIM 2.0 under /scim/v2/:orgId : ServiceProviderConfig, ResourceTypes, Schemas,
      Users (GET list with `filter=userName eq "…"`, startIndex/count; POST; GET; PUT; PATCH (active, name, role extension); DELETE)
    Bearer `gt-scim-…`. Deactivating/deleting removes org membership and revokes sessions.

### GitHub agent (GitHub App; secrets `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_SLUG`, `GITHUB_WEBHOOK_SECRET`)

    GET  /v1/github/app                         -> { configured, slug?, installUrl? }
    GET  /v1/orgs/:orgId/github/installations   -> [{ installationId, account, repos: [{ fullName, defaultBranch, private }] }]
    POST /v1/orgs/:orgId/github/installations   { installationId }   (called by the dashboard after the GitHub install redirect; verified against GitHub)
    GET  /v1/projects/:projectId/github         -> { configured, connection?: { repo, installationId, baseBranch, configPath, trigger: "push"|"manual", branchPrefix, autoMerge, publish } }
    PUT  /v1/projects/:projectId/github         (same fields)      DELETE to disconnect
    POST /v1/projects/:projectId/github/run     -> { runId }
    GET  /v1/projects/:projectId/github/runs    -> [{ id, status: "queued"|"running"|"completed"|"failed"|"no_changes", trigger, commitSha, prUrl?, error?, stats, createdAt, completedAt? }]
    POST /webhooks/github                       (X-Hub-Signature-256 verified; `push` on the base branch starts a run; `installation` events sync)

A run: read `generic-translation.config.json` and the source files matching `src` from the repo via the GitHub API, extract messages
(same serialization/hashes as the CLI), translate, write `output` locale files (and `files` config outputs) to a branch
`<branchPrefix><baseBranch>`, and open or update a pull request.
