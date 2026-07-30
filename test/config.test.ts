import { describe, expect, test } from "bun:test";
import { DEFAULTS, DEFAULT_CONFIG_TEXT, mergeConfig } from "../src/core/config.ts";

describe("defaults", () => {
  test("match the prototype", () => {
    expect(DEFAULTS.interval).toBe(60);
    expect(DEFAULTS.layout).toBe("auto");
    expect(DEFAULTS.layoutHMin).toBe(90);
    expect(DEFAULTS.order).toEqual(["codex", "claude", "kimi", "freemodel", "anymodel", "openrouter"]);
    expect(DEFAULTS.providers.claude?.enabled).toBe(true);
    expect(DEFAULTS.providers.kimi?.enabled).toBe(true);
  });

  test("shipped default config text parses back to the defaults", () => {
    const merged = mergeConfig(Bun.TOML.parse(DEFAULT_CONFIG_TEXT));
    expect(merged).toEqual(DEFAULTS);
  });

  test("ailimit.example.toml stays in sync with the defaults", async () => {
    const text = await Bun.file(new URL("../ailimit.example.toml", import.meta.url)).text();
    expect(mergeConfig(Bun.TOML.parse(text))).toEqual(DEFAULTS);
  });
});

describe("mergeConfig", () => {
  test("interval is clamped to 15", () => {
    expect(mergeConfig({ interval: 5 }).interval).toBe(15);
    expect(mergeConfig({ interval: 30 }).interval).toBe(30);
  });

  test("layout accepts only known values", () => {
    expect(mergeConfig({ layout: "vertical" }).layout).toBe("vertical");
    expect(mergeConfig({ layout: "grid" }).layout).toBe("auto");
  });

  test("order replaces the default list", () => {
    expect(mergeConfig({ order: ["kimi"] }).order).toEqual(["kimi"]);
    expect(mergeConfig({ order: "kimi" }).order).toEqual(DEFAULTS.order);
  });

  test("provider sections merge over defaults and keep overrides", () => {
    const cfg = mergeConfig({
      providers: {
        kimi: { enabled: false, base_url: "https://example.test/v1" },
        claude: { enabled: true },
      },
    });
    expect(cfg.providers.kimi?.enabled).toBe(false);
    expect(cfg.providers.kimi?.color).toBe("blue"); // default preserved
    expect(cfg.providers.kimi?.base_url).toBe("https://example.test/v1");
    expect(cfg.providers.claude?.enabled).toBe(true);
  });

  test("unknown provider sections are kept (forward compatibility)", () => {
    const cfg = mergeConfig({ providers: { future: { enabled: true, color: "1;2;3" } } });
    expect(cfg.providers.future?.enabled).toBe(true);
  });

  test("per-provider interval is parsed and clamped to 15", () => {
    const cfg = mergeConfig({ providers: { kimi: { interval: 10 }, claude: { interval: 120 } } });
    expect(cfg.providers.kimi?.interval).toBe(15);
    expect(cfg.providers.claude?.interval).toBe(120);
  });

  test("absent provider interval stays undefined", () => {
    const cfg = mergeConfig({ providers: { kimi: { enabled: true } } });
    expect(cfg.providers.kimi?.interval).toBeUndefined();
  });

  test("non-number provider interval is ignored", () => {
    const cfg = mergeConfig({ providers: { kimi: { interval: "fast" as unknown as number } } });
    expect(cfg.providers.kimi?.interval).toBeUndefined();
  });

  test("unknown provider sections also accept interval", () => {
    const cfg = mergeConfig({ providers: { future: { enabled: true, interval: 30 } } });
    expect(cfg.providers.future?.interval).toBe(30);
  });

  test("garbage input falls back to defaults", () => {
    expect(mergeConfig(null)).toEqual(DEFAULTS);
    expect(mergeConfig("x")).toEqual(DEFAULTS);
  });
});
