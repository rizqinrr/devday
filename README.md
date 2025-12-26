# devday

Cross-platform Rust CLI for a read-only developer daily timeline.

`devday` answers four practical questions without manual input:

1. How many tokens and native/estimated credits or USD were spent across AI coding harnesses today, this month, this year, or all time?
2. Which applications were focused and for how long?
3. Optional short end-of-day reflections (`23:00` local reminder) via CLI or MCP with draft-and-confirm.
4. Offline single-file HTML dashboard, `1-Year Wrapped`, and optional Zero-PII public export.

## Build

```bash
cargo build --release
```

## Usage

```text
devday                         # Today summary (default)
devday today [--date YYYY-MM-DD]
devday month [YYYY-MM]
devday year [YYYY]
devday wrapped [YYYY] [--html [PATH]]
devday all
devday dashboard [--output PATH] [--no-open]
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
