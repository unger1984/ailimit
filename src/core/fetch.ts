/**
 * Data layer: shared /tmp caches (same files the agent status lines use)
 * and per-provider error markers in /tmp/ailimit-fetch/.
 * A refresh always performs a real fetch; a successful response replaces
 * the cache atomically, while a preserved old cache serves as fallback
 * for the panel until the next successful fetch. Retries happen inside
 * each fetch before the final failure is recorded.
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, renameSync } from "node:fs";
import type { Provider, ProviderOptions } from "../providers/types.ts";
import { UI } from "./strings.ts";

export const FETCH_ATTEMPTS = 3;
export const RETRY_DELAY_MS = 1000;
export const FETCH_DIR = "/tmp/ailimit-fetch";

export interface ProviderState {
  /** Cached raw JSON, when a cache file exists. */
  data: unknown | null;
  /** Last failure reason, when the last fetch failed and no cache exists. */
  error: string | null;
  /** A fetch is currently in flight. */
  loading: boolean;
}

const inFlight = new Set<string>();

function errorFile(key: string): string {
  return `${FETCH_DIR}/${key}.err`;
}

function readCache(cacheFile: string): unknown | null {
  try {
    return JSON.parse(readFileSync(cacheFile, "utf-8"));
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fetch one provider with retries; updates cache/error files. */
async function fetchOne(
  provider: Provider,
  options: ProviderOptions,
  onTick?: () => void,
  retryDelayMs: number = RETRY_DELAY_MS,
): Promise<void> {
  if (inFlight.has(provider.key)) return;
  inFlight.add(provider.key);
  onTick?.();
  try {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt++) {
      try {
        const data = await provider.fetch(options);
        const tmp = `${provider.cacheFile}.tmp`;
        writeFileSync(tmp, JSON.stringify(data));
        renameSync(tmp, provider.cacheFile);
        rmSync(errorFile(provider.key), { force: true });
        return;
      } catch (err) {
        lastErr = err;
        if (attempt < FETCH_ATTEMPTS && retryDelayMs > 0) await sleep(retryDelayMs);
      }
    }
    mkdirSync(FETCH_DIR, { recursive: true });
    const reason = lastErr instanceof Error && lastErr.message ? lastErr.message : UI.unavailable;
    writeFileSync(errorFile(provider.key), reason);
  } finally {
    inFlight.delete(provider.key);
    onTick?.();
  }
}

/** Refresh all given providers in parallel and settle before returning. */
export async function refreshAll(
  providers: readonly Provider[],
  optionsOf: (p: Provider) => ProviderOptions,
  onTick?: () => void,
  retryDelayMs: number = RETRY_DELAY_MS,
): Promise<void> {
  await Promise.all(providers.map((p) => fetchOne(p, optionsOf(p), onTick, retryDelayMs)));
}

/** True while any provider fetch (including retries) is in flight. */
export function anyLoading(): boolean {
  return inFlight.size > 0;
}

/** Current renderable state of a provider from cache/error markers. */
export function providerState(provider: Provider): ProviderState {
  const data = existsSync(provider.cacheFile) ? readCache(provider.cacheFile) : null;
  let error: string | null = null;
  try {
    error = readFileSync(errorFile(provider.key), "utf-8") || null;
  } catch {
    error = null;
  }
  return { data, error, loading: inFlight.has(provider.key) };
}
