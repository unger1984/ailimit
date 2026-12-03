# Changelog

All notable changes to ailimit are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
uses [Semantic Versioning](https://semver.org/).

## 0.1.5

### Added

- AnyModel shows the USD equivalent next to its remaining token balance.

## [0.1.4] - 2026-08-03

### Added

- `ailimit update` shows live download progress (MB and percent from
  `Content-Length`) instead of a static note; the one-line note remains
  when stdout is not a TTY.

### Fixed

- Kimi 5h/7d windows at 0% are shown again: the API omits `used` when
  nothing was consumed, so the windows were hidden instead of rendering
  `0%`; usage now falls back to `limit - remaining`.
- A long-running panel now notices new releases without a restart: the
  release check previously ran only once at startup; it now rides along
  with provider refreshes (still at most once every 6 h).

## [0.1.3] - 2026-07-30

### Fixed

- Self-update no longer fails with `The operation timed out.` on slow or
  throttled connections: release binaries are 60–90 MB and the 30 s download
  timeout was unreachable; the cap is now 15 minutes and acts only as a
  stall guard.
- Download failures now report a clear message (`download failed: slow or
  unstable connection to GitHub — try again`) instead of the raw timeout
  error, and `ailimit update` prints a progress note before the download
  starts.

## [0.1.2] - 2026-07-30

### Fixed

- A freshly reset usage window no longer renders as `NaN%`: when an API
  returns a limit without `used`, `pctOf` and every provider (kimi, claude,
  codex, freemodel, openrouter) now treat the value as unknown instead of
  propagating `NaN`.
- OpenRouter balance no longer shows `$NaN` on a malformed `total_usage`.

### Added

- The release check now also runs on `ailimit --once` (in parallel with
  provider fetches), so the update hint in the title works in one-shot mode
  too. Network failures remain silent.

## [0.1.1] - 2026-07-30

### Added

- Windows ARM64 release build and `install.ps1` support for it.

### Fixed

- The darwin-x64 release build moved to the `macos-15-intel` runner after
  GitHub retired `macos-13`.

## [0.1.0] - 2026-07-30

### Added

- Initial release: a terminal panel with per-provider usage windows and
  balances (Claude, Kimi, Codex, Freemodel, AnyModel, OpenRouter), TOML
  config, horizontal/vertical layouts, background release check, and
  `ailimit update` self-update with SHA-256 verification.

[0.1.4]: https://github.com/unger1984/ailimit/releases/tag/v0.1.4
[0.1.3]: https://github.com/unger1984/ailimit/releases/tag/v0.1.3
[0.1.2]: https://github.com/unger1984/ailimit/releases/tag/v0.1.2
[0.1.1]: https://github.com/unger1984/ailimit/releases/tag/v0.1.1
[0.1.0]: https://github.com/unger1984/ailimit/releases/tag/v0.1.0
