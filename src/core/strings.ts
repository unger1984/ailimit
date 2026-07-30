/**
 * User-facing panel strings.
 *
 * The whole project — code, comments, docs, and the panel UI — is in
 * English. Keep every user-visible string here so the UI stays consistent
 * and can be localized later if needed.
 */
export const UI = {
  title: "AILimit",
  noData: "no data",
  unavailable: "unavailable",
  unlimited: "unlimited",
  balancePrefix: "remaining ",
  /** Shared fetch failure reasons (providers may use more specific ones). */
  noToken: "no token",
  networkDown: "network unreachable",
  resetSeparator: "· ",
  /** Title hint shown when a newer release exists. */
  updateHint: (tag: string) => `update ${tag} → run: ailimit update`,
} as const;
