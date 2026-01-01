# devday

[![CI](https://github.com/rizqinrr/devday/actions/workflows/ci.yml/badge.svg)](https://github.com/rizqinrr/devday/actions/workflows/ci.yml)
[![Installs](https://img.shields.io/endpoint?url=https://rizqinrr.github.io/devday/stats.json)](https://github.com/rizqinrr/devday/releases)
[![Stars](https://img.shields.io/github/stars/rizqinrr/devday?color=2563eb)](https://github.com/rizqinrr/devday/stargazers)
[![Docs](https://img.shields.io/badge/docs-rizqinrr.github.io%2Fdevday-2563eb)](https://rizqinrr.github.io/devday/docs/)
[![Security](https://img.shields.io/badge/privacy-zero--PII-059669)](./SECURITY.md)

<p align="center">
  <img src="./landing/og-preview.png" alt="devday dashboard and 2026 Wrapped preview" width="840" />
</p>

Cross-platform Rust CLI for a read-only developer daily timeline.

`devday` answers four practical questions without manual input:

1. How many tokens and native/estimated credits or USD were spent across AI coding harnesses today, this month, this year, or all time?
2. Which applications were focused and for how long?
3. Optional short end-of-day reflections (`00:00` local 24h cycle) via CLI or MCP with draft-and-confirm.
4. Offline single-file HTML dashboard, `1-Year Wrapped` Studio (8 layouts), and optional Zero-PII public export.

## Install

**macOS / Linux:**
```bash
curl -fsSL https://rizqinrr.github.io/devday/install.sh | sh
```

**Windows (PowerShell):**
```powershell
irm https://rizqinrr.github.io/devday/install.ps1 | iex
```

**Build from Source (Cargo):**
```bash
cargo install --git https://github.com/rizqinrr/devday
```

## Usage

```text
devday                         # Today summary (default)
devday today [--date YYYY-MM-DD]
devday month [YYYY-MM]
devday year [YYYY]
devday wrapped [YYYY] [--html [PATH]]
devday all
devday dashboard [--live] [--port 4173] [--interval 15] [--output PATH] [--no-open]
devday watch [--flush-interval SECS] [--idle-secs SECS]
devday mcp
devday reflect [--date YYYY-MM-DD]
devday export --public [--output devday-public.json]
devday sync [--dry-run]
```

## Common Flags

- `--harness <name>` (`antigravity`, `claude-code`, `opencode`, `kiro`, `codex`, `deepseek`, `gemini-cli`, `copilot`, `pi`, `cursor`)
- `--cost-mode <auto|calculate|display>`
- `--by-model`
- `--by-app`
- `--json`
- `--tz <offset>` (e.g. `UTC+7` or `Asia/Jakarta`)

## License

PolyForm Noncommercial License 1.0.0 — see [LICENSE](LICENSE).
