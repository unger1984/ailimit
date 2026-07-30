# Codex provider

## What it shows

OpenAI Codex (ChatGPT login) usage windows returned by the ChatGPT backend API.

## Credentials

- File: `~/.codex/auth.json`
- Fields: `tokens.access_token` (and `tokens.account_id` for the `ChatGPT-Account-Id` header).

## How to obtain / refresh credentials

Run the Codex CLI and complete the login flow:

```bash
codex
```

This will prompt you to authenticate if needed and refresh `~/.codex/auth.json`.

## Configuration

```toml
[providers.codex]
enabled = true
color = "175;130;190"
# auth_file = "~/.codex/auth.json"
# usage_url = "https://chatgpt.com/backend-api/wham/usage"
```

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `no token (~/.codex/auth.json)` | The auth file is missing or does not contain `tokens.access_token`. | Run `codex` to create or refresh the file. |
| `Codex token expired — run codex to refresh` | The server returned HTTP 401 or 403. | Run `codex` to refresh the access token. |
| `network unreachable` | The request to `chatgpt.com` failed or returned an unexpected body. | Check your network connection and that you are logged in. |
