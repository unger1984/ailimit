# ailimit

[English](README.md) | Русский

[![CI](https://github.com/unger1984/ailimit/actions/workflows/ci.yml/badge.svg)](https://github.com/unger1984/ailimit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Отдельная терминальная панель, которая показывает рейт-лимиты и остатки балансов нескольких LLM-провайдеров в одном месте. Держите её в соседней панели терминала рядом с AI-агентом вместо того, чтобы искать отдельную статус-строку в каждом CLI.

У каждого агентского CLI (Claude Code, Kimi CLI, Codex, …) своя маленькая статус-строка. `ailimit` собирает те же цифры в одну панель — с одной клавишей обновления, одним лейаутом и одним местом, куда смотреть.

<p align="center">
  <img src="docs/img/vertical.png" alt="Вертикальный лейаут">
  <img src="docs/img/horizontal.png" width="300" alt="Горизонтальный лейаут">
</p>

## Возможности

- Шесть провайдеров из коробки: Claude, Kimi, FreeModel, AnyModel, Codex, OpenRouter.
- Два лейаута: горизонтальный (одна строка на провайдера) и вертикальный (блок провайдера с окнами с отступом); `auto` выбирает подходящий под ширину терминала.
- Событийный цикл: ноль CPU в простое; кадр перерисовывается только по нажатию клавиши, таймеру или завершению запроса.
- Общие кэши в `/tmp`, совпадающие со статус-строками агентов, которые у вас, возможно, уже есть; каждое обновление выполняет реальный запрос и откатывается на последний удачный кэш только при ошибке.
- Настраиваемые порядок провайдеров, цвета заголовков, глобальный интервал обновления и индивидуальные интервалы через TOML-конфиг.
- Никаких рантайм-зависимостей, кроме Bun; плагинная архитектура для добавления новых провайдеров.
- Фоновая проверка новых релизов с подсказкой в заголовке и самообновление через `ailimit update`.

## Требования

- У готовых бинарников нет рантайм-зависимостей
- [Bun](https://bun.sh) >= 1.3 — только для запуска или сборки из исходников
- macOS нужен для обращения провайдера **Claude** к Keychain; на других платформах используется fallback на `~/.claude/.credentials.json`
- Остальные провайдеры кроссплатформенны

## Установка

**macOS / Linux:**

```bash
curl -fsSL https://raw.githubusercontent.com/unger1984/ailimit/main/install.sh | sh
```

**Windows (PowerShell):**

```powershell
irm https://raw.githubusercontent.com/unger1984/ailimit/main/install.ps1 | iex
```

Инсталлер определяет ОС и архитектуру, скачивает подходящий готовый бинарник из последнего GitHub-релиза, проверяет его SHA-256 чек-сумму и устанавливает его как `ailimit`:

- macOS / Linux: `~/.local/bin/ailimit` (переопределяется через `AILIMIT_INSTALL_DIR`)
- Windows: `%LOCALAPPDATA%\Programs\ailimit\ailimit.exe`, автоматически добавляется в пользовательский PATH

Чтобы установить конкретный релиз вместо последнего, задайте `AILIMIT_VERSION` (например, `AILIMIT_VERSION=v0.2.0`).

### Из исходников

```bash
git clone https://github.com/unger1984/ailimit.git
cd ailimit
bun install
bun run build   # собирает автономный бинарник dist/ailimit
```

## Быстрый старт

Создайте конфиг по умолчанию:

```bash
ailimit --init
```

Это запишет `~/.config/ailimit/config.toml` с прокомментированными значениями по умолчанию. Все провайдеры включены из коробки; отредактируйте файл, чтобы отключить или переупорядочить их, затем запустите:

```bash
ailimit
```

## Использование

```bash
ailimit           # цикл, обновление каждые 60 с (или как настроено)
ailimit --once    # однократный рендер и выход
ailimit 30        # интервал обновления в секундах (минимум 15)
ailimit --init    # записать конфиг по умолчанию и выйти
ailimit update    # скачать последний релиз и заменить бинарник
ailimit --version # напечатать версию
```

При запуске из исходников замените `ailimit` на `bun src/main.ts`.

## Обновление

При каждом запуске — и в цикле, и с `--once` — панель проверяет GitHub на наличие нового релиза (не чаще раза в 6 часов, результат кэшируется в `/tmp`; сбои сети проходят молча). Когда он есть, в заголовке появляется подсказка: `AILimit · 14:32:07 · update v0.2.0 → run: ailimit update`.

- `ailimit update` скачивает последний релиз, проверяет его SHA-256 чек-сумму и заменяет бинарник на месте. На Windows замена применяется при выходе процесса.
- Либо повторно запустите однострочник инсталлера из раздела [Установка](#установка) — он всегда скачивает последний релиз.
- Самообновление работает только для установленного бинарника; из исходников используйте `git pull`.

## Конфигурация

Конфиг читается в следующем порядке; берётся первый найденный:

1. `$AILIMIT_CONFIG` (полный путь к TOML-файлу)
2. `~/.config/ailimit/config.toml`
3. `./ailimit.toml`
4. встроенные значения по умолчанию

Неизвестные ключи игнорируются.

### Опции верхнего уровня

| Ключ | Тип | По умолчанию | Описание |
|---|---|---|---|
| `interval` | number | `60` | Секунды между обновлениями; минимум `15`. |
| `layout` | string | `"auto"` | `"auto"`, `"horizontal"` или `"vertical"`. |
| `layout_h_min` | number | `90` | В режиме `auto` использовать горизонтальный лейаут, когда ширина терминала ≥ этого значения. |
| `order` | array of strings | `["codex","claude","kimi","freemodel","anymodel","openrouter"]` | Провайдеры для показа, по порядку. Провайдер, которого нет в списке, не показывается, даже если включён. |

Каждая секция `[providers.<key>]` может также задать `interval`, переопределяющий глобальный интервал обновления для этого провайдера. Провайдер с переопределением использует собственный таймер.

### Секция провайдера `[providers.<key>]`

У каждого провайдера есть `enabled` (bool) и `color` — имя (`gold`, `red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `purple`, `pink`, `gray`, `white`) или произвольный `"R;G;B"` truecolor; пустая строка = жирный белый — плюс специфичные для провайдера переопределения.

| Ключ | `enabled` по умолчанию | `color` по умолчанию | Переопределения |
|---|---|---|---|
| `[providers.claude]` | `true` | `"gold"` | `use_keychain` (bool), `credentials_file` (string) |
| `[providers.kimi]` | `true` | `"blue"` | `env_keys` (array), `credentials_file` (string), `base_url` (string) |
| `[providers.freemodel]` | `true` | `"green"` | `session_file` (string), `usage_url` (string) |
| `[providers.anymodel]` | `true` | `"pink"` | `env_key` (string), `models_yml` (string), `balance_url` (string) |
| `[providers.codex]` | `true` | `"purple"` | `auth_file` (string), `usage_url` (string) |
| `[providers.openrouter]` | `true` | `"teal"` | `env_key` (string), `db_file` (string), `credits_url` (string) |

Полностью прокомментированный файл — см. [ailimit.example.toml](ailimit.example.toml).

## Провайдеры

Все провайдеры включены по умолчанию; любой можно отключить через `enabled = false` в его секции конфига.

| Провайдер | Что показывает | Источник credentials | Документация |
|---|---|---|---|
| Claude | окна использования Anthropic 5 ч / 7 д | macOS Keychain `"Claude Code-credentials"`, fallback `~/.claude/.credentials.json` | [docs/providers/claude.md](docs/providers/claude.md) |
| Kimi | окна использования 5 ч / 7 д / месяц | env `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` / `KIMI_API_KEY`, fallback `~/.kimi-code/credentials/kimi-code.json` | [docs/providers/kimi.md](docs/providers/kimi.md) |
| FreeModel | окна использования 5 ч / 7 д | `FREEMODEL_SESSION` в `~/.claude/freemodel-session.env` | [docs/providers/freemodel.md](docs/providers/freemodel.md) |
| AnyModel | остаток токенов на балансе | env `ANYMODEL_API_KEY`, fallback `apiKey` в `~/.omp/agent/models.yml` | [docs/providers/anymodel.md](docs/providers/anymodel.md) |
| Codex | окна использования из ответа API | `~/.codex/auth.json` | [docs/providers/codex.md](docs/providers/codex.md) |
| OpenRouter | остаток кредитов в USD | env `OPENROUTER_API_KEY`, fallback SQLite `~/.omp/agent/agent.db` | [docs/providers/openrouter.md](docs/providers/openrouter.md) |

### Credentials

Каждый провайдер берёт credential из агентского CLI, которым вы уже пользуетесь, — ручная настройка не нужна, если соответствующий CLI установлен и выполнен вход. Когда поиск не удаётся, строка провайдера показывает ошибку (например, `no token`) вместо данных; остальная панель продолжает работать.

Порядок поиска и переопределения по провайдерам:

- **Claude** — нужен OAuth access token, созданный при входе в CLI `claude`. Сначала смотрит в macOS Keychain-запись `"Claude Code-credentials"`, затем в JSON-поле `claudeAiOauth.accessToken` файла `credentials_file` (по умолчанию `~/.claude/.credentials.json`). Переопределения: `use_keychain = false`, чтобы пропустить попытку обращения к Keychain (рекомендуется на Linux), `credentials_file` — чтобы указать другой путь.
- **Kimi** — первая непустая переменная из `env_keys` (по умолчанию `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `KIMI_API_KEY`), затем `access_token` из `credentials_file` (по умолчанию `~/.kimi-code/credentials/kimi-code.json`); его `expires_at` проверяется, поэтому при сообщении об истёкшем токене войдите заново в Kimi CLI. API-эндпоинт — `base_url` (по умолчанию `https://api.kimi.com/coding/v1`); когда он не задан, переменная окружения `KIMI_BASE_URL` имеет приоритет над встроенным значением.
- **FreeModel** — сессионная cookie: `session_file` (по умолчанию `~/.claude/freemodel-session.env`) должен содержать строку `FREEMODEL_SESSION=<значение cookie>`, которая отправляется как cookie `bm_session` на `usage_url`. Обновить cookie: `bash ~/.claude/fm-cookie.sh`.
- **AnyModel** — переменная окружения с именем из `env_key` (по умолчанию `ANYMODEL_API_KEY`), затем строка `apiKey:` внутри секции `anymodel:` файла `models_yml` (по умолчанию `~/.omp/agent/models.yml`).
- **Codex** — `auth_file` (по умолчанию `~/.codex/auth.json`): JSON, записанный `codex` при входе, поля `tokens.access_token` и `tokens.account_id`. Когда панель сообщает об истёкшем токене, запустите `codex` снова, чтобы обновить вход.
- **OpenRouter** — переменная окружения с именем из `env_key` (по умолчанию `OPENROUTER_API_KEY`), затем база SQLite `db_file` (по умолчанию `~/.omp/agent/agent.db`, таблица `auth_credentials`), используемая OMP.

## Горячие клавиши

| Клавиша | Действие |
|---|---|
| `Ctrl+O` | Обновить всех провайдеров сейчас и перезапустить их таймеры обратного отсчёта |
| `Ctrl+C` | Выход |

В заголовке показано время последнего завершённого обновления: `AILimit · HH:MM:SS`. Рядом с именем провайдера появляется `*`, пока его запрос выполняется.

## Как это устроено

- Главный цикл спит, пока не будет нажата клавиша, не истечёт таймер обновления провайдера или не завершится фоновый запрос.
- Весь кадр собирается в памяти и записывается одной операцией записи, чтобы избежать мерцания.
- Данные провайдеров кэшируются в `/tmp`-файлах, общих со статус-строками агентов (`claude-usage-cache`, `kimi-usage-cache`, `freemodel-usage-cache`, `anymodel-balance-cache`, `codex-usage-cache`, `openrouter-balance-cache`). Каждое обновление выполняет реальный запрос; предыдущий кэш сохраняется как fallback и показывается только при ошибке запроса.
- Цвета процентов: `>80` коралловый, `>50` золотой, иначе шалфейный. Шкалы — 5 ячеек (`▰▱`).
- Время до сброса отображается как `3h12m`, `4d2h`, `<1m` или `now`.
- Количества токенов округляются вниз с запятой в десятичных (`36,2K`, `5,99M`).

## Участие в разработке

См. [CONTRIBUTING.md](CONTRIBUTING.md). Добавление провайдера следует небольшому плагинному контракту: один исходный файл, одна строка в реестре, один фикстура и одна страница документации.

## Лицензия

MIT. Полный текст — в [LICENSE](LICENSE).
