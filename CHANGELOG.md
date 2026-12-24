# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.5.0] - 2026-12-24

### Added

- **Download a QR code again** at any time: PNG and SVG from its dashboard, PNG from each
  card in My QR codes (before, only right after creating it).
- **Print a poster**: the QR code in large with a headline, an optional line of text and the
  website it leads to, printed or saved as a PDF from the browser.
- **Example dashboard** (`#/demo`) with made-up data, linked from the create page, which
  also explains in three steps how the service works.
- **Open a dashboard link from My QR codes**, and add a dashboard opened from a link to My QR
  codes in that browser.
- `https://` is added to a destination typed without it (`example.org/page`), when creating
  a QR code and when changing its destination.
- Each page names the browser tab, and keyboard and screen-reader focus moves to the new
  page after a navigation.
- API: each found entry of `POST /api/links/summaries` carries the code's current
  `targetUrl`.
- Minor, patch and security Dependabot updates merge themselves once `check` and `e2e` are
  green (a ruleset on `main` requires them); major updates still wait for a human. Version
  updates are proposed 7 days after their release, and the hourly _Monitor_ starts _Deploy_
  when `main` is ahead of production.

### Changed

- **After creating a QR code**, the page puts the QR code and its downloads first, then one
  thing to keep: the private dashboard link (the bare secret key is folded away), with
  "Open the dashboard" and "Create another QR code" to go on.
- **Dashboard**: a header says which QR code it is, where it leads, and offers the downloads
  and a "Manage" button; the numbers come right after a one-line period choice (7 days, 30
  days, all time, custom dates), with bots, the CSV export and the time zone under "More
  options". A QR code never scanned says so instead of showing empty charts.
- **My QR codes** shows one card per code (QR code, name, destination, scans, last scan,
  status) instead of a table that scrolled sideways on phones. "Export/Import (JSON)" became
  "Save a backup" / "Restore a backup", with a word on why it matters.
- The menu has two entries, Create and My QR codes: the "Statistics" page (code and key
  typed separately) is still at `#/stats`, linked from My QR codes.
- Confirmations (delete, remove from the list, replace or revoke a read-only link) open an
  in-page dialog that names the action, instead of the browser's `confirm()`.
- Plainer wording: "QR code link" for the short link, "dashboard link" for the private
  statistics link, "Visitors" with a one-line explanation.
- Dependencies: wrangler 4.173, `@cloudflare/vitest-plugin` 1.11, Vite 8.4, Playwright 1.66,
  React Router 8.5.4, ESLint 10.16, typescript-eslint 8.75, Prettier 3.10, jsdom 31 (web
  tests) and other minor and patch updates; GitHub Actions `setup-node` 7.2 and
  `pnpm/action-setup` 6.1.1.
- **Worker**: Hono 5.0.3 (major release: ESM only, about half the size). The API, the
  redirects and the `/api/*` middleware behave as before.
- Shared schemas use zod's `error` option instead of the deprecated `message` (same
  messages).
- Dependabot groups security fixes into one pull request, like version updates, and no
  longer proposes `@testing-library/jest-dom` 8: it needs Vitest 5, and the tests stay on
  Vitest 4.1 for Cloudflare's test plugin.
- The _Dependabot triage_ workflow (labels major updates) runs on `pull_request`: GitHub now
  blocks `pull_request_target` on public repositories by default, so every run failed to
  start.

### Security

