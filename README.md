# ailimit

English | [Русский](README.ru.md)

[![CI](https://github.com/unger1984/ailimit/actions/workflows/ci.yml/badge.svg)](https://github.com/unger1984/ailimit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Standalone terminal panel that shows rate limits and remaining balances for multiple LLM providers in one place. Run it in a terminal pane next to your AI agent instead of hunting for a separate status line in every CLI.

Every agent CLI (Claude Code, Kimi CLI, Codex, …) ships its own little status line. `ailimit` pulls those same numbers into one panel, with one refresh key, one layout, and one place to look.

<p align="center">
  <img src="docs/img/vertical.png" alt="Vertical layout">
  <img src="docs/img/horizontal.png" width="300" alt="Horizontal layout">
</p>

## Features

- Six providers out of the box: Claude, Kimi, FreeModel, AnyModel, Codex, OpenRouter.
- Two layouts: horizontal (one row per provider) and vertical (provider block with indented windows); `auto` picks the best fit for terminal width.
- Event-driven loop: zero CPU while idle; the frame is redrawn only on keypress, timer, or fetch completion.
- Shared `/tmp` caches that line up with the agent status lines you may already have; every refresh performs a real fetch and only falls back to the last good cache on failure.
- Customizable provider order, header colors, global refresh interval, and per-provider interval overrides via TOML config.
- No runtime dependencies outside Bun; plugin-style architecture for adding new providers.
- Background release check with a hint in the title and `ailimit update` self-update.

## Requirements

- Prebuilt binaries have no runtime dependencies
- [Bun](https://bun.sh) >= 1.3 — only to run or build from source
- macOS is required for the **Claude** provider's Keychain lookup; on other platforms it falls back to `~/.claude/.credentials.json`
- Other providers are cross-platform

## Install

**macOS / Linux:**

```bash
curl -fsSL https://raw.githubusercontent.com/unger1984/ailimit/main/install.sh | sh
```

**Windows (PowerShell):**

```powershell
irm https://raw.githubusercontent.com/unger1984/ailimit/main/install.ps1 | iex
```

The installer detects your OS and architecture, downloads the matching prebuilt binary from the latest GitHub release, verifies its SHA-256 checksum, and installs it as `ailimit`:

- macOS / Linux: `~/.local/bin/ailimit` (override with `AILIMIT_INSTALL_DIR`)
- Windows: `%LOCALAPPDATA%\Programs\ailimit\ailimit.exe`, added to the user PATH automatically

To install a specific release instead of the latest, set `AILIMIT_VERSION` (e.g. `AILIMIT_VERSION=v0.2.0`).

### From source

```bash
git clone https://github.com/unger1984/ailimit.git
cd ailimit
bun install
bun run build   # produces a standalone dist/ailimit binary
```

## Quick start

Create the default config:

```bash
ailimit --init
```

This writes `~/.config/ailimit/config.toml` with annotated defaults. All providers are enabled out of the box; edit the file to disable or reorder them, then run:

```bash
ailimit
```

## Usage

```bash
ailimit           # loop, refresh every 60 s (or as configured)
ailimit --once    # single render and exit
ailimit 30        # refresh interval in seconds (minimum 15)
ailimit --init    # write default config and exit
ailimit update    # download the latest release and replace the binary
ailimit --version # print the version
```

From source, replace `ailimit` with `bun src/main.ts`.

## Updating

On every startup — the loop and `--once` alike — the panel checks GitHub for a newer release (at most once every 6 hours, cached in `/tmp`; network failures are silent). When one exists, the title shows a hint: `AILimit · 14:32:07 · update v0.2.0 → run: ailimit update`.

- `ailimit update` downloads the latest release, verifies its SHA-256 checksum, and replaces the binary in place. On Windows the swap is applied when the process exits.
- Or re-run the installer one-liner from [Install](#install) — it always fetches the latest release.
- Self-update works only for the installed binary; from source use `git pull`.

## Configuration

Config is read in this order; the first found wins:

1. `$AILIMIT_CONFIG` (full path to a TOML file)
2. `~/.config/ailimit/config.toml`
3. `./ailimit.toml`
4. built-in defaults

Unknown keys are ignored.

### Top-level options

| Key            | Type             | Default                                                         | Description                                                                              |
| -------------- | ---------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `interval`     | number           | `60`                                                            | Seconds between refreshes; minimum `15`.                                                 |
| `layout`       | string           | `"auto"`                                                        | `"auto"`, `"horizontal"`, or `"vertical"`.                                               |
| `layout_h_min` | number           | `90`                                                            | In `auto`, use horizontal when terminal width ≥ this.                                    |
| `order`        | array of strings | `["codex","claude","kimi","freemodel","anymodel","openrouter"]` | Providers to show, in order. A provider not listed here is never shown, even if enabled. |

Each `[providers.<key>]` section may also set `interval` to override the global refresh interval for that provider. A provider with an override uses its own timer.

### Per-provider section `[providers.<key>]`

Each provider has `enabled` (bool) and `color` — a name (`gold`, `red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `purple`, `pink`, `gray`, `white`) or a custom `"R;G;B"` truecolor; empty string = bold white — plus provider-specific overrides.

| Key                      | Default `enabled` | Default `color` | Overrides                                                            |
| ------------------------ | ----------------- | --------------- | -------------------------------------------------------------------- |
| `[providers.claude]`     | `true`            | `"gold"`        | `use_keychain` (bool), `credentials_file` (string)                   |
| `[providers.kimi]`       | `true`            | `"blue"`        | `env_keys` (array), `credentials_file` (string), `base_url` (string) |
| `[providers.freemodel]`  | `true`            | `"green"`       | `session_file` (string), `usage_url` (string)                        |
| `[providers.anymodel]`   | `true`            | `"pink"`        | `env_key` (string), `models_yml` (string), `balance_url` (string)    |
| `[providers.codex]`      | `true`            | `"purple"`      | `auth_file` (string), `usage_url` (string)                           |
| `[providers.openrouter]` | `true`            | `"teal"`        | `env_key` (string), `db_file` (string), `credits_url` (string)       |

See [ailimit.example.toml](ailimit.example.toml) for a fully annotated file.

## Providers

All providers are enabled by default; disable any of them with `enabled = false` in its config section.

| Provider   | What it shows                     | Credential source                                                                                                     | Docs                                                         |
| ---------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Claude     | 5 h / 7 d Anthropic usage windows | macOS Keychain `"Claude Code-credentials"`, fallback `~/.claude/.credentials.json`                                    | [docs/providers/claude.md](docs/providers/claude.md)         |
| Kimi       | 5 h / 7 d / month usage windows   | env `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` / `KIMI_API_KEY`, fallback `~/.kimi-code/credentials/kimi-code.json` | [docs/providers/kimi.md](docs/providers/kimi.md)             |
| FreeModel  | 5 h / 7 d usage windows           | `FREEMODEL_SESSION` in `~/.claude/freemodel-session.env`                                                              | [docs/providers/freemodel.md](docs/providers/freemodel.md)   |
| AnyModel   | remaining token balance           | env `ANYMODEL_API_KEY`, fallback `apiKey` in `~/.omp/agent/models.yml`                                                | [docs/providers/anymodel.md](docs/providers/anymodel.md)     |
| Codex      | usage windows from API response   | `~/.codex/auth.json`                                                                                                  | [docs/providers/codex.md](docs/providers/codex.md)           |
| OpenRouter | remaining credit in USD           | env `OPENROUTER_API_KEY`, fallback SQLite `~/.omp/agent/agent.db`                                                     | [docs/providers/openrouter.md](docs/providers/openrouter.md) |

### Credentials

Each provider resolves its credential from the agent CLI you already use — no manual setup is needed when the corresponding CLI is installed and logged in. When lookup fails, the provider row shows an error (e.g. `no token`) instead of data; the rest of the panel keeps working.

Lookup order and overrides per provider:

- **Claude** — needs the OAuth access token created when you log in with the `claude` CLI. Looks first in the macOS Keychain item `"Claude Code-credentials"`, then in the JSON field `claudeAiOauth.accessToken` of `credentials_file` (default `~/.claude/.credentials.json`). Overrides: `use_keychain = false` to skip the Keychain attempt (recommended on Linux), `credentials_file` to point elsewhere.
- **Kimi** — first non-empty variable from `env_keys` (default `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `KIMI_API_KEY`), then `access_token` from `credentials_file` (default `~/.kimi-code/credentials/kimi-code.json`); its `expires_at` is checked, so log in again in Kimi CLI when the panel reports an expired token. The API endpoint is `base_url` (default `https://api.kimi.com/coding/v1`); when unset, the `KIMI_BASE_URL` environment variable takes precedence over the built-in default.
- **FreeModel** — a session cookie: `session_file` (default `~/.claude/freemodel-session.env`) must contain a line `FREEMODEL_SESSION=<cookie value>`, which is sent as the `bm_session` cookie to `usage_url`. Refresh the cookie with `bash ~/.claude/fm-cookie.sh`.
- **AnyModel** — environment variable named by `env_key` (default `ANYMODEL_API_KEY`), then the `apiKey:` line inside the `anymodel:` section of `models_yml` (default `~/.omp/agent/models.yml`).
- **Codex** — `auth_file` (default `~/.codex/auth.json`): the JSON written by `codex` on login, fields `tokens.access_token` and `tokens.account_id`. When the panel reports an expired token, run `codex` again to refresh the login.
- **OpenRouter** — environment variable named by `env_key` (default `OPENROUTER_API_KEY`), then the SQLite database `db_file` (default `~/.omp/agent/agent.db`, table `auth_credentials`) used by OMP.

## Keyboard shortcuts

| Key      | Action                                                           |
| -------- | ---------------------------------------------------------------- |
| `Ctrl+O` | Refresh all providers now and restart their countdown timers     |
| `Ctrl+C` | Quit                                                             |

The title shows the time of the last completed refresh: `AILimit · HH:MM:SS`. A `*` appears next to a provider name while its fetch is in flight.

## How it works

- The main loop sleeps until a key is pressed, a provider's refresh timer expires, or a background fetch finishes.
- The whole frame is built in memory and written in a single write to avoid flicker.
- Provider data is cached in `/tmp` files shared with agent status lines (`claude-usage-cache`, `kimi-usage-cache`, `freemodel-usage-cache`, `anymodel-balance-cache`, `codex-usage-cache`, `openrouter-balance-cache`). Every refresh performs a real fetch; the previous cache is kept as fallback and shown only when the fetch fails.
- Percent colors: `>80` coral, `>50` gold, otherwise sage. Bars are 5 cells (`▰▱`).
- Reset times render as `3h12m`, `4d2h`, `<1m`, or `now`.
- Token amounts are floored with comma decimals (`36,2K`, `5,99M`).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Provider additions follow a small plugin contract: one source file, one registry line, one fixture, and one docs page.

## License

MIT. See [LICENSE](LICENSE) for the full text.
