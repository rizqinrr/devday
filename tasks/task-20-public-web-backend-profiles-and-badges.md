# Task 20 — Backend Web Publik, Halaman Profil `/@handle`, Badge SVG & Rilis `v0.1.0`

**Fase:** 4 & Rilis Resmi  
**Prasyarat:** [Task 14](task-14-fmt-clippy-and-real-log-verification.md), [Task 19](task-19-sync-init-and-http-client.md)  
**Target:** Menyediakan backend web publik ringan untuk menerima `devday sync`, menyajikan halaman profil `/@handle` + `/@handle/wrapped/YYYY`, badge SVG dinamis untuk GitHub README, serta menyiapkan tag rilis pertama `v0.1.0`.

---

## Komponen yang Akan Ditambahkan (`web/api/` atau Worker terpisah)

1. **Strict Zero-PII Sync API (`POST /api/v1/sync`):**
   - Validasi header `Authorization: Bearer <sync_key>`:
     - Simpan hanya `SHA-256(sync_key)` di database (tidak pernah menyimpan key mentah).
     - Jika `@handle` belum ada → klaim `@handle` baru dengan hash key tersebut; jika sudah ada → verifikasi hash key cocok (`401 Unauthorized` bila beda).
   - Validasi ketat skema `PublicPayload` (`schema_version === 1`, tolak field tak dikenal dengan `400 Bad Request`, batas ukuran payload wajar mis. `512 KB`).
   - Merge agregat harian ke storage (mis. Cloudflare D1 / KV atau SQLite server).
2. **Profile API & SSR/Static Pages:**
   - `GET /api/v1/profile/:handle` → mengembalikan JSON agregat publik + ringkasan *1-Year Wrapped*.
   - `GET /@:handle` → halaman profil publik Anti-AI-Slop (heatmap 365 hari, breakdown harness/model/app, `tabular-nums`, tanpa cookie tracking/analytics pihak ketiga).
   - `GET /@:handle/wrapped/:year` → kartu rekap *1-Year Wrapped* publik siap dibagikan.
3. **GitHub README SVG Badge (`GET /badge/:handle.svg`):**
   - Menghasilkan SVG ringan (`Content-Type: image/svg+xml`, `Cache-Control: public, max-age=1800`):
     - Contoh isi: `devday | 42.8M tokens · 312h coding`
     - Query opsional: `?range=month|year|all&theme=light|dark`.
4. **Checklist Rilis `v0.1.0`:**
   - Pastikan [LICENSE](file:///media/rizqi/DATA/01_Coding/nProjects/devday/LICENSE) verbatim PolyForm Noncommercial 1.0.0 sudah terpasang *(sudah selesai)*.
   - Buat `CHANGELOG.md` untuk `v0.1.0`.
   - Buat git tag `v0.1.0` dan push agar `.github/workflows/release.yml` membangun serta mengunggah prebuilt binary untuk Linux, Windows (`.exe`), dan macOS (Intel + Apple Silicon).

---

## Pengujian

- Test `POST /api/v1/sync` menolak field tambahan di luar allowlist Zero-PII (`400 Bad Request`).
- Test `POST /api/v1/sync` menolak `sync_key` salah untuk `@handle` yang sudah terdaftar (`401 Unauthorized`).
- Test `GET /badge/:handle.svg` mengembalikan XML SVG valid dan meng-escape karakter khusus pada `@handle`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Alur end-to-end `devday sync --init` → `devday sync` → buka `/@handle` → pasang `![devday](.../badge/handle.svg)` di README berjalan mulus.
- [ ] Drag-and-drop `devday-public.json` di `/` tetap 100% client-side tanpa akun.
- [ ] Rilis `v0.1.0` terbit di GitHub Releases dengan binary lintas OS.
