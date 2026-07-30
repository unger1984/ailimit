# Claude provider

## What it shows

Anthropic subscription usage windows: 5 h and 7 d utilization percentages with time until each window resets.

## Credentials

1. **macOS Keychain** entry `Claude Code-credentials` (preferred).
2. Fallback file: `~/.claude/.credentials.json`.

The token used is `claudeAiOauth.accessToken`.

## How to obtain / refresh credentials

- If you use Claude Code on macOS, the Keychain entry is created automatically when you log in.
- To refresh the fallback file, open Claude Code and run any action that requires authentication.

## Configuration

```toml
[providers.claude]
enabled = true
color = "gold"
# use_keychain = true
# credentials_file = "~/.claude/.credentials.json"
```

Set `use_keychain = false` on Linux to skip the Keychain attempt and go straight to the credentials file.

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `no token` | No Keychain entry or fallback credentials file was found. | Log in to Claude Code on macOS, or ensure `~/.claude/.credentials.json` exists and contains a valid `claudeAiOauth.accessToken`. |
| `network unreachable` | The request to `api.anthropic.com` failed or returned an unexpected body. | Check your network connection and that your subscription is active. |
