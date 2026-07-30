# FreeModel provider

## What it shows

freemodel.dev usage windows: 5 h and 7 d utilization percentages with time until each window resets.

## Credentials

- File: `~/.claude/freemodel-session.env`
- Variable: `FREEMODEL_SESSION=<cookie>`

The cookie is sent as `Cookie: bm_session=<value>`.

## How to obtain / refresh credentials

Run the cookie refresh script provided by your FreeModel setup:

```bash
bash ~/.claude/fm-cookie.sh
```

## Configuration

```toml
[providers.freemodel]
enabled = true
color = "130;190;130"
# session_file = "~/.claude/freemodel-session.env"
# usage_url = "https://freemodel.dev/api/usage"
```

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `no cookie (~/.claude/freemodel-session.env)` | The session file is missing or does not contain `FREEMODEL_SESSION`. | Run `bash ~/.claude/fm-cookie.sh` to refresh the session file. |
| `session cookie stale → run bash ~/.claude/fm-cookie.sh` | The server rejected the session cookie (stale). | Run `bash ~/.claude/fm-cookie.sh` to generate a fresh cookie. |
| `network unreachable` | All 3 retries failed or the response was unusable. | Check your network connection and verify the cookie is fresh. |
