# Daftar Task Implementasi `devday`

Dokumen ini memecah [PRD.md](../PRD.md) (v1.1) menjadi urutan task kerja yang rinci dan independen, dari inisialisasi proyek Rust hingga rilis web publik.

> **Aturan Commit Wajib:** Setiap perubahan **1 file = 1 git commit** (atomic commit). Jangan pernah melakukan batch-stage (`git add .` / `git add -A`).

## Peta Urutan Task

### Fase 1 — MVP: CLI Token & Credit Multi-Harness
| No | File Task | Fokus Utama |
|---|---|---|
| 00 | [task-00-init-rust-project.md](task-00-init-rust-project.md) | Inisialisasi Cargo, lisensi PolyForm Noncommercial 1.0.0, `.gitignore`, `README.md`, kerangka CLI `clap` |
| 01 | [task-01-core-model-config.md](task-01-core-model-config.md) | Model data standar (`UsageEvent`, `DailySummary`, dll.) & loader `config.toml`/`pricing.toml` lintas OS (`jiff`, `directories`) |
| 02 | [task-02-pricing-engine.md](task-02-pricing-engine.md) | Embedded pricing snapshot (`default_prices.json`), `FxHashMap`, tarif cache/long-context, & `--cost-mode` (`auto`/`calculate`/`display`) |
| 03 | [task-03-adapter-trait-and-parallel-loader.md](task-03-adapter-trait-and-parallel-loader.md) | Trait `HarnessAdapter`, registry adapter, & *size-chunked parallel loader* (`std::thread::scope`) |
| 04 | [task-04-adapters-v1.md](task-04-adapters-v1.md) | 4 adapter bawaan: Antigravity, Claude Code, OpenCode (SQLite read-only), Kiro (`creditSplit`) + fixture tests |
| 05 | [task-05-aggregation-dedup-and-cli-views.md](task-05-aggregation-dedup-and-cli-views.md) | Deduplikasi event, delta token, agregasi `today`/`month`/`year`/`wrapped`/`all`, output terminal Anti-AI-Slop & `--json` |

### Fase 2 — Static HTML Dashboard, 1-Year Wrapped & MCP Refleksi
| No | File Task | Fokus Utama |
|---|---|---|
| 06 | [task-06-static-html-dashboard-and-wrapped.md](task-06-static-html-dashboard-and-wrapped.md) | Generator single-file static HTML `devday dashboard` & kartu `devday wrapped [YYYY]` (100% offline, Anti-AI-Slop) |
| 07 | [task-07-mcp-server-rmcp.md](task-07-mcp-server-rmcp.md) | MCP server `devday mcp` berbasis `rmcp` (`transport-io`, `#[tool_router]`, logging ketat ke `stderr`) |
| 08 | [task-08-daily-reflection-and-scheduler.md](task-08-daily-reflection-and-scheduler.md) | `devday reflect`, alur *draft & konfirmasi*, mirror opsional Obsidian, & pengingat 23:00 WIB lintas OS |

### Fase 3 — Cross-Platform App Activity Watcher & Ekosistem Adapter
| No | File Task | Fokus Utama |
|---|---|---|
| 09 | [task-09-activity-watcher-core-and-sqlite.md](task-09-activity-watcher-core-and-sqlite.md) | Core `devday watch`: RAM buffer, *heartbeat merging* (`pulsetime` 15s), flush 5m SQLite, & integrasi `--by-app` |
| 10 | [task-10-os-watcher-drivers-and-activitywatch.md](task-10-os-watcher-drivers-and-activitywatch.md) | Driver native Linux (Wayland/X11 ref `awatcher`), Windows (Win32), macOS (CoreGraphics), & reader ActivityWatch |
| 11 | [task-11-community-adapters-and-ci-release.md](task-11-community-adapters-and-ci-release.md) | `CONTRIBUTING.md`, adapter komunitas (Codex CLI, Cursor, Gemini CLI), & GitHub Actions rilis binary lintas OS |

### Fase 4 — Public Web Dashboard & Shareable Stats
| No | File Task | Fokus Utama |
|---|---|---|
| 12 | [task-12-public-export-and-confirmed-sync.md](task-12-public-export-and-confirmed-sync.md) | `devday export --public` (audit Zero-PII) & `devday sync` (`@handle` + preview payload + konfirmasi `[y/N]`) |
| 13 | [task-13-public-web-dashboard-and-badges.md](task-13-public-web-dashboard-and-badges.md) | Web publik Anti-AI-Slop (drag-and-drop JSON tanpa akun, profil `web/@handle`, kartu Wrapped, badge SVG GitHub) |
