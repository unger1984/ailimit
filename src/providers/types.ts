/**
 * Provider plugin contract.
 *
 * Adding a provider = one file in src/providers/ + one line in
 * src/providers/index.ts. See CONTRIBUTING.md for the full guide.
 */

/** Per-provider section of the config file ([providers.<key>]). */
export interface ProviderOptions {
  enabled: boolean;
  /** Header color as "R;G;B"; empty/omitted = bold white. */
  color?: string;
  /** Refresh interval override in seconds (minimum 15). */
  interval?: number;
  /** Provider-specific overrides (credential paths, URLs, env key names). */
  [key: string]: unknown;
}

export interface Provider {
  /** Config key and cache file stem, e.g. "kimi". */
  key: string;
  /** Panel heading, e.g. "KIMI". */
  title: string;
  /**
   * Shared cache file in /tmp (same names as the status-line caches,
   * so the panel and agent status lines share fetched data).
   */
  cacheFile: string;
  /**
   * Fetch raw JSON from the provider API.
   * Resolve credentials inside, honoring overrides from `options`.
   * On failure throw `Error` with a short Russian reason — it is shown
   * in the panel as-is.
   */
  fetch(options: ProviderOptions): Promise<unknown>;
  /**
   * Render cached JSON into content lines (without the provider heading —
   * the core draws it with the configured color). Lines may contain ANSI
   * codes; use helpers from src/core/format.ts for bars and colors.
   * In "horizontal" layout return a single line (windows side by side),
   * in "vertical" one line per window.
   */
  view(data: unknown, layout: "horizontal" | "vertical"): string[];
}

/** Read a string option with a fallback (config values are untyped TOML). */
export function optString(options: ProviderOptions, key: string, fallback: string): string {
  const v = options[key];
  return typeof v === "string" && v !== "" ? v : fallback;
}

/** Read a boolean option with a fallback. */
export function optBool(options: ProviderOptions, key: string, fallback: boolean): boolean {
  const v = options[key];
  return typeof v === "boolean" ? v : fallback;
}

/** Read a string-array option with a fallback. */
export function optStringArray(options: ProviderOptions, key: string, fallback: string[]): string[] {
  const v = options[key];
  return Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : fallback;
}
