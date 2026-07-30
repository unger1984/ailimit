# Contributing to ailimit

Thanks for helping out. This project is small by design, so please open an issue and discuss anything non-trivial before spending time on code.

## Reporting bugs

Use the [bug report issue template](https://github.com/unger1984/ailimit/issues/new?template=bug_report.yml). Include:

- What you expected and what happened.
- Your Bun version (`bun --version`) and OS.
- The contents of `bun src/main.ts --once` (redact tokens).
- Your config, or at least the relevant provider sections.

## Requesting a new provider

Use the [provider request issue template](https://github.com/unger1984/ailimit/issues/new?template=provider_request.yml). We need to know the API endpoint, how credentials are obtained, and a sample JSON response. Do not start coding a new provider before it is discussed.

## Local development

```bash
bun install
bun test
bun run typecheck
bun src/main.ts --once
```

Keep the diff minimal and focused.

## Branching and commits

Fork the repository and create a branch from `main`:

- `feat/<name>` for features or new providers
- `fix/<name>` for bug fixes
- `docs/<name>` for documentation changes

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` — new feature or provider
- `fix:` — bug fix
- `docs:` — documentation only
- `test:` — tests only
- `refactor:` — code change that neither fixes a bug nor adds a feature
- `chore:` — tooling, config, dependencies

## Pull request rules

- Fill out the pull request template.
- CI must be green (`bun test` and `bun run typecheck`).
- One reviewer approval is required before merge.
- Keep diffs minimal; avoid unrelated refactors.

## Adding a provider

A provider is a self-contained plugin. Follow this contract:

1. Read the type definition in `src/providers/types.ts`.
2. Create one file in `src/providers/<key>.ts` that exports an object with:
   - `key`: provider key (e.g. `openrouter`)
   - `title`: display title (e.g. `OPENROUTER`)
   - `cacheFile`: filename in `/tmp` (e.g. `openrouter-balance-cache`)
   - `async fetch(options): Promise<unknown>` — returns JSON; on failure throws an `Error` with a short English reason the user will see in the panel
   - `view(data, layout): string[]` — returns content lines for the provider block; `layout` is `"horizontal"` or `"vertical"`
3. Add the provider to `src/providers/index.ts`.
4. Add a fixture in `test/fixtures/<key>.json` and assertions in `test/providers.test.ts`.
5. Write a setup guide in `docs/providers/<key>.md`.
6. Add a row to the provider table in `README.md`.
7. Add a commented-out section to `ailimit.example.toml`.
8. Open a PR from a `feat/<key>` branch.

### Style rules

- Strict TypeScript; `bun run typecheck` must pass.
- No runtime dependencies. If you think you absolutely need one, open an issue and talk about it first.
- Code and comments are in English.
- User-visible strings in the panel live in `src/core/strings.ts` and are in English.
- Use formatting helpers from `src/core/format.ts` for bars, time, and token amounts.
