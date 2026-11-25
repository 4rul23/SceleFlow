# DDP - Tracker Tugas LMS & Prediksi IPK

Monorepo full-stack TypeScript untuk memantau seluruh tugas dari LMS kampus, mengelola nilai mata kuliah (manual maupun hasil sinkronisasi otomatis), dan memprediksi IPK.

## Stack

- **Frontend (`apps/web`)**: Vite 8, React 19 + React Compiler, TanStack Router, TanStack Query, Tailwind CSS v4, Motion
- **Backend (`apps/api`)**: Hono (`@hono/node-server`), Drizzle ORM, SQLite (`@libsql/client`), Zod (`@hono/zod-validator`)
- **Shared (`packages/shared`)**: Skema Zod, tipe TypeScript bersama, dan kalkulator IPK skala 4.00

## Struktur Folder

```text
project_ddp/
├── apps/
│   ├── api/          # Server API Hono + Drizzle SQLite + LMS Adapter
│   └── web/          # SPA React 19 + TanStack Router + Tailwind v4
├── packages/
│   └── shared/       # Skema Zod, tipe bersama, dan utilitas IPK
├── .env.example
└── package.json
```

## Cara Menjalankan

1. Install seluruh dependensi workspace:
   ```bash
   npm install
   ```
2. Buat skema database SQLite lokal (`apps/api/local.db`):
   ```bash
   npm run db:push
   ```
3. Jalankan backend dan frontend secara bersamaan:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

## Perintah Lainnya

- `npm run dev:web` : jalankan frontend saja
- `npm run dev:api` : jalankan backend saja
- `npm run build` : build production frontend
- `npm run typecheck` : cek tipe TypeScript di seluruh workspace
- `npm run db:studio` : buka Drizzle Studio untuk melihat database SQLite
