#!/usr/bin/env bun
/**
 * ailimit — a standalone terminal panel with LLM provider limits/balances.
 *
 *   bun src/main.ts           refresh every <interval> seconds (config, min 15)
 *   bun src/main.ts 30        override the interval
 *   bun src/main.ts --once    render one frame and exit
 *   bun src/main.ts --init    write the default config and exit
 *   bun src/main.ts --version print the version and exit
 *   bun src/main.ts update    download the latest release and replace the binary
 *
 * On startup (loop and --once) the panel checks GitHub for a newer release
 * in the background (cached 6 h) and shows a hint in the title when one
 * exists; any network failure is silent.
 *
 * In the loop: Ctrl+O — refresh now, Ctrl+C — quit.
 */

import { findConfigFile, initConfigFile, loadConfig } from "./core/config.ts";
import { refreshAll } from "./core/fetch.ts";
import { buildFrame, resolveLayout, terminalColumns } from "./core/render.ts";
import { runLoop, type ActiveProvider } from "./core/loop.ts";
import { refreshUpdateCheck, selfUpdate, VERSION } from "./core/version.ts";
import { providers } from "./providers/index.ts";
import type { Config } from "./core/config.ts";

/** Providers that are enabled AND listed in config.order, in order. */
function activeProviders(config: Config): ActiveProvider[] {
  const active: ActiveProvider[] = [];
  for (const key of config.order) {
    const provider = providers.find((p) => p.key === key);
    const options = config.providers[key];
    if (provider && options?.enabled) active.push({ provider, options });
  }
  return active;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes("--init")) {
    console.log(`Config: ${initConfigFile()}`);
    return;
  }

  if (args.includes("--version") || args.includes("-v")) {
    console.log(`ailimit ${VERSION}`);
    return;
  }

  if (args.includes("update")) {
    try {
      console.log(await selfUpdate());
    } catch (err) {
      console.error(`update failed: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }
    return;
  }

  // First run: create ~/.config/ailimit/config.toml so all tuning lives
  // in one place instead of the sources.
  if (!findConfigFile()) initConfigFile();
  const config = loadConfig();

  const intervalArg = args.find((a) => /^\d+$/.test(a));
  if (intervalArg) config.interval = Math.max(15, parseInt(intervalArg, 10));

  const active = activeProviders(config);
  if (active.length === 0) {
    console.error("No providers enabled. Edit ~/.config/ailimit/config.toml");
    process.exit(1);
  }

  if (args.includes("--once") || args.includes("-1")) {
    // The release check rides along with provider fetches: no extra latency,
    // and refreshUpdateCheck never throws when the network is down.
    await Promise.all([
      refreshAll(
        active.map((a) => a.provider),
        (p) => active.find((a) => a.provider === p)?.options ?? { enabled: true },
        undefined,
        0,
      ),
      refreshUpdateCheck(),
    ]);
    const rows = buildFrame(config, active, resolveLayout(config, terminalColumns()), new Date());
    process.stdout.write(rows.join("\n") + "\n");
    return;
  }

  // Background release check; the title shows a hint when one is newer.
  void refreshUpdateCheck();

  await runLoop(config, active);
}

await main();
