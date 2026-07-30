import { homedir } from "os";
import type { Provider, ProviderOptions } from "./types.ts";
import { optBool, optString } from "./types.ts";
import { fmtResetIso, windowPart, RST } from "../core/format.ts";
import { UI } from "../core/strings.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function claudeToken(options: ProviderOptions): Promise<string | undefined> {
  const useKeychain = optBool(options, "use_keychain", true);
  if (useKeychain) {
    try {
      const proc = Bun.spawn(
        ["security", "find-generic-password", "-s", "Claude Code-credentials", "-w"],
        { stderr: "ignore" },
      );
      const text = await new Response(proc.stdout).text();
      const parsed = JSON.parse(text) as { claudeAiOauth?: { accessToken?: string } } | undefined;
      const token = parsed?.claudeAiOauth?.accessToken;
      if (token) return token;
    } catch {
      // keychain unavailable or invalid
    }
  }

  const credFile = expandHome(optString(options, "credentials_file", "~/.claude/.credentials.json"));
  try {
    const text = await Bun.file(credFile).text();
    const parsed = JSON.parse(text) as { claudeAiOauth?: { accessToken?: string } } | undefined;
    return parsed?.claudeAiOauth?.accessToken;
  } catch {
    return undefined;
  }
}

export default {
  key: "claude",
  title: "CLAUDE",
  cacheFile: "/tmp/claude-usage-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const token = await claudeToken(options);
    if (!token) throw new Error(UI.noToken);

    let res: Response;
    try {
      res = await fetch("https://api.anthropic.com/api/oauth/usage", {
        headers: {
          Authorization: `Bearer ${token}`,
          "anthropic-beta": "oauth-2025-04-20",
          "Content-Type": "application/json",
          "User-Agent": "claude-code/2.1.4",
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

    if (!(data as { five_hour?: unknown } | undefined)?.five_hour) {
      throw new Error(UI.networkDown);
    }

    return data;
  },

  view(data: unknown, layout: "horizontal" | "vertical"): string[] {
    const d = data as {
      five_hour?: { utilization?: number; resets_at?: string };
      seven_day?: { utilization?: number; resets_at?: string };
    };
    const parts: string[] = [];

    const five = d?.five_hour;
    const pct5 = Number(five?.utilization);
    if (five?.utilization != null && Number.isFinite(pct5)) {
      parts.push(windowPart("5h", Math.floor(pct5), fmtResetIso(five.resets_at), layout));
    }

    const seven = d?.seven_day;
    const pct7 = Number(seven?.utilization);
    if (seven?.utilization != null && Number.isFinite(pct7)) {
      parts.push(windowPart("7d", Math.floor(pct7), fmtResetIso(seven.resets_at), layout));
    }

    return layout === "horizontal" ? [parts.join("")] : parts;
  },
} satisfies Provider;
