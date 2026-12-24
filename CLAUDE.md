# CLAUDE.md

QR code generator with anonymous scan analytics. pnpm monorepo: static React SPA on GitHub
Pages + Cloudflare Worker (Hono + D1) on the free tier. Design: `docs/ARCHITECTURE.md`;
setup and tests: `docs/development.md`; operations: `docs/DEPLOYMENT.md` (`docs/README.md`
indexes them; `docs/PLAN.md` is the historical pre-implementation plan).

## Commands

| Command         | What                                                                         |
| --------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`      | Worker (`wrangler dev`, :8787) + web (`vite`, :5173) in parallel             |
| `pnpm check`    | format → lint → typecheck → licenses → tests (must pass before every commit) |
| `pnpm test:e2e` | Playwright (boots worker with fresh D1 + builds/serves SPA on :4173)         |
| `pnpm build`    | Build all packages                                                           |

## Conventions

- Conventional Commits (enforced by commitlint). One commit per milestone minimum.
- Everything is **English** — code, comments, commits, docs and UI strings. UI strings
  are centralized in `apps/web/src/i18n/en.ts`. User guide: `docs/user-guide.md`.
- Never disable lint rules / skip tests / use `any` / `@ts-ignore` / `@ts-expect-error` to
  make checks pass. Justify any truly unavoidable exception inline.
- Worker layering: routes → services → repositories; pure logic in `src/lib/` (unit-tested).
- All API bodies validated with Zod schemas from `@qr-tracker/shared` (single source of truth).
- Errors: `{ "error": { "code": string, "message": string } }`.

## Architecture summary

- `packages/shared` — Zod schemas, types, constants. Consumed as TypeScript source
  (`exports` → `./src/index.ts`); bundlers (wrangler, vite, vitest) compile it directly.
- `apps/worker` — Hono routes; D1 via Wrangler migrations (`apps/worker/migrations/`);
  daily cron (salt rotation, scan purge, rate-limit cleanup). Redirect: `GET /r/:slug` →
  302 + `Cache-Control: no-store`, scan recorded in `ctx.waitUntil()`.
- `apps/web` — Vite + React SPA, **HashRouter** (`#/stats/:slug/:key` — the secret key must
  only ever live in the URL fragment). Vite `base: '/qr-tracker/'`.

## Gotchas

- **TypeScript is pinned to 6.0.x**: typescript-eslint peer range is `>=4.8.4 <6.1.0`
  (TS 7 = Go rewrite, unsupported). Don't bump TS without checking typescript-eslint.
- **Vitest stays on 4.1.x, pinned exactly** (4.1.12 now): `@cloudflare/vitest-plugin`
  requires `^4.1.0` and `@vitest/coverage-istanbul` pins its peer exactly, so both move
  together (Dependabot groups them). Don't bump to Vitest 5. `@testing-library/jest-dom` 8
  needs Vitest 5, so it stays on 7.x (Dependabot ignores its majors) until the pin lifts.
- Coverage in workerd only works with the **istanbul** provider (no native V8 coverage).
- `ua-parser-js` must stay on **v1.x** (MIT); v2 is AGPL and prohibited.
- Privacy invariants: never store or log raw IPs, full user-agent strings, or any
  persistent identifier. Visitor hashes use a daily rotated salt.
- Node ≥ 25 does not bundle Corepack. Local setup: Node 24 (`.nvmrc`) or `npm i -g pnpm`.
- Node ≥ 25 also ships an experimental global `localStorage` that shadows jsdom's in web
  tests — `apps/web/test/setup.ts` restores the real one; use `window.localStorage` in code.
- Destinations are stored as `validateTargetUrl(...).url.href`, never the raw input
  (`https:/host` passes validation but resolves against the worker in `Location`).
- Workers invocation logs are off on purpose (`wrangler.jsonc`): they would log IPs and
  user-agents. Never pass personal data to `log()`/`logError()` either — including abuse
  report details (free text), which also stay out of CI logs (`admin.mjs --fail-if-any`).
- Link status is three-valued in the API: `active` / `disabled` (owner) / `blocked`
  (admin only; redirect serves 410 for both non-active states). In D1, `status` holds only
  the owner's choice and `blocked_at` the operator block — use `effectiveStatus(row)`,
  never write `'blocked'` to `status`, and keep owner updates guarded (`updateLinkAsOwner`).
- Two keys per link: the secret key (owner) and an optional read-only key (`view_hash`).
  Read endpoints use `authorizeLinkRead` (either key, returns `access`); anything that
  changes the link or its keys uses `authorizeLink` (secret key only). Never widen a write
  endpoint to `authorizeLinkRead`.
- Production `ALLOWED_ORIGINS` (`wrangler.jsonc`) has no localhost: local origins live in
  `.dev.vars` (appended by `apps/worker/scripts/ensure-dev-vars.mjs`) and in
  `vitest.config.ts` bindings.
- API request bodies are capped at 32 KiB (`lib/body-limit.ts`, derived from the schema
  limits; 413 `PAYLOAD_TOO_LARGE`). A new JSON endpoint or request field goes into
  `MAX_BODY_BYTES_BY_REQUEST`, with its worst case in `test/body-limit-lib.test.ts`.
- `statsResponse.topIsps` is deprecated and always `[]` (ISPs dropped in 1.3.0, migration
  0004); it stays only for SPA bundles cached from earlier releases — remove it later.
- react-hooks v7 lint (React Compiler rules): no synchronous setState inside effects, no
  property access on hook-returned objects holding refs during render (destructure them).
- Confirmations go through `useConfirm` (an in-page `<dialog>`), never `window.confirm`;
  give the confirm button a name distinct from the button that opened it. jsdom has no
  `showModal()`/`scrollIntoView()`: `apps/web/test/setup.ts` stubs them.
- E2E runs 3 Playwright projects (desktop Chrome, mobile Safari, mobile Chrome) against one
  local worker, so `playwright.config.ts` starts it with `--var RATE_LIMIT_MULTIPLIER:10`
  (all browsers share one IP). Production keeps `RATE_LIMIT_MULTIPLIER` at 1.
- `main` has a ruleset ("main: checks must pass"): `check` + `e2e` required, branches up to
  date, no force push or deletion, no bypass. Everything lands through a PR, releases too.
  Dependabot minor/patch/security PRs auto-merge (`.github/workflows/dependabot.yml`); that
  merge uses GITHUB_TOKEN, so no push event starts Deploy: Monitor's deploy-catch-up does.
- `pnpm check` includes `scripts/check-licenses.mjs`: a new dependency under an unlisted
  license fails it. Never add AGPL/GPL; extend the allowlist only with a stated reason.
- If an E2E run is interrupted, orphaned servers can block ports 8787/4173. Clean with:
  `pkill -f "wrangler.js dev"; pkill -f workerd; lsof -ti :4173 | xargs kill -9`
  (a plain `pkill -f "wrangler dev"` does NOT match the real command line).
- An empty `VITE_API_URL`/`VITE_TURNSTILE_SITE_KEY` falls back to localhost/test-key with
  a build warning (first-deploy circularity: the worker URL exists only after deploy #1).
- Turnstile dev/test keys (always pass): sitekey `1x00000000000000000000AA`,
  secret `1x0000000000000000000000000000000AA` (see `.dev.vars.example`).
