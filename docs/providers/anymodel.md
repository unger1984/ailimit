# AnyModel provider

## What it shows

Remaining token balance on anymodel.org followed by its USD equivalent at $0.05 per million tokens.
There are no usage windows.

## Credentials

1. Environment variable: `ANYMODEL_API_KEY`.
2. Fallback file: `~/.omp/agent/models.yml` — the `apiKey` value under the `anymodel` section.

## How to obtain / refresh credentials

- Set `ANYMODEL_API_KEY` in your environment.
- Or add the AnyModel API key to `~/.omp/agent/models.yml` under the `anymodel` section.

## Configuration

```toml
[providers.anymodel]
enabled = true
color = "190;130;175"
# env_key = "ANYMODEL_API_KEY"
# models_yml = "~/.omp/agent/models.yml"
# balance_url = "https://anymodel.org/v1/balance"
```

## Troubleshooting

| Message | Meaning | Fix |
|---|---|---|
| `no API key (~/.omp/agent/models.yml)` | No `ANYMODEL_API_KEY` environment variable and no AnyModel key in `models.yml`. | Set the environment variable or add the key to `~/.omp/agent/models.yml`. |
| `network unreachable` | The request to `anymodel.org` failed or returned an unexpected body. | Check your network connection and that the API key is valid. |

The remaining balance is colored:
- red when below 5 M tokens,
- gold when below 20 M tokens,
- sage otherwise.

If the API reports `unlimited: true`, the panel shows `unlimited`.
