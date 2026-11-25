import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export const Route = createFileRoute("/lms")({
  component: LmsPage,
});

function LmsPage() {
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["lms-status"],
    queryFn: api.lms.status,
  });

  const syncMutation = useMutation({
    mutationFn: api.lms.sync,
    onSuccess: (res) => {
      setSyncMessage(res.message ?? "Sinkronisasi selesai.");
    },
    onError: (err) => {
      setSyncMessage(err.message);
    },
  });

  if (statusQuery.isLoading) {
    return (
      <Card>
        <p className="text-sm text-[var(--text-muted)]">
          Memeriksa status integrasi LMS...
        </p>
      </Card>
    );
  }

  if (statusQuery.error) {
    return (
      <Card className="space-y-3 border-[var(--danger)]">
        <p className="text-sm text-[var(--danger)]">
          Gagal memuat status LMS: {statusQuery.error.message}
        </p>
        <Button variant="secondary" onClick={() => void statusQuery.refetch()}>
          Coba Lagi
        </Button>
      </Card>
    );
  }

  const data = statusQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Integrasi LMS</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Status koneksi sinkronisasi otomatis tugas dan nilai dari LMS kampus.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="text-sm text-[var(--text-muted)]">
              Status Koneksi Saat Ini
            </div>
            <div className="text-lg font-semibold">
              {data?.connected ? "Terhubung" : "Belum terhubung"}
            </div>
            <p className="text-sm text-[var(--text-muted)]">{data?.note}</p>
          </div>

          <Button
            variant="secondary"
            disabled={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
          >
            {syncMutation.isPending
              ? "Memeriksa..."
              : "Uji Sinkronisasi LMS"}
          </Button>
        </div>

        {syncMessage ? (
          <div
            role="status"
            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm"
          >
            {syncMessage}
          </div>
        ) : null}
      </Card>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">
          Platform LMS yang Didukung Arsitektur
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(data?.supportedProviders ?? []).map((provider) => (
            <Card key={provider.id} className="space-y-1.5">
              <div className="font-semibold">{provider.label}</div>
              <p className="text-sm text-[var(--text-muted)]">
                {provider.description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
