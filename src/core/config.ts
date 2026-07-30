/**
 * Configuration: ~/.config/ailimit/config.toml (auto-created on first run),
 * TOML parsed with Bun's built-in parser. Search order:
 * $AILIMIT_CONFIG → ~/.config/ailimit/config.toml → ./ailimit.toml → defaults.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ProviderOptions } from "../providers/types.ts";

export interface Config {
  /** Seconds between refreshes (minimum 15). */
  interval: number;
  layout: "auto" | "horizontal" | "vertical";
  /** auto: terminal width that selects the horizontal layout. */
  layoutHMin: number;
  /** Render order; a provider absent from this list is never shown. */
  order: string[];
  providers: Record<string, ProviderOptions>;
}

export const CONFIG_DIR = join(homedir(), ".config", "ailimit");
export const CONFIG_FILE = join(CONFIG_DIR, "config.toml");

/** Default header colors (names from NAMED_COLORS) and enabled flags. */
const PROVIDER_DEFAULTS: Record<string, ProviderOptions> = {
  claude: { enabled: true, color: "gold" },
  kimi: { enabled: true, color: "blue" },
  freemodel: { enabled: true, color: "green" },
  anymodel: { enabled: true, color: "pink" },
  codex: { enabled: true, color: "purple" },
  openrouter: { enabled: true, color: "teal" },
};

export const DEFAULTS: Config = {
  interval: 60,
  layout: "auto",
  layoutHMin: 90,
  order: ["codex", "claude", "kimi", "freemodel", "anymodel", "openrouter"],
  providers: PROVIDER_DEFAULTS,
};

/** Annotated default config written on first run / --init. */
export const DEFAULT_CONFIG_TEXT = `# ailimit configuration
# Docs: https://github.com/unger1984/ailimit#configuration

# Seconds between refreshes (minimum 15). Each provider can override this.
interval = 60

# Layout: "auto" | "horizontal" | "vertical".
# auto picks horizontal when the terminal is at least layout_h_min columns wide.
layout = "auto"
layout_h_min = 90

# Render order, top to bottom. A provider missing from this list is never
# shown, even when enabled below.
order = ["codex", "claude", "kimi", "freemodel", "anymodel", "openrouter"]

# Per-provider sections: enabled + header color + optional interval override
# and credential-source overrides (commented out = built-in defaults).
# color: a name — gold, red, orange, yellow, green, teal, cyan, blue,
# purple, pink, gray, white — or a custom "R;G;B" (empty = bold white).
# Detailed setup guides: docs/providers/<name>.md in the repo.

# --- Claude ---------------------------------------------------------------
# Anthropic 5h / 7d usage windows for your Claude Code login.
# Needs the OAuth access token created when you log in with the claude CLI.
# Token lookup order:
#   1. macOS Keychain item "Claude Code-credentials" (when use_keychain is
#      true — the default; macOS only, failures fall through silently).
#   2. JSON file credentials_file, field claudeAiOauth.accessToken.
# On Linux set use_keychain = false to skip the Keychain attempt.
[providers.claude]
enabled = true
color = "gold"
# interval = 120
# use_keychain = true
# credentials_file = "~/.claude/.credentials.json"

# --- Kimi -----------------------------------------------------------------
# Kimi 5h / 7d / monthly usage windows.
# Token lookup order:
#   1. First non-empty environment variable from env_keys.
#   2. JSON file credentials_file, field access_token. Its expires_at is
#      checked — log in again in Kimi CLI when it reports "token expired".
# The API base is base_url; when unset, the KIMI_BASE_URL environment
# variable is used, then the built-in default.
[providers.kimi]
enabled = true
color = "blue"
# interval = 120
# env_keys = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "KIMI_API_KEY"]
# credentials_file = "~/.kimi-code/credentials/kimi-code.json"
# base_url = "https://api.kimi.com/coding/v1"

# --- FreeModel ------------------------------------------------------------
# FreeModel 5h / 7d usage windows.
# Needs a session cookie: session_file must contain a line
#   FREEMODEL_SESSION=<cookie value>
# which is sent as the bm_session cookie to usage_url.
# Refresh the cookie with: bash ~/.claude/fm-cookie.sh
[providers.freemodel]
enabled = true
color = "green"
# interval = 120
# session_file = "~/.claude/freemodel-session.env"
# usage_url = "https://freemodel.dev/api/usage"

# --- AnyModel -------------------------------------------------------------
# Remaining AnyModel token balance.
# API key lookup order:
#   1. Environment variable named by env_key.
#   2. models_yml: the "apiKey:" line inside the "  anymodel:" section.
[providers.anymodel]
enabled = true
color = "pink"
# interval = 120
# env_key = "ANYMODEL_API_KEY"
# models_yml = "~/.omp/agent/models.yml"
# balance_url = "https://anymodel.org/v1/balance"

# --- Codex ----------------------------------------------------------------
# Usage windows returned by the ChatGPT backend.
# Needs auth_file: the JSON written by codex on login, fields
# tokens.access_token and tokens.account_id. When the panel reports
# "token expired", run codex again to refresh the login.
[providers.codex]
enabled = true
color = "purple"
# interval = 120
# auth_file = "~/.codex/auth.json"
# usage_url = "https://chatgpt.com/backend-api/wham/usage"

# --- OpenRouter -----------------------------------------------------------
# Remaining OpenRouter credit in USD.
# API key lookup order:
#   1. Environment variable named by env_key.
#   2. SQLite database db_file (OMP agent.db), table auth_credentials.
[providers.openrouter]
enabled = true
color = "teal"
# interval = 120
# env_key = "OPENROUTER_API_KEY"
# db_file = "~/.omp/agent/agent.db"
# credits_url = "https://openrouter.ai/api/v1/credits"
`;

