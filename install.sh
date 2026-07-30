#!/usr/bin/env sh
# ailimit installer for macOS and Linux.
#
#   curl -fsSL https://raw.githubusercontent.com/unger1984/ailimit/main/install.sh | sh
#
# Environment overrides:
#   AILIMIT_VERSION     release tag to install (default: latest)
#   AILIMIT_INSTALL_DIR where to put the binary (default: ~/.local/bin)
#   AILIMIT_REPO        GitHub repo slug (default: unger1984/ailimit)

set -eu

REPO="${AILIMIT_REPO:-unger1984/ailimit}"
INSTALL_DIR="${AILIMIT_INSTALL_DIR:-$HOME/.local/bin}"

log() { printf '%s\n' "$*"; }
die() { log "error: $*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || die "'$1' is required but not installed"; }

# --- detect platform -------------------------------------------------------
OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"

case "$OS" in
  darwin|linux) ;;
  *) die "unsupported OS: $OS (on Windows use install.ps1)" ;;
esac

case "$ARCH" in
  x86_64|amd64) ARCH="x64" ;;
  arm64|aarch64) ARCH="arm64" ;;
  *) die "unsupported architecture: $ARCH" ;;
esac

ASSET="ailimit-${OS}-${ARCH}"

# --- resolve download URL --------------------------------------------------
if [ -n "${AILIMIT_VERSION:-}" ]; then
  BASE="https://github.com/${REPO}/releases/download/${AILIMIT_VERSION}"
else
  BASE="https://github.com/${REPO}/releases/latest/download"
fi

need curl
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

log "Downloading ${ASSET} from ${REPO}..."
curl -fsSL "${BASE}/${ASSET}" -o "${TMP}/${ASSET}" || die "download failed: ${BASE}/${ASSET}"

# --- verify checksum (best effort: skipped when checksums are missing) -----
if curl -fsSL "${BASE}/checksums.txt" -o "${TMP}/checksums.txt" 2>/dev/null; then
  EXPECTED="$(grep " ${ASSET}\$" "${TMP}/checksums.txt" | cut -d' ' -f1)"
  if [ -n "$EXPECTED" ]; then
    if command -v shasum >/dev/null 2>&1; then
      ACTUAL="$(shasum -a 256 "${TMP}/${ASSET}" | cut -d' ' -f1)"
    elif command -v sha256sum >/dev/null 2>&1; then
      ACTUAL="$(sha256sum "${TMP}/${ASSET}" | cut -d' ' -f1)"
    else
      ACTUAL=""
    fi
    if [ -n "$ACTUAL" ] && [ "$ACTUAL" != "$EXPECTED" ]; then
      die "checksum mismatch for ${ASSET}"
    fi
    [ -n "$ACTUAL" ] && log "Checksum OK."
  fi
fi

# --- install ---------------------------------------------------------------
mkdir -p "$INSTALL_DIR"
mv "${TMP}/${ASSET}" "${INSTALL_DIR}/ailimit"
chmod +x "${INSTALL_DIR}/ailimit"

log "Installed: ${INSTALL_DIR}/ailimit"

case ":$PATH:" in
  *":${INSTALL_DIR}:"*) ;;
  *)
    log ""
    log "Note: ${INSTALL_DIR} is not in your PATH. Add it, e.g.:"
    log "  export PATH=\"${INSTALL_DIR}:\$PATH\""
    ;;
esac

log ""
log "Run 'ailimit --init' to create the default config, then 'ailimit'."