- **Worker**: Hono 4.13.26 fixes several advisories, among them a router flaw that could skip
  wildcard middleware (the worker's `/api/*` CORS and body-size cap) for some paths.
- Build and test tooling, not in the shipped code: Vite 8.4.2 (its dev server could run
  remote code when exposed on the network), parse5 8.1.1, ws 8.23.1, cross-spawn 7.1.2,
  es-toolkit 1.54.0 and minimatch 11 everywhere (the last minimatch 10 copy came with an
  outdated duplicate of typescript-eslint's utilities).

## [1.4.1] - 2026-11-09

### Changed

- The documentation is reorganized: a shorter README presents the project, and `docs/`
  gathers the rest, with an index (`docs/README.md`), a development guide
  (`docs/development.md`: setup, commands, tests) and the current API and data model in
  `docs/ARCHITECTURE.md`. `docs/PLAN.md` is kept as the historical pre-implementation plan.

### Security

- The worker refuses API request bodies over 32 KiB with `413 PAYLOAD_TOO_LARGE` before
  parsing them. Until now any body up to the Cloudflare limit (100 MB on the free plan, in a
  128 MB isolate) was read and parsed in full before the schemas' length limits ran. The cap
  is derived from the shared schema limits (`apps/worker/src/lib/body-limit.ts`): the
  largest valid request, a new link with every field at its maximum length, is ≈ 18.8 KB.
  An oversized `Content-Length` is refused before the rate limiter and without reading the
  body; a body sent without one is read up to the cap at most.

## [1.4.0] - 2026-11-09

### Added

- Hourly **Monitor** workflow: checks the worker, its database and the web app, and fails
  (GitHub e-mails the owner) once a free-plan daily quota passes 70 % — Worker requests,
  D1 rows read or written (`scripts/check-usage.mjs`, docs/DEPLOYMENT.md §12).
- **License gate** in `pnpm check` (`scripts/check-licenses.mjs`): shipped code must be
  permissively licensed, AGPL/GPL are refused everywhere.
- End-to-end tests also run on **mobile Safari (WebKit)** and **mobile Chrome**.
- `SECURITY.md`: how to report a vulnerability privately.
- docs/DEPLOYMENT.md §13: backups and restore with D1 Time Travel and `wrangler d1 export`.

### Changed

- New `RATE_LIMIT_MULTIPLIER` worker variable (1 in production): the E2E run raises it
  because all its browsers share one local IP.
- Dependencies: Vitest 4.1.12, Playwright 1.64, wrangler 4.156, React 19.3.1, React
  Router 8.5 and other minor and patch updates; GitHub Actions `setup-node` 7.1.

### Removed

- The unused `app.close` UI string.

### Security

- zod 4.6.7 everywhere (GHSA-mrhx-c7xc-m3w5: memory exhaustion while validating oversized
  constrained collections). The worker and the web app have run 4.6.7 in production since
  the 2026-11-08 dependency update; the last affected copy, used only by lint tooling, is
  gone from the lockfile.

## [1.3.0] - 2026-10-11

### Added

- **My QR codes** shows each code's number of scans, its last scan and whether it is
  disabled or blocked, from one request for the whole list
  (`POST /api/links/summaries`, keys in the body).
- The **Statistics** page accepts the pasted private link: no need to type the 43-character
  key.
- A **Retry** button when statistics or scan counts fail to load, a confirmation after a QR
  code is deleted, and a message when copying or creating the QR image fails.
- **Read-only link** to share a QR code's statistics: it opens the dashboard and the CSV
  export but cannot change, disable or delete the QR code. The owner creates, replaces or
  revokes it from the management panel (`POST`/`DELETE /api/links/:slug/view-key`, migration
  0005); "My QR codes" keeps it with the code and in the JSON export.
- The web app refuses to run inside a frame on another site (clickjacking protection, since
  GitHub Pages cannot send `frame-ancestors`).

### Changed

- The CSV export reads its date filters in the dashboard's time zone (new `tz` parameter,
  default Europe/Paris like the stats), so a "7 days" export holds the scans the dashboard
  counts. Scan times in the file stay in UTC.
- "Unique visitors" is now "Visitors (unique per day)", with a note on why someone who
  scans on several days counts several times.
- The dashboard names the time zone it uses, and dates follow the browser's language
  settings instead of a fixed British format.
- Timezone parameters are canonicalized (`eUrOpE/pArIs` → `Europe/Paris`) and the worker's
  formatter cache is bounded.
- Production CORS allows only the GitHub Pages origin: the localhost origins moved to
  `.dev.vars`, and `pnpm dev` appends new example settings to an existing `.dev.vars`.

### Removed

- The visitor's network operator (ISP) is no longer collected: the `as_organization` column
  is dropped with every stored value (migration 0004) and left the CSV export. The
  deprecated `topIsps` stats field stays, always empty, for web app versions cached before
  this release.

## [1.2.0] - 2026-10-09

### Added

- **Report abuse** page: anyone can report a QR code from its short link, with no account
  and without being identified. The worker's `/` and `/report` lead there. Operators triage
  with `node scripts/admin.mjs reports | disable | dismiss`, and a daily workflow e-mails
  them (through a failed run) while reports are waiting.
- Destinations are checked against Google Safe Browsing on creation and on every change of
  destination, once a `SAFE_BROWSING_API_KEY` secret is set (docs/DEPLOYMENT.md §11).
- "I have saved my secret key somewhere safe" confirmation: until it is ticked, closing or
  reloading the page asks for confirmation.
- **Legal notice** page (footer): publisher and contact, hosts, data controller, legal
  basis and data-protection rights. The privacy page now gives the contact e-mail for
  data requests instead of GitHub issues.

### Changed

- Lifting an operator block restores the owner's own choice: a link its owner had paused
  stays paused (blocks now live in their own `blocked_at` column, migration 0003).
- Top cities are ranked per country and shown as "City, Country": Paris, France and
  Paris, Texas no longer merge into one row.
- Each daily salt is deleted a few minutes after its day ends (cron moved to 00:05 UTC);
  it used to survive about 51 hours.
- Production deploys now wait for the end-to-end tests too; the _CI_ workflow runs on pull
  requests only.
- Dependabot pull requests that bump a major version are labelled "major update" with a
  warning comment, and TypeScript minor updates are held back (typescript-eslint supports
  TS < 6.1 only).
- The creation page now says so when the browser could not keep the QR code in
  "My QR codes" (private browsing, full storage), instead of claiming it was saved.
- Copy buttons are named after what they copy, and keyboard focus moves to the result after
  creating a QR code.

### Fixed

- Emptying a date field and pressing Apply now removes that bound instead of keeping the
  previous filter.
- A slow statistics response for an older filter can no longer overwrite a newer one.
- HEAD requests (link checkers) are no longer counted as scans.
- An owner request racing an operator block can no longer undo it.

## [1.1.0] - 2026-10-05

### Added

- World map navigation: zoom with the buttons, Ctrl/⌘ + scroll, trackpad pinch,
  two-finger pinch on touch screens or double-click, and drag to move.

### Changed

- Statistics layout: "Scans per day" and "Scans per hour" side by side; the map spans the
  full width, with Countries and Cities side by side below it.
- The world map is now SVG drawn with d3-geo instead of chartjs-chart-geo: sharp at any
  zoom level and lighter to download.

### Fixed

- Map tooltips showed "undefined" instead of the country name.
- Destinations are now stored normalized: a URL typed with a single slash
  (`https:/example.com`) passed validation but sent scanners to a 404 on the worker, and
  could be used to make a link redirect to itself.
- A stats or export request with `to=9999-12-31` looped until the worker was killed; query
  dates are now limited to 2000-01-01…2099-12-31 and the date pickers stop at today.
- The "link disabled" page (410) could stay cached in Chrome after the link was re-enabled;
  the 404/410 pages are now `no-store`.
- Opening another link's private URL from a dashboard kept the previous link's form state:
  saving could write link A's destination into link B.
- Deployments from `main` failed since 2026-09-29: two separately merged dependency
  updates had left the lockfile inconsistent.

### Security

- Workers invocation logs are disabled: they recorded every request, including IP
  addresses and full user-agents, for 3 days.
- If D1 is unavailable (outage or exhausted daily quota), redirects fall back to the last
  known state of recently scanned links instead of failing, and unknown links get a 503
  page. See docs/DEPLOYMENT.md §10 for flood protection beyond the free plan.

## [1.0.0] - 2026-09-28

First public release.

### Added

- QR code creation for any public http(s) URL, protected by Cloudflare Turnstile, with
  PNG (print) and SVG downloads, a short link and a private statistics link.
- Per-link secret keys: 256-bit, shown once, stored only as a SHA-256 hash, and kept in
  the URL fragment (never sent to the server in a path or query string).
- `GET /r/:slug` redirect (302, `no-store`) with asynchronous anonymous scan tracking:
  coarse location, device/OS/browser families, language, bot flagging and daily-salted
  visitor hashes — no IP addresses, no full user-agents, no persistent identifiers.
- Statistics dashboard: totals, scans over time, world map of scan locations, top
  countries and cities, hour-of-day and day-of-week patterns, devices, operating
  systems, browsers and languages; date ranges, timezone-aware bucketing, bot filter
  and CSV export.
- Link management with the secret key: change the destination without reprinting,
  disable/re-enable, permanent delete (link and scans).
- "My QR codes" list stored in the browser only, with JSON export/import.
- Admin kill switch (`blocked` status the owner cannot lift) with a CLI
  (`scripts/admin.mjs`).
- Daily maintenance cron: salt rotation, 12-month scan retention, rate-limit cleanup.
- D1-backed rate limiting keyed by salted IP hashes.
- Light/dark themes, self-hosted font, privacy page, and an accessible table
  alternative for every chart.
- CI (format, lint, typecheck, unit/integration tests with coverage, Playwright E2E)
  and a deploy pipeline (D1 migrations → worker → GitHub Pages → production smoke test).

[Unreleased]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.5.0...HEAD
[1.5.0]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/titouanlegourrierec/qr-tracker/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/titouanlegourrierec/qr-tracker/releases/tag/v1.0.0
