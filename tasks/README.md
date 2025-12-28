# Daftar Task Implementasi `devday`

Dokumen ini memecah [PRD.md](../PRD.md) (v1.1) menjadi urutan task kerja yang rinci dan independen, dari inisialisasi proyek Rust hingga rilis web publik dan `v0.1.0`.

> **Aturan Commit Wajib:** Setiap perubahan **1 file = 1 git commit** (atomic commit). Jangan pernah melakukan batch-stage (`git add .` / `git add -A`).

## Peta Urutan Task

### Fase 1 — MVP: CLI Token & Credit Multi-Harness
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 00 | Selesai | [task-00-init-rust-project.md](task-00-init-rust-project.md) | Inisialisasi Cargo, lisensi PolyForm Noncommercial 1.0.0, `.gitignore`, `README.md`, kerangka CLI `clap` |
| 01 | Selesai | [task-01-core-model-config.md](task-01-core-model-config.md) | Model data standar (`UsageEvent`, `DailySummary`, dll.) & loader `config.toml`/`pricing.toml` lintas OS (`jiff`, `directories`) |
| 02 | Selesai | [task-02-pricing-engine.md](task-02-pricing-engine.md) | Embedded pricing snapshot (`default_prices.json`), `FxHashMap`, tarif cache/long-context, & `--cost-mode` (`auto`/`calculate`/`display`) |
| 03 | Selesai | [task-03-adapter-trait-and-parallel-loader.md](task-03-adapter-trait-and-parallel-loader.md) | Trait `HarnessAdapter`, registry adapter, & *size-chunked parallel loader* (`std::thread::scope`) |
| 04 | Selesai | [task-04-adapters-v1.md](task-04-adapters-v1.md) | 4 adapter bawaan: Antigravity, Claude Code, OpenCode (SQLite read-only), Kiro (`creditSplit`) + fixture tests |
| 05 | Selesai | [task-05-aggregation-dedup-and-cli-views.md](task-05-aggregation-dedup-and-cli-views.md) | Deduplikasi event, delta token, agregasi `today`/`month`/`year`/`wrapped`/`all`, output terminal Anti-AI-Slop & `--json` |

### Fase 2 — Static HTML Dashboard, 1-Year Wrapped & MCP Refleksi
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 06 | Selesai | [task-06-static-html-dashboard-and-wrapped.md](task-06-static-html-dashboard-and-wrapped.md) | Generator single-file static HTML `devday dashboard` & kartu `devday wrapped [YYYY]` (100% offline, Anti-AI-Slop) |
| 07 | Selesai | [task-07-mcp-server-rmcp.md](task-07-mcp-server-rmcp.md) | MCP server `devday mcp` berbasis `rmcp` (`transport-io`, `#[tool_router]`, logging ketat ke `stderr`) |
| 08 | Selesai | [task-08-daily-reflection-and-scheduler.md](task-08-daily-reflection-and-scheduler.md) | `devday reflect`, alur *draft & konfirmasi*, mirror opsional Obsidian, & pengingat 23:00 WIB lintas OS |

### Fase 3 — Cross-Platform App Activity Watcher & Ekosistem Adapter
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 09 | Selesai | [task-09-activity-watcher-core-and-sqlite.md](task-09-activity-watcher-core-and-sqlite.md) | Core `devday watch`: RAM buffer, *heartbeat merging* (`pulsetime` 15s), flush 5m SQLite, & integrasi `--by-app` |
| 10 | Selesai | [task-10-os-watcher-drivers-and-activitywatch.md](task-10-os-watcher-drivers-and-activitywatch.md) | Driver native Linux/Windows/macOS + reader ActivityWatch SQLite & REST API |
| 11 | Selesai | [task-11-community-adapters-and-ci-release.md](task-11-community-adapters-and-ci-release.md) | `CONTRIBUTING.md`, adapter komunitas (Codex, DeepSeek, Gemini CLI, Copilot, Pi, Cursor), & CI/Release GitHub Actions |

