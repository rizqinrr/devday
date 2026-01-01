# Security Policy

## Security & Privacy Model

`devday` is designed as a **strictly read-only, local-first, zero-PII** developer tool:

- **Read-only harness access:** Log adapters only read local files and SQLite databases in read-only mode (`SQLITE_OPEN_READ_ONLY` / `immutable=1` fallback). `devday` never writes to or modifies your AI tool logs.
- **No network telemetry:** `devday` makes zero outbound network requests during normal operation (`stats`, `dashboard`, `wrapped`, `watch`, `reflect`, `mcp`, `export`). Network access only occurs if you explicitly run `devday sync` and confirm the payload preview.
- **Localhost-only live server:** `devday dashboard --live` binds strictly to `127.0.0.1` (loopback) with `Cache-Control: no-store`. It is never exposed to LAN or public interfaces.
- **Zero-PII exports:** `PublicPayload` uses strict allowlist serialization (`#[serde(deny_unknown_fields)]`) and never includes prompts, code snippets, file paths, window titles, URLs, credentials, or local project names.

## Verifying Release Binaries

Official release artifacts on GitHub Releases include a `SHA256SUMS` file. Verify your downloaded archive before extracting:

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

## Reporting a Vulnerability

If you discover a security issue (such as a PII leak in `PublicPayload`, path traversal, or unsafe file/HTTP handling):

1. Please **do not** open a public GitHub issue with exploit details.
2. Report it privately via [GitHub Security Advisories](https://github.com/rizqinrr/devday/security/advisories/new).
3. Include steps to reproduce and the `devday --version` output. We aim to acknowledge reports within 48 hours.
