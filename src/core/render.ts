/**
 * Frame rendering: assemble the whole frame in memory, write it in a
 * single stdout write (cursor home + clear-line per row + clear-to-end),
 * so the panel never flickers and never uses `clear`.
 */

import { BOLD, DIM, RST, CORAL, GOLD, resolveColorRgb } from "./format.ts";
import { UI } from "./strings.ts";
import type { Config } from "./config.ts";
import type { Provider, ProviderOptions } from "../providers/types.ts";
import { providerState } from "./fetch.ts";
import { availableUpdate } from "./version.ts";

export type Layout = "horizontal" | "vertical";

/** Pick the effective layout from config and the real tty width. */
export function resolveLayout(config: Config, columns: number): Layout {
  if (config.layout !== "auto") return config.layout;
  return columns >= config.layoutHMin ? "horizontal" : "vertical";
}

export function terminalColumns(): number {
  return process.stdout.columns || 80;
}

function headerColor(options: ProviderOptions): string {
  const rgb = resolveColorRgb(options.color);
  return rgb ? `\x1b[38;2;${rgb};1m` : BOLD;
}

/** Braille frames cycled next to a provider's name while its fetch runs. */
export const SPINNER_FRAMES = [
  "⠋",
  "⠙",
  "⠹",
  "⠸",
  "⠼",
  "⠴",
  "⠦",
  "⠧",
  "⠇",
  "⠏",
] as const;

/** Spinner glyph for an animation tick (cycles through SPINNER_FRAMES). */
export function spinFrame(tick: number): string {
  return SPINNER_FRAMES[tick % SPINNER_FRAMES.length] ?? SPINNER_FRAMES[0];
}

function titleLine(
  provider: Provider,
  options: ProviderOptions,
  layout: Layout,
  loading: boolean,
  spin: string,
): string {
  const color = headerColor(options);
  // The spinner spins in the provider's own header color.
  const marker = loading ? ` ${color}${spin}${RST}` : "";
  if (layout === "vertical")
    return `${DIM}${color}${provider.title}${RST}${marker}`;
  // Fixed-width name column keeps the window columns aligned.
  return `${color}${provider.title.padEnd(10)}${RST}${marker || " "} `;
}

/** Render one provider block (heading + content lines) for the frame. */
function renderProvider(
  provider: Provider,
  options: ProviderOptions,
  layout: Layout,
  spin: string,
): string[] {
  const state = providerState(provider);
  const lines: string[] = [
    titleLine(provider, options, layout, state.loading, spin),
  ];
  let content: string[];
  if (state.data !== null) {
    content = provider.view(state.data, layout);
  } else if (state.error) {
    content = [`${CORAL}${state.error}${RST}`];
  } else {
    content = [`${DIM}${UI.noData}${RST}`];
  }
  if (layout === "vertical") return [...lines, ...content.map((l) => `  ${l}`)];
  // horizontal: heading and content share one row
  return [lines[0] + content.join(" ")];
}

/** Build the full frame (array of rows) without writing anything. */
export function buildFrame(
  config: Config,
  active: ReadonlyArray<{ provider: Provider; options: ProviderOptions }>,
  layout: Layout,
  updatedAt: Date,
  spinTick = 0,
): string[] {
  const spin = spinFrame(spinTick);
  const hh = String(updatedAt.getHours()).padStart(2, "0");
  const mm = String(updatedAt.getMinutes()).padStart(2, "0");
  const ss = String(updatedAt.getSeconds()).padStart(2, "0");
  const update = availableUpdate();
  const notice = update ? ` ${DIM}·${RST} ${GOLD}${UI.updateHint(update)}${RST}` : "";
  const rows = [`${BOLD}${UI.title}${RST} ${DIM}· ${hh}:${mm}:${ss}${RST}${notice}`];
  for (const { provider, options } of active) {
    rows.push(...renderProvider(provider, options, layout, spin));
  }
  return rows;
}

/** Write the frame in one shot: cursor home, clear each row, clear the rest. */
export function drawFrame(rows: string[]): void {
  const out = "\x1b[H" + rows.map((r) => r + "\x1b[K").join("\r\n") + "\x1b[J";
  process.stdout.write(out);
}
