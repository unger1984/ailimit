import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refreshAll, providerState, FETCH_ATTEMPTS, FETCH_DIR } from "../src/core/fetch.ts";
import { buildFrame, spinFrame } from "../src/core/render.ts";
import { DEFAULTS } from "../src/core/config.ts";
import type { Provider } from "../src/providers/types.ts";

function makeTempDir(): string {
  const dir = join(tmpdir(), `ailimit-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function fakeProvider(dir: string, key: string, fetchImpl: () => Promise<unknown>): Provider {
  return {
    key,
    title: key.toUpperCase(),
    cacheFile: join(dir, `${key}-cache.json`),
    fetch: fetchImpl,
    view: () => [],
  };
}

function errorPath(key: string): string {
  return `${FETCH_DIR}/${key}.err`;
}

function requireRead(path: string): string {
  return readFileSync(path, "utf-8");
}

describe("refreshAll", () => {
  let dir: string;
  beforeEach(() => {
    dir = makeTempDir();
    mkdirSync(FETCH_DIR, { recursive: true });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    rmSync(errorPath("p"), { force: true });
  });

  test("fetch is attempted even when a fresh cache file exists", async () => {
    const p = fakeProvider(dir, "p", async () => ({ fresh: true }));
    writeFileSync(p.cacheFile, JSON.stringify({ stale: true }));
    let calls = 0;
    const wrapped: Provider = { ...p, fetch: async () => { calls++; return { fresh: true }; } };
    await refreshAll([wrapped], () => ({ enabled: true }), undefined, 0);
    expect(calls).toBe(1);
    expect(JSON.parse(existsSync(p.cacheFile) ? requireRead(p.cacheFile) : "{}")).toEqual({ fresh: true });
  });

  test("success writes the cache file and removes the error file", async () => {
    const p = fakeProvider(dir, "p", async () => ({ ok: 1 }));
    writeFileSync(errorPath(p.key), "old error");
    await refreshAll([p], () => ({ enabled: true }), undefined, 0);
    expect(existsSync(p.cacheFile)).toBe(true);
    expect(JSON.parse(requireRead(p.cacheFile))).toEqual({ ok: 1 });
    expect(existsSync(errorPath(p.key))).toBe(false);
  });

  test("a failing provider is retried exactly FETCH_ATTEMPTS times and preserves cache", async () => {
    const p = fakeProvider(dir, "p", async () => { throw new Error("boom"); });
    writeFileSync(p.cacheFile, JSON.stringify({ cached: true }));
    let calls = 0;
    const wrapped: Provider = { ...p, fetch: async () => { calls++; throw new Error("boom"); } };
    await refreshAll([wrapped], () => ({ enabled: true }), undefined, 0);
    expect(calls).toBe(FETCH_ATTEMPTS);
    expect(JSON.parse(requireRead(p.cacheFile))).toEqual({ cached: true });
    expect(existsSync(errorPath(p.key))).toBe(true);
    expect(requireRead(errorPath(p.key))).toBe("boom");
  });

  test("onTick fires on start and on settle", async () => {
    const p = fakeProvider(dir, "p", async () => ({ ok: 1 }));
    const ticks: string[] = [];
    await refreshAll([p], () => ({ enabled: true }), () => ticks.push("tick"), 0);
    expect(ticks).toEqual(["tick", "tick"]);
  });
});

describe("providerState", () => {
  let dir: string;
  beforeEach(() => {
    dir = makeTempDir();
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test("reads cached data and reports loading from inFlight set", async () => {
    const p = fakeProvider(dir, "p", async () => ({ ok: 1 }));
    const promise = refreshAll([p], () => ({ enabled: true }), undefined, 0);
    const stateDuring = providerState(p);
    expect(stateDuring.loading).toBe(true);
    await promise;
    const stateAfter = providerState(p);
    expect(stateAfter.loading).toBe(false);
    expect(stateAfter.data).toEqual({ ok: 1 });
  });
});

describe("spinner", () => {
  let dir: string;
  beforeEach(() => {
    dir = makeTempDir();
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test("buildFrame shows the spinner glyph for the tick only while loading", async () => {
    let release!: (value: unknown) => void;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const p = fakeProvider(dir, "p", () => gate);
    const active = [{ provider: p, options: { enabled: true } }];
    const promise = refreshAll([p], () => ({ enabled: true }), undefined, 0);

    const during = buildFrame(DEFAULTS, active, "vertical", new Date(), 3).join("\n");
    expect(during).toContain(spinFrame(3));

    release({ ok: 1 });
    await promise;
    const after = buildFrame(DEFAULTS, active, "vertical", new Date(), 3).join("\n");
    expect(after).not.toContain(spinFrame(3));
  });
});
