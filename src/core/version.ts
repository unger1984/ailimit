/**
 * Version reporting and self-update.
 *
 * VERSION is stamped from the git tag by .github/workflows/release.yml
 * before compiling, so released binaries always report their tag; keep it
 * in sync with package.json (a test enforces this).
 *
 * The panel checks GitHub for a newer release on startup and on every
 * provider refresh — the loop and --once alike (at most once every 6 h,
 * cached in /tmp; network failures are silent) — and shows a hint in the
 * title;
 * `ailimit update` downloads the latest release and replaces the binary.
 */

import { createHash } from "node:crypto";
import { chmodSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

export const VERSION = "0.1.5";
export const REPO = "unger1984/ailimit";

const CHECK_CACHE = "/tmp/ailimit-latest-version.json";
const CHECK_TTL_MS = 6 * 60 * 60 * 1000;

/** Compare two semver-ish tags: >0 when a is newer, <0 when older, 0 when equal. */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/, "").split(".").map((x) => parseInt(x, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

interface LatestCache {
  checked: number;
  tag: string;
}

function readCache(): LatestCache | null {
  try {
    const raw = JSON.parse(readFileSync(CHECK_CACHE, "utf-8")) as Partial<LatestCache>;
    return typeof raw.tag === "string" && typeof raw.checked === "number"
      ? { checked: raw.checked, tag: raw.tag }
      : null;
  } catch {
    return null;
  }
}

/** Latest release tag fetched by refreshUpdateCheck (fallback: the cache). */
let latestTag: string | null = null;

/** Latest release tag when it is newer than VERSION, else null. Sync, no network. */
export function availableUpdate(): string | null {
  const tag = latestTag ?? readCache()?.tag ?? null;
  return tag && compareSemver(tag, VERSION) > 0 ? tag : null;
}

/** Latest release tag from the GitHub API, or null on any failure. */
async function fetchLatestTag(): Promise<string | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "ailimit" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { tag_name?: unknown };
    return typeof data.tag_name === "string" ? data.tag_name : null;
  } catch {
    return null;
  }
}

/** Refresh the cached latest-release tag (at most once per TTL). Never throws. */
export async function refreshUpdateCheck(): Promise<void> {
  const cached = readCache();
  if (cached && Date.now() - cached.checked < CHECK_TTL_MS) {
    latestTag = cached.tag;
    return;
  }
  const tag = await fetchLatestTag();
  if (!tag) return;
  latestTag = tag;
  try {
    writeFileSync(CHECK_CACHE, JSON.stringify({ checked: Date.now(), tag } satisfies LatestCache));
  } catch {
    // cache write is best effort
  }
}

/** Asset name for this platform, matching .github/workflows/release.yml. */
function assetName(): string {
  const os = process.platform === "win32" ? "windows" : process.platform;
  return `ailimit-${os}-${process.arch}${process.platform === "win32" ? ".exe" : ""}`;
}

/**
 * Compiled binaries are 60–90 MB; on throttled connections the download
 * can take several minutes, so this cap is only a guard against stalls.
 */
const DOWNLOAD_TIMEOUT_MS = 15 * 60 * 1000;

async function download(
  url: string,
  onProgress?: (received: number, total: number) => void,
): Promise<Buffer> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ailimit" },
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`download failed (${res.status}): ${url}`);
    const total = Number(res.headers.get("content-length")) || 0;
    if (!onProgress || !res.body) return Buffer.from(await res.arrayBuffer());
    const reader = res.body.getReader();
    const chunks: Buffer[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      received += value.length;
      onProgress(received, total);
    }
    return Buffer.concat(chunks);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("download failed")) throw err;
    throw new Error("download failed: slow or unstable connection to GitHub — try again");
  }
}

/** Verify data against the asset's line in checksums.txt; skip when unavailable. */
async function verifyChecksum(baseUrl: string, asset: string, data: Buffer): Promise<void> {
  let list: string;
  try {
    list = (await download(`${baseUrl}/checksums.txt`)).toString("utf-8");
  } catch {
    return; // checksums missing — best effort, like the install scripts
  }
  const line = list.split("\n").find((l) => l.trimEnd().endsWith(asset));
  if (!line) return;
  const expected = line.trim().split(/\s+/)[0]?.toLowerCase();
  const actual = createHash("sha256").update(data).digest("hex");
  if (expected && actual !== expected) throw new Error(`checksum mismatch for ${asset}`);
}

/**
 * Download the latest release and replace the current binary with it.
 * Returns a human-readable result. On Windows the swap runs after exit,
 * so the caller should quit right away.
 */
export async function selfUpdate(): Promise<string> {
  const target = process.execPath;
  const base = basename(target).toLowerCase();
  if (base === "bun" || base === "bun.exe") {
    throw new Error("self-update works only for the installed binary (from source: git pull)");
  }

  const tag = await fetchLatestTag();
  if (!tag) throw new Error("could not reach GitHub to check the latest release");
  if (compareSemver(tag, VERSION) <= 0) return `already up to date (${VERSION})`;

  const baseUrl = `https://github.com/${REPO}/releases/download/${tag}`;
  const asset = assetName();
  const tty = process.stdout.isTTY;
  const head = `downloading ${asset} (${tag})`;
  if (tty) {
    try {
      const data = await download(`${baseUrl}/${asset}`, (received, total) => {
        const mb = (received / 1_000_000).toFixed(1);
        const line =
          total > 0
            ? `${head} — ${mb} MB, ${Math.floor((received * 100) / total)}%`
            : `${head} — ${mb} MB`;
        process.stdout.write(`\r${line.padEnd(60)}`);
      });
      return await finishUpdate(baseUrl, asset, tag, data);
    } finally {
      process.stdout.write("\n");
    }
  }
  console.log(`${head} — up to ~90 MB, can take a while on slow connections…`);
  const data = await download(`${baseUrl}/${asset}`);
  return finishUpdate(baseUrl, asset, tag, data);
}

/** Verify, write and swap the downloaded binary; returns the result message. */
async function finishUpdate(baseUrl: string, asset: string, tag: string, data: Buffer): Promise<string> {
  const target = process.execPath;
  await verifyChecksum(baseUrl, asset, data);

  const tmp = `${target}.new`;
  writeFileSync(tmp, data);

  if (process.platform === "win32") {
    // A running .exe cannot replace itself: a helper script retries the
    // move until this process exits, then deletes itself.
    const bat = `${target}.update.bat`;
    writeFileSync(
      bat,
      [
        "@echo off",
        ":retry",
        `move /y "${tmp}" "${target}" >nul 2>&1`,
        "if errorlevel 1 ( timeout /t 1 /nobreak >nul & goto retry )",
        'del "%~f0"',
      ].join("\r\n"),
    );
    Bun.spawn(["cmd", "/c", bat], { stdio: ["ignore", "ignore", "ignore"] }).unref();
    return `downloaded ${tag} — it replaces the binary when ailimit exits`;
  }

  chmodSync(tmp, 0o755);
  renameSync(tmp, target); // atomic: replacing a running binary is fine on POSIX
  return `updated ${VERSION} → ${tag}`;
}
