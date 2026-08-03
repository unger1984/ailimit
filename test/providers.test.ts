import { describe, test, expect } from "bun:test";
import claude from "../src/providers/claude.ts";
import kimi from "../src/providers/kimi.ts";
import freemodel from "../src/providers/freemodel.ts";
import anymodel from "../src/providers/anymodel.ts";
import codex from "../src/providers/codex.ts";
import openrouter from "../src/providers/openrouter.ts";

const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

async function loadFixture(name: string): Promise<unknown> {
  return JSON.parse(await Bun.file(`./test/fixtures/${name}.json`).text());
}

function assertViewArray(lines: string[], layout: "horizontal" | "vertical"): void {
  expect(Array.isArray(lines)).toBe(true);
  if (layout === "vertical") {
    expect(lines.length).toBeGreaterThan(0);
  }
}

describe("provider fixtures render without throwing", () => {
  test("claude", async () => {
    const data = await loadFixture("claude");
    const v = claude.view(data, "vertical");
    const h = claude.view(data, "horizontal");
    assertViewArray(v, "vertical");
    assertViewArray(h, "horizontal");
    const text = [...v, ...h].map(stripAnsi).join(" ");
    expect(text).toContain("5h");
    expect(text).toContain("7d");
    expect(text).toContain("23%");
    expect(text).toContain("61%");
  });

  test("kimi", async () => {
    const data = await loadFixture("kimi");
    const v = kimi.view(data, "vertical");
    const h = kimi.view(data, "horizontal");
    assertViewArray(v, "vertical");
    assertViewArray(h, "horizontal");
    const text = [...v, ...h].map(stripAnsi).join(" ");
    expect(text).toContain("5h");
    expect(text).toContain("7d");
    expect(text).toContain("35%");
    expect(text).toContain("49%");
  });

  test("kimi renders 0% windows when `used` is omitted but `remaining` is set", () => {
    const data = {
      limits: [
        {
          window: { duration: 300, timeUnit: "TIME_UNIT_MINUTE" },
          detail: { limit: "100", remaining: "100", resetTime: "2026-08-03T22:10:12Z" },
        },
      ],
      usage: { limit: "100", remaining: "100", resetTime: "2026-08-08T11:10:12Z" },
    };
    const text = ["vertical", "horizontal"]
      .flatMap((layout) => kimi.view(data, layout as "vertical" | "horizontal"))
      .map(stripAnsi)
      .join(" ");
    expect(text).toContain("5h");
    expect(text).toContain("7d");
    expect(text).toContain("0%");
    expect(text).not.toContain("NaN");
  });

  test("freemodel", async () => {
    const data = await loadFixture("freemodel");
    const v = freemodel.view(data, "vertical");
    const h = freemodel.view(data, "horizontal");
    assertViewArray(v, "vertical");
    assertViewArray(h, "horizontal");
    const text = [...v, ...h].map(stripAnsi).join(" ");
    expect(text).toContain("5h");
    expect(text).toContain("7d");
    expect(text).toContain("0%");
    expect(text).toContain("91%");
  });

  test("anymodel", async () => {
    const data = await loadFixture("anymodel");
    const v = anymodel.view(data, "vertical");
    const h = anymodel.view(data, "horizontal");
    expect(v).toEqual(h);
    expect(v.length).toBe(1);
    const text = stripAnsi(v[0]!);
    expect(text).toContain("remaining");
    expect(text).toContain("36,2K");
  });

  test("codex", async () => {
    const data = await loadFixture("codex");
    const v = codex.view(data, "vertical");
    const h = codex.view(data, "horizontal");
    assertViewArray(v, "vertical");
    assertViewArray(h, "horizontal");
    const text = [...v, ...h].map(stripAnsi).join(" ");
    expect(text).toContain("7d");
    expect(text).toContain("94%");
  });

  test("openrouter", async () => {
    const data = await loadFixture("openrouter");
    const v = openrouter.view(data, "vertical");
    const h = openrouter.view(data, "horizontal");
    expect(v).toEqual(h);
    expect(v.length).toBe(1);
    const text = stripAnsi(v[0]!);
    expect(text).toContain("remaining");
    expect(text).toMatch(/\$\d+\.\d{2}/);
  });
});

describe("provider view tolerates empty or garbage data", () => {
  const providers = [claude, kimi, freemodel, anymodel, codex, openrouter];
  const garbage = { foo: "bar", nested: { x: 1, arr: [null, 2] } };

  for (const provider of providers) {
    test(`${provider.key} view on {} does not throw`, () => {
      expect(() => provider.view({}, "vertical")).not.toThrow();
      expect(() => provider.view({}, "horizontal")).not.toThrow();
      const result = provider.view({}, "vertical");
      expect(Array.isArray(result)).toBe(true);
    });

    test(`${provider.key} view on garbage does not throw`, () => {
      expect(() => provider.view(garbage, "vertical")).not.toThrow();
      expect(() => provider.view(garbage, "horizontal")).not.toThrow();
      const result = provider.view(garbage, "horizontal");
      expect(Array.isArray(result)).toBe(true);
    });

    test(`${provider.key} view on garbage never renders NaN`, () => {
      for (const layout of ["vertical", "horizontal"] as const) {
        const text = provider.view(garbage, layout).map(stripAnsi).join(" ");
        expect(text).not.toContain("NaN");
      }
    });
  }
});

describe("provider views never render NaN on partial window data", () => {
  const cases: Array<[string, (typeof claude)["view"], unknown]> = [
    // 5h window right after reset: detail present but `used` missing.
    ["kimi", kimi.view, { limits: [{ window: { duration: 300, timeUnit: "TIME_UNIT_MINUTE" }, detail: { limit: 100, resetTime: "2026-07-30T18:00:00Z" } }] }],
    ["kimi", kimi.view, { totalQuota: { limit: 1000, remaining: "soon" } }],
    ["claude", claude.view, { five_hour: { utilization: "n/a", resets_at: "2026-07-30T18:00:00Z" } }],
    ["codex", codex.view, { rate_limit: { primary_window: { used_percent: "n/a", limit_window_seconds: 18000, reset_at: 1753977600 } } }],
    ["freemodel", freemodel.view, { window5h: { usedCents: "n/a", limitCents: 500, resetsAt: 1753977600 } }],
    ["openrouter", openrouter.view, { data: { total_credits: 10, total_usage: "n/a" } }],
  ];

  for (const [key, view, data] of cases) {
    test(key, () => {
      for (const layout of ["vertical", "horizontal"] as const) {
        const text = view(data, layout).map(stripAnsi).join(" ");
        expect(text).not.toContain("NaN");
      }
    });
  }
});
