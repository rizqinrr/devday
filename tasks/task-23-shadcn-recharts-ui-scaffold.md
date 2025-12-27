# Task 23 — Scaffold Modular UI (`ui/`): React + Vite + Tailwind + shadcn/ui + Recharts

**Fase:** Dashboard v2 (shadcn/ui + Recharts)  
**Prasyarat:** [Task 21](task-21-dashboard-multi-range-payload.md), [Task 22](task-22-seed-generator-10b-frontier.md)  
**Target:** Membangun workspace frontend yang bersih, modular, dan mudah di-maintain di bawah `ui/` dengan estetika komponen **shadcn/ui** + **Recharts**, tanpa membawa bloat dependency yang tidak perlu dari template `shadcndashboard` (tanpa `@tiptap`, `framer-motion`, `embla-carousel`, `msw`, `chance`).

---

## Struktur Direktori `ui/` (Modular & Maintainable)

```text
ui/
├── package.json             # React 19, Vite, Tailwind CSS, Recharts, lucide-react, clsx, tailwind-merge
├── tsconfig.json
├── vite.config.ts           # Mendukung `vite dev` (hot reload) & `vite build` (output bersih ke `dist/`)
├── index.html               # Entry point dengan slot `<script id="devday-data" type="application/json">`
└── src/
    ├── main.tsx
    ├── App.tsx              # Layout shell, header, tab navigation (Today / Month / Year / All / Wrapped)
    ├── index.css            # Tailwind + token warna Swiss Light Editorial (non-cream, teks fungsional >= 11px)
    ├── types/
    │   └── devday.ts        # Tipe TypeScript 1:1 dengan `DashboardPayload` Rust
    ├── lib/
    │   ├── format.ts        # `fmtTokens`, `fmtCost`, `fmtDuration`, `HARNESS_COLORS`, `TOKEN_COLORS`
    │   └── data.ts          # Loader payload: baca `#devday-data` (mode Rust) atau `/seed-data.json` (mode `vite dev`)
    └── components/
        ├── ui/              # Primitif shadcn/ui ramping: Card, Tabs, Select, Button, Badge, Table
        ├── KpiStrip.tsx     # 4 kartu KPI utama (tabular-nums)
        └── DataTables.tsx   # Tabel Harness, Top Models, Top Tools, Projects (local-only), Focused Apps
```

---

## Strategi Build & Integrasi Rust

- **Saat develop UI:** jalankan `npm run dev` di `ui/` (auto-load `seed-data.json` untuk iterasi instan).
- **Saat build produksi:** `npm run build` menghasilkan aset statis bersih (`ui/dist/`).
- `devday dashboard` menyalin/menulis `dashboard.html` (plus aset lokal jika multi-file, atau inline bundle bila tetap single-file) ke `~/.cache/devday/` sehingga **100% bekerja offline** tanpa server background 24/7 dan tetap mudah di-maintain di `ui/src/`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `npm run build` dan `tsc --noEmit` lulus tanpa error di `ui/`.
- [ ] Nol dependency bloat (`@tiptap`, `framer-motion`, `msw`, dll. tidak dipasang).
- [ ] Setiap komponen terpisah rapi per file (`< 200` baris per komponen).
- [ ] Memenuhi standar desain: teks fungsional `>= 11px`, palet light netral non-cream, kontras WCAG AA, tanpa AI slop.
