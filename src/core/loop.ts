/**
 * Event loop: the process sleeps until one of three events — a keypress
 * (Ctrl+O refreshes, Ctrl+C quits), a provider's refresh timer fires,
 * or a refresh finishes. Each provider has its own timer so per-provider
 * intervals are honored. While any fetch is in flight a slow spinner
 * interval redraws the panel; when idle there are no redraws: zero CPU.
 */

import type { Config } from "./config.ts";
import type { Provider, ProviderOptions } from "../providers/types.ts";
import { anyLoading, refreshAll } from "./fetch.ts";
import { refreshUpdateCheck } from "./version.ts";
import { buildFrame, drawFrame, resolveLayout, terminalColumns, SPINNER_FRAMES } from "./render.ts";

export interface ActiveProvider {
  provider: Provider;
  options: ProviderOptions;
}

const KEY_REFRESH = "\x0f"; // Ctrl+O
const KEY_QUIT = "\x03"; // Ctrl+C arrives as a byte in raw mode
const SPIN_TICK_MS = 100;

function providerInterval(options: ProviderOptions, fallback: number): number {
  return Math.max(15, (options.interval as number | undefined) ?? fallback);
}

export async function runLoop(config: Config, active: readonly ActiveProvider[]): Promise<void> {
  let updatedAt = new Date();
  let spinTick = 0;
  let spinner: ReturnType<typeof setInterval> | null = null;
  const draw = () => {
    drawFrame(buildFrame(config, active, resolveLayout(config, terminalColumns()), updatedAt, spinTick));
  };
  // Animate the spinner only while at least one fetch is in flight.
  const syncSpinner = () => {
    if (anyLoading() && !spinner) {
      spinner = setInterval(() => {
        spinTick = (spinTick + 1) % SPINNER_FRAMES.length;
        draw();
      }, SPIN_TICK_MS);
    } else if (!anyLoading() && spinner) {
      clearInterval(spinner);
      spinner = null;
    }
  };
  const redraw = () => {
    draw();
    syncSpinner();
  };
  const refresh = async (providers: readonly Provider[]) => {
    // TTL-throttled (6 h), so a long-running panel still notices new releases.
    void refreshUpdateCheck();
    await refreshAll(
      providers,
      (p) => active.find((a) => a.provider === p)?.options ?? { enabled: true },
      redraw,
    );
    updatedAt = new Date();
    redraw();
  };
  const refreshAllActive = () => refresh(active.map((a) => a.provider));

  process.stdout.write("\x1b[?25l"); // hide cursor for the loop's lifetime
  const cleanup = () => {
    if (spinner) clearInterval(spinner);
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
    process.stdout.write("\x1b[0m\x1b[?25h\n"); // restore colors + cursor
    process.exit(0);
  };
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("data", (chunk: Buffer) => {
      for (const byte of chunk) {
        const ch = String.fromCharCode(byte);
        if (ch === KEY_QUIT) return cleanup();
        if (ch === KEY_REFRESH) {
          rearmAll();
          void refreshAllActive();
          return;
        }
      }
    });
  }

  // One timer per provider so each honors its own interval.
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const disarm = (provider: Provider) => {
    const t = timers.get(provider.key);
    if (t) clearTimeout(t);
  };
  const arm = (provider: Provider, options: ProviderOptions) => {
    disarm(provider);
    timers.set(
      provider.key,
      setTimeout(() => {
        timers.delete(provider.key);
        void refresh([provider]).finally(() => arm(provider, options));
      }, providerInterval(options, config.interval) * 1000),
    );
  };
  const armAll = () => {
    for (const { provider, options } of active) arm(provider, options);
  };
  const rearmAll = () => {
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    armAll();
  };
  armAll();

  await refreshAllActive();
}
