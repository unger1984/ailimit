import { homedir } from "os";
import { Database } from "bun:sqlite";
import type { Provider, ProviderOptions } from "./types.ts";
import { optString } from "./types.ts";
import { SAGE, GOLD, CORAL, RST } from "../core/format.ts";
import { UI } from "../core/strings.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function openrouterKey(options: ProviderOptions): Promise<string | undefined> {
  const envKey = optString(options, "env_key", "OPENROUTER_API_KEY");
  const env = process.env[envKey];
  if (env) return env;

  const dbFile = expandHome(optString(options, "db_file", "~/.omp/agent/agent.db"));
  try {
    const db = new Database(dbFile, { readonly: true });
    const row = db
      .query(
        "SELECT json_extract(data,'$.key') FROM auth_credentials WHERE provider='openrouter' AND credential_type='api_key' AND disabled_cause IS NULL LIMIT 1",
      )
      .get() as [string] | undefined;
    return row?.[0];
  } catch {
    return undefined;
  }
}

export default {
  key: "openrouter",
  title: "OPENROUTER",
  cacheFile: "/tmp/openrouter-balance-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const key = await openrouterKey(options);
    if (!key) throw new Error("no API key (OMP agent.db)");

    const creditsUrl = optString(options, "credits_url", "https://openrouter.ai/api/v1/credits");

    let res: Response;
    try {
      res = await fetch(creditsUrl, {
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

    const totalCredits = (data as { data?: { total_credits?: unknown } } | undefined)?.data?.total_credits;
    if (typeof totalCredits !== "number") throw new Error(UI.networkDown);

    return data;
  },

  view(data: unknown, _layout: "horizontal" | "vertical"): string[] {
    const d = data as { data?: { total_credits?: number; total_usage?: number } };
    const total = Number(d?.data?.total_credits ?? 0);
    const rawUsed = Number(d?.data?.total_usage ?? 0);
    const used = Number.isFinite(rawUsed) ? rawUsed : 0;
    const rem = total - used;
    const abs = Math.abs(rem);
    const text = UI.balancePrefix + (rem < 0 ? `-$${abs.toFixed(2)}` : `$${abs.toFixed(2)}`);

    let color = SAGE;
    if (rem < 1) color = CORAL;
    else if (rem < 5) color = GOLD;

    return [color + text + RST];
  },
} satisfies Provider;
