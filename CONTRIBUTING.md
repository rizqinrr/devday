# Contributing to devday

Thank you for contributing to `devday`.

## License

`devday` is licensed under the **PolyForm Noncommercial License 1.0.0**.
By contributing, you agree that your contributions are licensed under the same terms.

## Design Principles

1. **Read-only first:** Adapters never modify, move, or rewrite AI harness log files.
2. **Zero-PII:** Never store prompt text, assistant responses, repository paths, `cwd`, or window titles in `UsageEvent`, `activity.db`, or `PublicPayload`.
3. **Anti-AI-Slop UI:** Keep CLI, local HTML dashboards, and public web pages plain, high-contrast, tabular-numeric, and free of decorative fluff or marketing copy.

## Adding a New Harness Adapter

1. Create `src/adapters/<harness>.rs` implementing `HarnessAdapter` (`Send + Sync`):
   - `kind(&self) -> HarnessKind`
   - `discover_paths(&self, config: &AppConfig) -> Vec<PathBuf>`
   - `parse_path(&self, path: &Path) -> AdapterParseResult`
2. Add an anonymous fixture under `tests/fixtures/` containing no personal data, paths, or secrets.
3. Add unit tests verifying valid parsing, missing optional fields, and graceful handling of corrupt lines.
4. Register the adapter in `AdapterRegistry::default_v1()` inside `src/adapters/mod.rs`.

## Local Checks

```bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## Commit Style

Keep commits small and focused (atomic **1 file per commit** is used in this repository).
