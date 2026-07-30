# OpenRouter provider

## What it shows

Remaining OpenRouter credit in USD, calculated as `total_credits − total_usage`.

## Credentials

1. Environment variable: `OPENROUTER_API_KEY`.
2. Fallback SQLite database: `~/.omp/agent/agent.db`
   - Query: `json_extract(data,'$.key')` from `auth_credentials` where `provider='openrouter'`, `credential_type='api_key'`, and `disabled_cause IS NULL`.

## How to obtain / refresh credentials

- Set `OPENROUTER_API_KEY` in your environment.
- Or store the key in the OMP agent database at `~/.omp/agent/agent.db`.

## Configuration

```toml
[providers.openrouter]
enabled = true
color = "100;185;185"
# env_key = "OPENROUTER_API_KEY"
# db_file = "~/.omp/agent/agent.db"
# credits_url = "https://openrouter.ai/api/v1/credits"
```

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `no API key (OMP agent.db)` | No `OPENROUTER_API_KEY` environment variable and no usable key found in the database. | Set the environment variable or add the key to `~/.omp/agent/agent.db`. |
| `network unreachable` | The request to `openrouter.ai` failed or returned an unexpected body. | Check your network connection and that the key is valid. |

The remaining credit is colored:
- red when below $1,
- gold when below $5,
- sage otherwise.
