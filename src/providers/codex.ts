import { homedir } from "os";
import type { Provider, ProviderOptions } from "./types.ts";
import { UI } from "../core/strings.ts";
import { optString } from "./types.ts";
import { fmtResetEpoch, windowLabel, windowPart, CORAL, RST } from "../core/format.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function codexAuth(options: ProviderOptions): Promise<{ token: string; accountId?: string }> {
  const authFile = expandHome(optString(options, "auth_file", "~/.codex/auth.json"));
  const parsed = JSON.parse(await Bun.file(authFile).text()) as {
    tokens?: { access_token?: string; account_id?: string };
  };
  const token = parsed?.tokens?.access_token;
  if (!token) throw new Error("no token (~/.codex/auth.json)");
  return { token, accountId: parsed?.tokens?.account_id };
}

export default {
  key: "codex",
  title: "CODEX",
  cacheFile: "/tmp/codex-usage-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const { token, accountId } = await codexAuth(options);
    const usageUrl = optString(options, "usage_url", "https://chatgpt.com/backend-api/wham/usage");

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    };
    if (accountId) headers["ChatGPT-Account-Id"] = accountId;

    let res: Response;
    try {
      res = await fetch(usageUrl, { headers, signal: AbortSignal.timeout(6000) });
    } catch {
      throw new Error(UI.networkDown);
    }

    if (res.status === 401 || res.status === 403) {
      throw new Error("Codex token expired — run codex to refresh");
    }
    if (!res.ok) throw new Error(UI.networkDown);

    let data: unknown;
    try {
      data = await res.json();
    } catch {
      throw new Error(UI.networkDown);
    }

    if (!(data as { rate_limit?: unknown } | undefined)?.rate_limit) {
      throw new Error(UI.networkDown);
    }

    return data;
  },

  view(data: unknown, layout: "horizontal" | "vertical"): string[] {
    const d = data as {
      rate_limit?: {
        primary_window?: { used_percent?: number; limit_window_seconds?: number; reset_at?: number };
        secondary_window?: { used_percent?: number; limit_window_seconds?: number; reset_at?: number };
      };
    };
    const parts: string[] = [];

    for (const name of ["primary_window", "secondary_window"] as const) {
      const w = d?.rate_limit?.[name];
      if (w?.used_percent == null) continue;
      const raw = Number(w.used_percent);
      if (!Number.isFinite(raw)) continue;
      const pct = Math.floor(raw);
      const label = windowLabel(Number(w.limit_window_seconds));
      const reset = fmtResetEpoch(w.reset_at);
      parts.push(windowPart(label, pct, reset, layout));
    }

    if (parts.length === 0) {
      return [CORAL + "no rate-limit windows in response" + RST];
    }

    return layout === "horizontal" ? [parts.join("")] : parts;
  },
} satisfies Provider;
