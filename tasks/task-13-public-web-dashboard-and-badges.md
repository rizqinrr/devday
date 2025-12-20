# Task 13 — Public Web Dashboard, Drag-and-Drop Viewer & GitHub README Badges

**Fase:** 4  
**Prasyarat:** [Task 12](task-12-public-export-and-confirmed-sync.md)  
**Target:** Membangun web publik `devday` bergaya **Anti-AI-Slop** yang mendukung **Drag-and-Drop `devday-public.json`** tanpa akun (100% client-side), profil publik `web/@handle`, kartu shareable *1-Year Wrapped*, dan badge SVG untuk GitHub README.

---

## Komponen / Direktori yang Akan Ditambahkan (`web/`)

1. **Halaman Utama & Drag-and-Drop Viewer (`/` — 100% Client-Side, Tanpa Akun):**
   - Area dropzone bersih untuk file `devday-public.json`.
   - Validasi skema `schema_version = 1` langsung di browser (tanpa mengunggah file ke server jika user hanya ingin melihat/export gambar).
   - Langsung merender:
     - Statistik ringkasan (`Today`, `Month`, `Year`, `All`), heatmap 365 hari, breakdown harness & model, serta durasi aplikasi.
     - Tombol **Export PNG / SVG Card** untuk kartu *devday* maupun *1-Year Wrapped* yang bersih dan siap dibagikan.
2. **Backend API Ringan & Storage Agregat (untuk `devday sync`):**
   - Endpoint:
     - `POST /api/v1/sync` — validasi `@handle` + hash *sync key* (tidak menyimpan key mentah), validasi ketat schema Zero-PII (tolak field tak dikenal dengan `400 Bad Request`), simpan agregat per `@handle`.
     - `GET /api/v1/profile/:handle` — mengembalikan data publik agregat.
     - `GET /badge/:handle.svg` — menghasilkan **SVG badge dinamis** untuk dipasang di GitHub README (mis. `devday | 42.8M tokens · 312h coding`), dengan opsi query `?range=month|year|all&theme=light|dark`.
3. **Halaman Profil Publik (`/@handle` & `/@handle/wrapped/YYYY`):**
   - Menampilkan dashboard publik dan kartu *1-Year Wrapped* milik user yang memilih `devday sync`.
   - Standar visual identik dengan dashboard lokal (**Anti-AI-Slop**: tipografi editorial, `tabular-nums`, kontras tinggi, nol gradasi neon/glassmorphism, nol bahasa pemasaran AI).

---

## Pengujian

- Validasi drag-and-drop dengan file `devday-public.json` valid & file invalid/korup.
- Test endpoint `POST /api/v1/sync` menolak payload yang menyisipkan field non-allowlist (strict schema validation).
- Test endpoint `GET /badge/:handle.svg` menghasilkan SVG valid dengan header `Content-Type: image/svg+xml` dan cache header yang wajar.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] User baru dapat drag-and-drop `devday-public.json` dan melihat/mengunduh kartu statistik dalam `< 30 detik` tanpa perlu membuat akun.
- [ ] Profil publik `/@handle` dan badge SVG README berfungsi untuk user `devday sync`.
- [ ] Operator web secara arsitektur tidak pernah menerima atau menyimpan data PII user.
