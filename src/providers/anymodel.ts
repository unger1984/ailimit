import { homedir } from "os";
import type { Provider, ProviderOptions } from "./types.ts";
import { optString } from "./types.ts";
import { fmtTokens, SAGE, GOLD, CORAL, RST } from "../core/format.ts";
import { UI } from "../core/strings.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function anymodelKey(options: ProviderOptions): Promise<string> {
  const envKey = optString(options, "env_key", "ANYMODEL_API_KEY");
  const env = process.env[envKey];
  if (env) return env;

  const modelsYml = expandHome(optString(options, "models_yml", "~/.omp/agent/models.yml"));
  let text: string;
  try {
    text = await Bun.file(modelsYml).text();
  } catch {
    throw new Error("no API key (~/.omp/agent/models.yml)");
  }

  let inSection = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("  anymodel:")) {
      inSection = true;
      continue;
    }
    if (inSection && line.startsWith("    apiKey:")) {
      return line.slice("    apiKey:".length).trim();
    }
  }

  throw new Error("no API key (~/.omp/agent/models.yml)");
}

export default {
  key: "anymodel",
  title: "ANYMODEL",
  cacheFile: "/tmp/anymodel-balance-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const key = await anymodelKey(options);
    const balanceUrl = optString(options, "balance_url", "https://anymodel.org/v1/balance");

    let res: Response;
    try {
      res = await fetch(balanceUrl, {
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      throw new Error(UI.networkDown);
    }

    if (!res.ok) throw new Error(UI.networkDown);

    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw new Error(UI.networkDown);
    }

    if (typeof (data as { balance?: unknown } | undefined)?.balance !== "number") {
      throw new Error(UI.networkDown);
    }

    return data;
  },

  view(data: unknown, _layout: "horizontal" | "vertical"): string[] {
    const d = data as { unlimited?: boolean | string; balance?: number };

    if (d?.unlimited === true || d?.unlimited === "true") {
      return [SAGE + UI.unlimited + RST];
    }

    const balance = Number(d?.balance ?? 0);
    let color = SAGE;
    if (balance < 5_000_000) color = CORAL;
    else if (balance < 20_000_000) color = GOLD;

    const dollars = (balance / 1_000_000) * 0.05;
    return [color + UI.balancePrefix + `${fmtTokens(balance)} $${dollars.toFixed(2)}` + RST];
  },
} satisfies Provider;