/** Candidate config paths in priority order; empty entries are skipped. */
function candidates(): string[] {
  return [
    process.env.AILIMIT_CONFIG ?? "",
    CONFIG_FILE,
    join(process.cwd(), "ailimit.toml"),
  ].filter(Boolean);
}

/** First existing config path, or null when none exists. */
export function findConfigFile(): string | null {
  for (const p of candidates()) {
    if (existsSync(p)) return p;
  }
  return null;
}

/** Create ~/.config/ailimit/config.toml with annotated defaults. Returns the path. */
export function initConfigFile(): string {
  mkdirSync(CONFIG_DIR, { recursive: true });
  if (!existsSync(CONFIG_FILE)) writeFileSync(CONFIG_FILE, DEFAULT_CONFIG_TEXT);
  return CONFIG_FILE;
}

export function loadConfig(): Config {
  const file = findConfigFile();
  if (!file) return structuredClone(DEFAULTS);
  const raw = Bun.TOML.parse(readFileSync(file, "utf-8"));
  return mergeConfig(raw);
}

/** Merge untyped TOML data over the defaults, ignoring unknown/bad values. */
export function mergeConfig(raw: unknown): Config {
  const cfg = structuredClone(DEFAULTS);
  if (typeof raw !== "object" || raw === null) return cfg;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.interval === "number") cfg.interval = Math.max(15, Math.floor(obj.interval));
  if (obj.layout === "auto" || obj.layout === "horizontal" || obj.layout === "vertical") {
    cfg.layout = obj.layout;
  }
  if (typeof obj.layout_h_min === "number" && obj.layout_h_min > 0) {
    cfg.layoutHMin = Math.floor(obj.layout_h_min);
  }
  if (Array.isArray(obj.order) && obj.order.every((x) => typeof x === "string")) {
    cfg.order = obj.order as string[];
  }

  if (typeof obj.providers === "object" && obj.providers !== null) {
    for (const [key, value] of Object.entries(obj.providers as Record<string, unknown>)) {
      if (typeof value !== "object" || value === null) continue;
      const base = cfg.providers[key] ?? { enabled: false };
      const section = value as Record<string, unknown>;
      const merged: ProviderOptions = { ...base, ...section };
      if (typeof section.enabled === "boolean") merged.enabled = section.enabled;
      else merged.enabled = base.enabled;
      if (typeof section.color === "string") merged.color = section.color;
      if (typeof section.interval === "number") merged.interval = Math.max(15, Math.floor(section.interval));
      else if (base.interval !== undefined) merged.interval = base.interval;
      else delete merged.interval;
      cfg.providers[key] = merged;
    }
  }
  return cfg;
}