### Fase 4 — Public Web Dashboard & Shareable Stats
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 12 | Selesai | [task-12-public-export-and-confirmed-sync.md](task-12-public-export-and-confirmed-sync.md) | `devday export --public` (audit Zero-PII) & `devday sync` (`--init`, preview, konfirmasi `[y/N]`, HTTP POST) |
| 13 | Selesai | [task-13-public-web-dashboard-and-badges.md](task-13-public-web-dashboard-and-badges.md) | `web/index.html` client-side drag-and-drop + backend `web/server.mjs`, profil `/@handle`, & badge SVG |

### Fase Lanjutan — Hardening, Driver Native Penuh, Ekosistem & Web Backend
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 14 | Selesai | [task-14-fmt-clippy-and-real-log-verification.md](task-14-fmt-clippy-and-real-log-verification.md) | Bersihkan warning `fmt`/`clippy`, verifikasi live scan log asli (`< 500 ms`), & pastikan CI GitHub hijau |
| 15 | Selesai | [task-15-mcp-stdio-integration-tests.md](task-15-mcp-stdio-integration-tests.md) | Test integrasi end-to-end proses `devday mcp` (`initialize`, `tools/list`, `tools/call`, audit `stdout`) |
| 16 | Selesai | [task-16-native-watcher-drivers-win-gnome-macos.md](task-16-native-watcher-drivers-win-gnome-macos.md) | Driver native Windows (`windows-sys`), Linux (Hyprland/Sway/X11/GNOME idle), macOS idle (`ioreg`), & `SIGINT`/`SIGTERM` flush |
| 17 | Selesai | [task-17-activitywatch-rest-api-reader.md](task-17-activitywatch-rest-api-reader.md) | Reader local REST API ActivityWatch (`127.0.0.1:5600/api/0/buckets/`) dengan timeout 500 ms & Zero-PII |
| 18 | Selesai | [task-18-community-adapters-codex-gemini-cursor.md](task-18-community-adapters-codex-gemini-cursor.md) | Adapter lanjutan: Codex CLI, DeepSeek Harness, Gemini CLI, Copilot, Pi, & Cursor + fixture tests |
| 19 | Selesai | [task-19-sync-init-and-http-client.md](task-19-sync-init-and-http-client.md) | `devday sync --init` (`@handle` + sync key `0600`) & HTTP `POST` client (`ureq` + `rustls`) |
| 20 | Selesai | [task-20-public-web-backend-profiles-and-badges.md](task-20-public-web-backend-profiles-and-badges.md) | Backend web publik `web/server.mjs` (`/api/v1/sync`, `/@handle`, `/badge/:handle.svg`) — rilis/changelog ditunda |

### Dashboard v2 — shadcn/ui + Recharts, Multi-Range Picker & 10B+ Seed
| No | Status | File Task | Fokus Utama |
|---|---|---|---|
| 21 | Selesai | [task-21-dashboard-multi-range-payload.md](task-21-dashboard-multi-range-payload.md) | Perluas `DashboardPayload` (`by_month_current_year`, `by_year`, `all_monthly`) & flag `devday dashboard --data` |
| 22 | Selesai | [task-22-seed-generator-10b-frontier.md](task-22-seed-generator-10b-frontier.md) | Generator seed terisolasi `10B+` token model frontier (DeepSeek Pro/v4.1, GLM 5.2/5.3, Qwen, Fable, dll., tanpa label demo) |
| 23 | Selesai | [task-23-shadcn-recharts-ui-scaffold.md](task-23-shadcn-recharts-ui-scaffold.md) | Scaffold modular `ui/` (React + Vite + Tailwind + shadcn/ui ramping + Recharts, mudah di-maintain) |
| 24 | Selesai | [task-24-dashboard-views-charts-and-wrapped-studio.md](task-24-dashboard-views-charts-and-wrapped-studio.md) | View `Today`, `Month` (bulan tahun ini), `Year` (pilih tahun), `All` (line/bar bulanan dari awal), & `Wrapped` studio |
