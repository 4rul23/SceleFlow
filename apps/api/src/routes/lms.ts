import type { LmsStatusResponse, SupportedLmsProviderInfo } from "@ddp/shared";
import { Hono } from "hono";
import { db } from "../db";
import { lmsConnections } from "../db/schema";

const SUPPORTED_PROVIDERS: SupportedLmsProviderInfo[] = [
  {
    id: "moodle",
    label: "Moodle Web Services",
    description:
      "Cocok untuk LMS kampus berbasis Moodle menggunakan token REST API resmi.",
  },
  {
    id: "canvas",
    label: "Canvas LMS",
    description:
      "Mengambil daftar tugas, tenggat waktu, dan nilai lewat Canvas REST API.",
  },
  {
    id: "google_classroom",
    label: "Google Classroom",
    description:
      "Integrasi tugas dan penilaian menggunakan OAuth Google Classroom API.",
  },
  {
    id: "custom",
    label: "Portal Kampus / SIAKAD Custom",
    description:
      "Adapter khusus atau integrasi sesi browser untuk portal kampus tanpa API publik.",
  },
];

export const lmsRoute = new Hono()
  .get("/status", async (c) => {
    const [connection] = await db.select().from(lmsConnections).limit(1);

    const payload: LmsStatusResponse = {
      connected: connection?.status === "connected",
      provider: connection?.provider ?? null,
      baseUrl: connection?.baseUrl ?? null,
      status: connection?.status ?? "disconnected",
      lastSyncedAt: connection?.lastSyncedAt ?? null,
      supportedProviders: SUPPORTED_PROVIDERS,
      note: "Belum ada koneksi LMS aktif. Implementasikan interface LmsAdapter di apps/api/src/lms/adapter.ts sesuai LMS kampus.",
    };

    return c.json(payload);
  })
  .post("/sync", (c) => {
    return c.json(
      {
        ok: false,
        code: "LMS_ADAPTER_NOT_CONFIGURED",
        message:
          "Adapter sinkronisasi LMS kampus belum dikonfigurasi. Pilih platform LMS kampus terlebih dahulu lalu implementasikan LmsAdapter di apps/api/src/lms/adapter.ts.",
      },
      501
    );
  });
