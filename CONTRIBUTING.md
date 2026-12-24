# Contributing

Bug reports and ideas are welcome as
[issues](https://github.com/titouanlegourrierec/qr-tracker/issues); report a vulnerability
privately instead ([SECURITY.md](SECURITY.md)). To change the code, set it up with
[docs/development.md](docs/development.md) and read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
first: the worker follows routes → services → repositories with pure helpers in `lib/`, and
the API contract lives in `packages/shared` (Zod schemas), so a change starts there.

## Rules

- **Conventional Commits**, enforced by commitlint (`feat:`, `fix:`, `docs:`, `chore:`…).
- `pnpm check` must pass before every commit (husky + lint-staged run on staged files).
- Never silence a lint rule, skip a test, or use `any` / `@ts-ignore` / `@ts-expect-error`
  to get checks green. A truly unavoidable exception needs an inline justification.
- Tests come with the code: pure logic in `src/lib/` gets unit tests, endpoints integration
  tests in the real Workers runtime, UI Testing Library + MSW tests. Coverage thresholds
  are enforced ([docs/development.md](docs/development.md#tests)).
- Every user-facing string lives in `apps/web/src/i18n/en.ts`, so another language can be
  added later. Code, comments, commits and docs are in English.
- The privacy invariants are non-negotiable: never store or log a raw IP, a full
  user-agent or any persistent identifier
  ([ADR 0003](docs/adr/0003-privacy-visitor-hashing.md)).
- Dependency licenses are checked by `pnpm check` (`scripts/check-licenses.mjs`): code
  shipped to visitors or run by the worker must be permissively licensed, and AGPL/GPL are
  never accepted. A new license is added there, with the reason, in the same PR.

## Dependency updates

Dependabot opens one weekly PR with all minor and patch updates (at least 7 days after
their release), one PR for security fixes, and one PR per major update:

- Minor, patch and security updates merge themselves: the _Dependabot triage_ workflow
  turns on auto-merge, and GitHub merges once `check` and `e2e` pass. A red check keeps the
  PR open for a human. Production follows within a few hours (docs/DEPLOYMENT.md §9).
- Major updates are labelled **major update** with a warning comment and are never merged
  automatically, since they can break things. Merge only when every check is green; a red
  check means the code must be adapted first (e.g. msw 3 renamed `onUnhandledRequest` to
  `onUnhandledFrame`).
- `main` requires branches to be up to date before merging, so two PRs that both touch
  `pnpm-lock.yaml` cannot land one after the other untested (that once left the lockfile
  inconsistent): update or rebase the second one first.
- TypeScript (6.0.x), Vitest (4.1.x) and ua-parser-js (1.x) are pinned on purpose
  ([docs/development.md](docs/development.md#tech-stack)); Dependabot holds back the updates
  that would break them.
