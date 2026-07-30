import { describe, expect, test } from "bun:test";
import {
  CORAL,
  DIM,
  GOLD,
  RST,
  SAGE,
  fmtDiff,
  fmtResetEpoch,
  fmtResetIso,
  fmtTokens,
  makeBar,
  pctColor,
  pctOf,
  resolveColorRgb,
  windowLabel,
  windowPart,
} from "../src/core/format.ts";

describe("resolveColorRgb", () => {
  test("resolves names case-insensitively", () => {
    expect(resolveColorRgb("blue")).toBe("110;170;210");
    expect(resolveColorRgb("Gold")).toBe("200;170;100");
  });
  test("passes through a raw R;G;B string", () => {
    expect(resolveColorRgb("1;2;3")).toBe("1;2;3");
  });
  test("absent or invalid → null (bold white header)", () => {
    expect(resolveColorRgb(undefined)).toBeNull();
    expect(resolveColorRgb("")).toBeNull();
    expect(resolveColorRgb("chartreuse")).toBeNull();
  });
});

describe("pctColor", () => {
  test("thresholds: >80 coral, >50 gold, else sage", () => {
    expect(pctColor(81)).toBe(CORAL);
    expect(pctColor(80)).toBe(GOLD);
    expect(pctColor(51)).toBe(GOLD);
    expect(pctColor(50)).toBe(SAGE);
    expect(pctColor(0)).toBe(SAGE);
  });
});

describe("makeBar", () => {
  const strip = (s: string) => s.replace(/\x1b\[[0-9;]+m/g, "");

  test("0% is all empty", () => {
    expect(strip(makeBar(0))).toBe("▱▱▱▱▱");
  });
  test("1% still fills one cell", () => {
    expect(strip(makeBar(1))).toBe("▰▱▱▱▱");
  });
  test("19% fills one cell", () => {
    expect(strip(makeBar(19))).toBe("▰▱▱▱▱");
  });
  test("20% fills one cell", () => {
    expect(strip(makeBar(20))).toBe("▰▱▱▱▱");
  });
  test("60% fills three cells", () => {
    expect(strip(makeBar(60))).toBe("▰▰▰▱▱");
  });
  test("100% is all filled and capped", () => {
    expect(strip(makeBar(100))).toBe("▰▰▰▰▰");
    expect(strip(makeBar(150))).toBe("▰▰▰▰▰");
  });
  test("bar carries fill and dim colors", () => {
    expect(makeBar(60)).toContain(GOLD);
    expect(makeBar(60)).toContain(DIM);
    expect(makeBar(60)).toContain(RST);
  });
});

describe("pctOf", () => {
  test("floors the ratio", () => {
    expect(pctOf(35, 100)).toBe(35);
    expect(pctOf(1, 3)).toBe(33);
  });
  test("null when limit is unknown", () => {
    expect(pctOf(5, 0)).toBeNull();
    expect(pctOf(5, -1)).toBeNull();
  });
  test("null when used is not finite (window just reset)", () => {
    expect(pctOf(NaN, 100)).toBeNull();
    expect(pctOf(Infinity, 100)).toBeNull();
  });
});

describe("fmtTokens", () => {
  test("plain under 1000", () => {
    expect(fmtTokens(999)).toBe("999");
    expect(fmtTokens(0)).toBe("0");
  });
  test("K with one comma decimal, floored", () => {
    expect(fmtTokens(36296)).toBe("36,2K");
    expect(fmtTokens(1999)).toBe("1,9K");
  });
  test("M with two comma decimals, floored", () => {
    expect(fmtTokens(5997188)).toBe("5,99M");
    expect(fmtTokens(1000000)).toBe("1,00M");
  });
  test("garbage → ?", () => {
    expect(fmtTokens(NaN)).toBe("?");
    expect(fmtTokens(-5)).toBe("?");
  });
});

describe("fmtDiff", () => {
  test("boundaries", () => {
    expect(fmtDiff(0)).toBe("now");
    expect(fmtDiff(-10)).toBe("now");
    expect(fmtDiff(59)).toBe("<1m");
    expect(fmtDiff(60)).toBe("1m");
    expect(fmtDiff(3 * 3600 + 12 * 60)).toBe("3h12m");
    expect(fmtDiff(4 * 86400 + 2 * 3600)).toBe("4d2h");
  });
});

describe("fmtResetIso / fmtResetEpoch", () => {
  const now = Date.UTC(2026, 6, 30, 12, 0, 0); // 2026-07-30T12:00:00Z

  test("ISO without Z is treated as UTC", () => {
    expect(fmtResetIso("2026-07-30T15:12:00", now)).toBe("3h12m");
    expect(fmtResetIso("2026-07-30T15:12:00Z", now)).toBe("3h12m");
  });
  test("empty/garbage → empty string", () => {
    expect(fmtResetIso("", now)).toBe("");
    expect(fmtResetIso(null, now)).toBe("");
    expect(fmtResetIso("not-a-date", now)).toBe("");
  });
  test("epoch seconds", () => {
    expect(fmtResetEpoch(now / 1000 + 4 * 86400 + 2 * 3600, now)).toBe("4d2h");
    expect(fmtResetEpoch(0, now)).toBe("");
    expect(fmtResetEpoch(null, now)).toBe("");
  });
});

describe("windowLabel", () => {
  test("known durations", () => {
    expect(windowLabel(18000)).toBe("5h");
    expect(windowLabel(86400)).toBe("1d");
    expect(windowLabel(604800)).toBe("7d");
  });
  test("other durations fall back to hours", () => {
    expect(windowLabel(3600)).toBe("1h");
    expect(windowLabel(7200)).toBe("2h");
  });
  test("invalid → win", () => {
    expect(windowLabel(0)).toBe("win");
    expect(windowLabel(NaN)).toBe("win");
  });
});

describe("windowPart", () => {
  test("vertical includes reset after a separator", () => {
    const part = windowPart("5h", 23, "3h12m", "vertical");
    expect(part).toContain("5h");
    expect(part).toContain(" 23%");
    expect(part).toContain("· 3h12m");
  });
  test("vertical omits reset when empty", () => {
    expect(windowPart("mo", 40, "", "vertical")).not.toContain("·");
  });
  test("horizontal pads the reset column to fixed width", () => {
    const part = windowPart("7d", 61, "", "horizontal");
    expect(part.endsWith(`${RST} `)).toBe(true);
  });
});
