/**
 * Formatting helpers: ANSI colors, progress bars, token amounts,
 * time-until-reset, window labels. Ported 1:1 from the bash prototype.
 */

export const RST = "\x1b[0m";
export const DIM = "\x1b[38;2;80;80;80m";
export const BOLD = "\x1b[1m";
export const SAGE = "\x1b[38;2;150;210;150m";
export const GOLD = "\x1b[38;2;215;195;125m";
export const CORAL = "\x1b[38;2;225;150;150m";

/** Named header colors for the config: name → "R;G;B" truecolor. */
export const NAMED_COLORS: Record<string, string> = {
  gold: "200;170;100",
  red: "220;90;90",
  orange: "230;160;90",
  yellow: "225;200;110",
  green: "130;190;130",
  teal: "100;185;185",
  cyan: "120;205;225",
  blue: "110;170;210",
  purple: "175;130;190",
  pink: "190;130;175",
  gray: "155;155;155",
  white: "235;235;235",
};

/** Config color string → "R;G;B": resolves names case-insensitively; null when absent/invalid. */
export function resolveColorRgb(color: string | undefined): string | null {
  if (!color) return null;
  const rgb = NAMED_COLORS[color.toLowerCase()] ?? color;
  return /^\d{1,3};\d{1,3};\d{1,3}$/.test(rgb) ? rgb : null;
}

/** Percent text color: >80 coral, >50 gold, otherwise sage. */
export function pctColor(pct: number): string {
  if (pct > 80) return CORAL;
  if (pct > 50) return GOLD;
  return SAGE;
}

/** ▰▱ bar of `width` cells; 0 < pct < (100/width) still fills one cell. */
export function makeBar(pct: number, width = 5): string {
  let filled = Math.floor((pct * width) / 100);
  if (pct > 0 && filled === 0) filled = 1;
  if (filled > width) filled = width;
  const color = pctColor(pct);
  return color + "▰".repeat(filled) + DIM + "▱".repeat(width - filled) + RST;
}

/** Floor-based percent of used/limit; null when used or limit is unknown. */
export function pctOf(used: number, limit: number): number | null {
  if (!Number.isFinite(used) || !(limit > 0)) return null;
  return Math.floor((used * 100) / limit);
}

/**
 * Token amount: 36296 → "36,2K", 5997188 → "5,99M" (rounded down,
 * comma as the decimal separator).
 */
export function fmtTokens(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "?";
  if (n >= 1_000_000) return fmtFixed(n / 1_000_000, 2) + "M";
  if (n >= 1_000) return fmtFixed(n / 1_000, 1) + "K";
  return String(Math.floor(n));
}

function fmtFixed(value: number, digits: number): string {
  const factor = 10 ** digits;
  return (Math.floor(value * factor) / factor).toFixed(digits).replace(".", ",");
}

/** Seconds → "3h12m" / "4d2h" / "<1m" / "now". */
export function fmtDiff(diffSec: number): string {
  if (diffSec <= 0) return "now";
  if (diffSec < 60) return "<1m";
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${m}m`;
  return `${m}m`;
}

/** ISO timestamp (UTC, e.g. "2026-07-30T18:00:00Z") → time until reset. */
export function fmtResetIso(ts: string | null | undefined, nowMs = Date.now()): string {
  if (!ts) return "";
  const ms = Date.parse(ts.length === 19 ? ts + "Z" : ts);
  if (Number.isNaN(ms)) return "";
  return fmtDiff(Math.floor((ms - nowMs) / 1000));
}

/** Epoch seconds → time until reset. */
export function fmtResetEpoch(epoch: number | null | undefined, nowMs = Date.now()): string {
  if (!epoch || !Number.isFinite(epoch) || epoch <= 0) return "";
  return fmtDiff(epoch - Math.floor(nowMs / 1000));
}

/** Window duration in seconds → label: 18000=5h, 86400=1d, 604800=7d. */
export function windowLabel(seconds: number): string {
  if (seconds === 18000) return "5h";
  if (seconds === 86400) return "1d";
  if (seconds === 604800) return "7d";
  if (!Number.isFinite(seconds) || seconds <= 0) return "win";
  return `${Math.floor(seconds / 3600)}h`;
}

/**
 * One usage window as a content line (vertical layout) or a fixed-width
 * segment (horizontal layout): label, bar, colored percent, dim reset time.
 */
export function windowPart(label: string, pct: number, reset: string, layout: "horizontal" | "vertical"): string {
  const color = pctColor(pct);
  const head = `${label.padEnd(3)} ${makeBar(pct)} ${color}${String(pct).padStart(3)}%${RST}`;
  if (layout === "vertical") {
    return reset ? `${head} ${DIM}${"· "}${reset}${RST}` : head;
  }
  // Fixed segment width keeps window columns aligned across providers.
  return `${head} ${DIM}${reset.padEnd(5)}${RST} `;
}
