import { homedir } from "os";
import type { Provider, ProviderOptions } from "./types.ts";
import { UI } from "../core/strings.ts";
import { optString, optStringArray } from "./types.ts";
import { fmtResetIso, pctOf, windowPart } from "../core/format.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function kimiToken(options: ProviderOptions): Promise<string | undefined> {
  const envKeys = optStringArray(options, "env_keys", [
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "KIMI_API_KEY",
  ]);
  for (const key of envKeys) {
    const v = process.env[key];
    if (v) return v;
  }

  const credFile = expandHome(optString(options, "credentials_file", "~/.kimi-code/credentials/kimi-code.json"));
  let parsed: { access_token?: string; expires_at?: number } | undefined;
  try {
    parsed = JSON.parse(await Bun.file(credFile).text()) as typeof parsed;
  } catch {
    return undefined;
  }

  const token = parsed?.access_token;
  if (!token) return undefined;

  const exp = parsed?.expires_at ?? 0;
  if (exp > 0) {
    const expSec = exp > 1_000_000_000_000 ? Math.floor(exp / 1000) : exp;
    if (Date.now() / 1000 >= expSec) {
      throw new Error("Kimi OAuth token expired — log in again in Kimi CLI");
    }
  }

  return token;
}

export default {
  key: "kimi",
  title: "KIMI",
  cacheFile: "/tmp/kimi-usage-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const token = await kimiToken(options);
    if (!token) throw new Error(UI.noToken);

    const baseUrl = optString(
      options,
      "base_url",
      process.env.KIMI_BASE_URL || "https://api.kimi.com/coding/v1",
    );

    let res: Response;
    try {
      res = await fetch(`${baseUrl.replace(/\/$/, "")}/usages`, {
        headers: {
          Authorization: `Bearer ${token}`,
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

    const usage = (data as { usage?: { limit?: unknown } } | undefined)?.usage;
    if (!usage?.limit) throw new Error(UI.networkDown);

    return data;
  },

  view(data: unknown, layout: "horizontal" | "vertical"): string[] {
    const d = data as {
      limits?: Array<{
        window?: { duration?: number; timeUnit?: string };
        detail?: { used?: number | string; limit?: number | string; remaining?: number | string; resetTime?: string };
      }>;
      usage?: { used?: number | string; limit?: number | string; remaining?: number | string; resetTime?: string };
      totalQuota?: { limit?: number | string; remaining?: number | string };
    };
    const parts: string[] = [];

    // The API omits `used` when nothing was consumed; fall back to limit - remaining.
    const usedOf = (w?: { used?: number | string; limit?: number | string; remaining?: number | string }) => {
      if (w?.used != null) return Number(w.used);
      const limit = Number(w?.limit);
      const remaining = Number(w?.remaining);
      if (Number.isFinite(limit) && Number.isFinite(remaining)) return limit - remaining;
      return NaN;
    };

    const win5h = d?.limits?.find(
      (x) => x?.window?.duration === 300 && x?.window?.timeUnit === "TIME_UNIT_MINUTE",
    );
    const pct5 = pctOf(usedOf(win5h?.detail), Number(win5h?.detail?.limit));
    if (pct5 != null) {
      parts.push(windowPart("5h", pct5, fmtResetIso(win5h?.detail?.resetTime), layout));
    }

    const pct7 = pctOf(usedOf(d?.usage), Number(d?.usage?.limit));
    if (pct7 != null) {
      parts.push(windowPart("7d", pct7, fmtResetIso(d?.usage?.resetTime), layout));
    }

    const tq = d?.totalQuota;
    const limit = Number(tq?.limit);
    const remaining = Number(tq?.remaining ?? 0);
    if (limit > 0 && Number.isFinite(remaining)) {
      const pctMo = Math.floor(((limit - remaining) * 100) / limit);
      parts.push(windowPart("mo", pctMo, "", layout));
    }

    return layout === "horizontal" ? [parts.join("")] : parts;
  },
} satisfies Provider;
