import type { AssignmentStatus, CreateAssignmentInput } from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export const Route = createFileRoute("/assignments")({
  component: AssignmentsPage,
});

const STATUS_LABELS: Record<AssignmentStatus, string> = {
  todo: "Belum dikerjakan",
  in_progress: "Sedang dikerjakan",
  done: "Selesai",
};

function AssignmentsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | AssignmentStatus>("all");
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [courseName, setCourseName] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const coursesQuery = useQuery({
    queryKey: ["courses"],
    queryFn: api.courses.list,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", filter],
    queryFn: () =>
      api.assignments.list(filter === "all" ? undefined : filter),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateAssignmentInput) =>
      api.assignments.create(payload),
    onSuccess: () => {
      setTitle("");
      setCourseId("");
      setCourseName("");
      setDueAt("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AssignmentStatus }) =>
      api.assignments.update(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.assignments.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assignments"] });
    },
  });

  function handleCourseSelect(selectedId: string) {
    setCourseId(selectedId);
    const matched = coursesQuery.data?.courses.find((c) => c.id === selectedId);
    if (matched) {
      setCourseName(matched.name);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !courseName.trim()) {
      setFormError("Judul tugas dan nama mata kuliah wajib diisi.");
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      courseId: courseId || null,
      courseName: courseName.trim(),
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      status: "todo",
    });
  }

  const courses = coursesQuery.data?.courses ?? [];
  const assignments = assignmentsQuery.data?.assignments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Daftar Tugas</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Kelola tugas manual maupun tugas hasil sinkronisasi LMS kampus dalam
          satu tempat.
        </p>
      </div>

      <Card>
        <h2 className="mb-4 text-base font-semibold">Tambah Tugas Manual</h2>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="task-title" className="block text-sm font-medium">
              Judul Tugas
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Laporan Praktikum Modul 3"
              className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          {courses.length > 0 ? (
            <div className="space-y-1.5">
              <label
                htmlFor="task-course-select"
                className="block text-sm font-medium"
              >
                Pilih Mata Kuliah Tersimpan (Opsional)
              </label>
              <select
                id="task-course-select"
                value={courseId}
                onChange={(e) => handleCourseSelect(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              >
                <option value="">Ketik manual di samping</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.code ? `${course.code} - ` : ""}
                    {course.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="task-course-name"
              className="block text-sm font-medium"
            >
              Nama Mata Kuliah
            </label>
            <input
              id="task-course-name"
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Contoh: Struktur Data"
              className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-due" className="block text-sm font-medium">
              Tenggat Waktu (Opsional)
            </label>
            <input
              id="task-due"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          {formError ? (
            <p
              role="alert"
              className="text-sm text-[var(--danger)] sm:col-span-2"
            >
              {formError}
            </p>
          ) : null}

          <div className="sm:col-span-2">
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Menyimpan..." : "Simpan Tugas"}
            </Button>
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter status tugas">
        {(["all", "todo", "in_progress", "done"] as const).map((statusKey) => (
          <Button
            key={statusKey}
            variant={filter === statusKey ? "primary" : "secondary"}
            onClick={() => setFilter(statusKey)}
          >
            {statusKey === "all" ? "Semua" : STATUS_LABELS[statusKey]}
          </Button>
        ))}
      </div>

      {assignmentsQuery.isLoading ? (
        <Card>
          <p className="text-sm text-[var(--text-muted)]">
            Memuat daftar tugas...
          </p>
        </Card>
      ) : assignmentsQuery.error ? (
        <Card className="space-y-3 border-[var(--danger)]">
          <p className="text-sm text-[var(--danger)]">
            Gagal memuat tugas: {assignmentsQuery.error.message}
          </p>
          <Button
            variant="secondary"
            onClick={() => void assignmentsQuery.refetch()}
          >
            Coba Lagi
          </Button>
        </Card>
      ) : assignments.length === 0 ? (
        <Card>
          <p className="text-sm text-[var(--text-muted)]">
            {filter === "all"
              ? "Belum ada tugas tersimpan. Tambahkan tugas baru lewat formulir di atas."
              : `Tidak ada tugas dengan status "${STATUS_LABELS[filter]}".`}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {assignments.map((task) => (
            <Card
              key={task.id}
              className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{task.title}</span>
                  <span className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs">
                    {task.source === "lms" ? "LMS" : "Manual"}
                  </span>
                </div>
                <div className="text-sm text-[var(--text-muted)]">
                  {task.courseName}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  Tenggat:{" "}
                  {task.dueAt
                    ? new Date(task.dueAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "Belum ditentukan"}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`status-${task.id}`}>
                  Status {task.title}
                </label>
                <select
                  id={`status-${task.id}`}
                  value={task.status}
                  disabled={updateStatusMutation.isPending}
                  onChange={(e) =>
                    updateStatusMutation.mutate({
                      id: task.id,
                      status: e.target.value as AssignmentStatus,
                    })
                  }
                  className="min-h-[44px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                >
                  <option value="todo">{STATUS_LABELS.todo}</option>
                  <option value="in_progress">
                    {STATUS_LABELS.in_progress}
                  </option>
                  <option value="done">{STATUS_LABELS.done}</option>
                </select>

                <Button
                  variant="danger"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(task.id)}
                >
                  Hapus
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
