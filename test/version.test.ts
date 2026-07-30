import { describe, expect, test } from "bun:test";
import { availableUpdate, compareSemver, VERSION } from "../src/core/version.ts";

describe("compareSemver", () => {
  test("equal versions", () => {
    expect(compareSemver("1.2.3", "1.2.3")).toBe(0);
    expect(compareSemver("v1.2.3", "1.2.3")).toBe(0);
  });

  test("newer patch/minor/major", () => {
    expect(compareSemver("1.2.4", "1.2.3")).toBeGreaterThan(0);
    expect(compareSemver("1.3.0", "1.2.9")).toBeGreaterThan(0);
    expect(compareSemver("2.0.0", "1.9.9")).toBeGreaterThan(0);
  });

  test("older versions", () => {
    expect(compareSemver("0.9.9", "1.0.0")).toBeLessThan(0);
    expect(compareSemver("v0.1.0", "0.2.0")).toBeLessThan(0);
  });

  test("missing segments count as zero", () => {
    expect(compareSemver("1.2", "1.2.0")).toBe(0);
    expect(compareSemver("1.2.1", "1.2")).toBeGreaterThan(0);
  });
});

describe("VERSION", () => {
  test("matches package.json", async () => {
    const pkg = (await Bun.file(new URL("../package.json", import.meta.url)).json()) as {
      version: string;
    };
    expect(VERSION).toBe(pkg.version);
  });
});

describe("availableUpdate", () => {
  test("sync and never throws, whatever the cache holds", () => {
    const tag = availableUpdate();
    expect(tag === null || typeof tag === "string").toBe(true);
  });
});
