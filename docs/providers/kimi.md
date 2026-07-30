# Kimi provider

## What it shows

Moonshot Kimi for Coding usage windows: 5 h, 7 d, and month utilization percentages.

## Credentials

1. Environment variables, checked in order: `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `KIMI_API_KEY`.
2. Fallback file: `~/.kimi-code/credentials/kimi-code.json` (Kimi CLI OAuth file).

The OAuth file must not be expired; `expires_at` is checked.

## How to obtain / refresh credentials

- Set one of the environment variables listed above.
- Or log in with the Kimi CLI, which writes `~/.kimi-code/credentials/kimi-code.json`.

## Configuration

```toml
[providers.kimi]
enabled = true
color = "blue"
# env_keys = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "KIMI_API_KEY"]
# credentials_file = "~/.kimi-code/credentials/kimi-code.json"
# base_url = "https://api.kimi.com/coding/v1"
```

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `Kimi OAuth token expired — log in again in Kimi CLI` | The OAuth token in `~/.kimi-code/credentials/kimi-code.json` has expired. | Re-login in Kimi CLI to refresh the token. |
| `no token` | No environment variable or credentials file found. | Set `KIMI_API_KEY` or another supported variable, or log in via Kimi CLI. |
| `network unreachable` | The request to `api.kimi.com` failed or returned an unexpected body. | Check your network connection and that your token is valid. |
