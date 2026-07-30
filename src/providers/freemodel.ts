import { homedir } from "os";
import type { Provider, ProviderOptions } from "./types.ts";
import { UI } from "../core/strings.ts";
import { optString } from "./types.ts";
import { fmtResetEpoch, windowPart } from "../core/format.ts";

function expandHome(path: string): string {
  return path.replace(/^~\//, `${homedir()}/`);
}

async function freemodelSession(options: ProviderOptions): Promise<string> {
  const sessionFile = expandHome(optString(options, "session_file", "~/.claude/freemodel-session.env"));
  let text: string;
  try {
    text = await Bun.file(sessionFile).text();
  } catch {
    throw new Error("no cookie (~/.claude/freemodel-session.env)");
  }
  for (const line of text.split("\n")) {
    if (line.startsWith("FREEMODEL_SESSION=")) {
      return line.slice("FREEMODEL_SESSION=".length);
    }
  }
  throw new Error("no cookie (~/.claude/freemodel-session.env)");
}

async function touchDeadFile(path: string): Promise<void> {
  try {
    await Bun.write(path, "");
  } catch {
    // ignore
  }
}

async function removeDeadFile(path: string): Promise<void> {
  try {
    await Bun.file(path).delete();
  } catch {
    // ignore
  }
}

export default {
  key: "freemodel",
  title: "FREEMODEL",
  cacheFile: "/tmp/freemodel-usage-cache",

  async fetch(options: ProviderOptions): Promise<unknown> {
    const session = await freemodelSession(options);
    const usageUrl = optString(options, "usage_url", "https://freemodel.dev/api/usage");
    const deadFile = "/tmp/freemodel-session-dead";

    for (let i = 0; i < 3; i++) {
      let res: Response | undefined;
      try {
        res = await fetch(usageUrl, {
          headers: {
            Cookie: `bm_session=${session}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // no response
      }

      if (res) {
        let data: unknown;
        try {
          data = await res.json();
        } catch {
          await touchDeadFile(deadFile);
          throw new Error("session cookie stale → run bash ~/.claude/fm-cookie.sh");
        }

        const d = data as {
          window5h?: { usedCents?: number | null };
          windowWeek?: { usedCents?: number | null };
        };
        if (d?.window5h?.usedCents != null && d?.windowWeek?.usedCents != null) {
          await removeDeadFile(deadFile);
          return data;
        }

        await touchDeadFile(deadFile);
        throw new Error("session cookie stale → run bash ~/.claude/fm-cookie.sh");
      }

      if (i < 2) await Bun.sleep(1000);
    }

    throw new Error(UI.networkDown);
  },

  view(data: unknown, layout: "horizontal" | "vertical"): string[] {
    const d = data as {
      window5h?: { usedCents?: number | null; limitCents?: number; resetsAt?: number };
      windowWeek?: { usedCents?: number | null; limitCents?: number; resetsAt?: number };
    };
    const parts: string[] = [];

    const w5 = d?.window5h;
    if (w5?.usedCents != null) {
      const limit = Number(w5.limitCents);
      const used = Number(w5.usedCents);
      const pct = limit > 0 && Number.isFinite(used) ? Math.floor((used * 100) / limit) : 0;
      parts.push(windowPart("5h", pct, fmtResetEpoch(w5.resetsAt), layout));
    }

    const w7 = d?.windowWeek;
    if (w7?.usedCents != null) {
      const limit = Number(w7.limitCents);
      const used = Number(w7.usedCents);
      const pct = limit > 0 && Number.isFinite(used) ? Math.floor((used * 100) / limit) : 0;
      parts.push(windowPart("7d", pct, fmtResetEpoch(w7.resetsAt), layout));
    }

    return layout === "horizontal" ? [parts.join("")] : parts;
  },
} satisfies Provider;
