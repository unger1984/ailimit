# Security Policy

## Reporting a vulnerability

Please report security issues privately via [GitHub Security Advisories](https://github.com/unger1984/ailimit/security/advisories/new). Do not open a public issue for security bugs.

## Scope

`ailimit` reads local credential files, environment variables, and (on macOS) the Keychain to call provider APIs. Bugs in how credentials are read, stored, transmitted, or cached are considered security issues and should be reported privately.
