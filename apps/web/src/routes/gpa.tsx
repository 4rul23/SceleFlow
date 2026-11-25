import {
  LETTER_GRADES,
  predictRequiredGpa,
  type CreateCourseInput,
  type LetterGrade,
} from "@ddp/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export const Route = createFileRoute("/gpa")({
  component: GpaPage,
});

type GradeInputMode = "score" | "letter" | "pending";

function GpaPage() {
  const queryClient = useQueryClient();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [semester, setSemester] = useState("1");
  const [credits, setCredits] = useState("3");
  const [gradeMode, setGradeMode] = useState<GradeInputMode>("score");
  const [numericScore, setNumericScore] = useState("");
  const [letterGrade, setLetterGrade] = useState<LetterGrade>("A");
  const [formError, setFormError] = useState<string | null>(null);

  const [targetGpa, setTargetGpa] = useState("3.50");
  const [upcomingCredits, setUpcomingCredits] = useState("20");

  const coursesQuery = useQuery({
    queryKey: ["courses"],
    queryFn: api.courses.list,
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateCourseInput) => api.courses.create(payload),
    onSuccess: () => {
      setCode("");
      setName("");
      setNumericScore("");
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (err) => {
      setFormError(err.message);
    },
  });

  const updateGradeMutation = useMutation({
    mutationFn: ({
      id,
      letter,
    }: {
      id: string;
      letter: LetterGrade | null;
    }) =>
      api.courses.update(id, {
        numericScore: null,
        letterGrade: letter,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.courses.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError("Nama mata kuliah wajib diisi.");
      return;
    }

    const parsedCredits = Number(credits);
    const parsedSemester = Number(semester);
    if (!Number.isInteger(parsedCredits) || parsedCredits < 1 || parsedCredits > 12) {
      setFormError("SKS harus berupa angka bulat antara 1 sampai 12.");
      return;
    }

    let payloadScore: number | null = null;
    let payloadLetter: LetterGrade | null = null;

    if (gradeMode === "score") {
      if (numericScore.trim() === "") {
        setFormError("Isi nilai angka (0-100) atau pilih mode Belum ada nilai.");
        return;
      }
      const parsedScore = Number(numericScore);
      if (Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > 100) {
        setFormError("Nilai angka harus antara 0 dan 100.");
        return;
      }
      payloadScore = parsedScore;
    } else if (gradeMode === "letter") {
      payloadLetter = letterGrade;
    }

    createMutation.mutate({
      code: code.trim(),
      name: name.trim(),
      semester: Number.isInteger(parsedSemester) ? parsedSemester : 1,
      credits: parsedCredits,
      numericScore: payloadScore,
      letterGrade: payloadLetter,
    });
  }

  const courses = coursesQuery.data?.courses ?? [];
  const summary = coursesQuery.data?.summary ?? {
    gpa: 0,
    totalCredits: 0,
    gradedCredits: 0,
  };

  const parsedTarget = Number(targetGpa);
  const parsedUpcoming = Number(upcomingCredits);
  const requiredSemesterGpa = predictRequiredGpa(
    summary.gpa,
    summary.gradedCredits,
    parsedTarget,
    parsedUpcoming
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nilai & Prediksi IPK
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Catat nilai mata kuliah (skala 4.00) secara manual atau sinkronisasi
          LMS, lalu hitung kebutuhan IP semester berikutnya.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-sm text-[var(--text-muted)]">IPK Saat Ini</div>
          <div className="tabular-nums mt-1 text-3xl font-semibold">
            {summary.gradedCredits > 0 ? summary.gpa.toFixed(2) : "0.00"}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-[var(--text-muted)]">SKS Dinilai</div>
          <div className="tabular-nums mt-1 text-3xl font-semibold">
            {summary.gradedCredits}
          </div>
        </Card>
        <Card>
          <div className="text-sm text-[var(--text-muted)]">Total SKS</div>
          <div className="tabular-nums mt-1 text-3xl font-semibold">
            {summary.totalCredits}
          </div>
        </Card>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <h2 className="mb-4 text-base font-semibold">Tambah Mata Kuliah</h2>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="course-code" className="block text-sm font-medium">
                Kode MK (Opsional)
              </label>
              <input
                id="course-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Contoh: IF2110"
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="course-name" className="block text-sm font-medium">
                Nama Mata Kuliah
              </label>
              <input
                id="course-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Algoritma & Struktur Data"
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="course-semester"
                className="block text-sm font-medium"
              >
                Semester
              </label>
              <input
                id="course-semester"
                type="number"
                min={1}
                max={14}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="course-credits"
                className="block text-sm font-medium"
              >
                Jumlah SKS
              </label>
              <input
                id="course-credits"
                type="number"
                min={1}
                max={12}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <span className="block text-sm font-medium">Mode Input Nilai</span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "score", label: "Nilai Angka (0-100)" },
                    { id: "letter", label: "Huruf Mutu (A-E)" },
                    { id: "pending", label: "Belum Ada Nilai" },
                  ] as const
                ).map((mode) => (
                  <Button
                    key={mode.id}
                    variant={gradeMode === mode.id ? "primary" : "secondary"}
                    onClick={() => setGradeMode(mode.id)}
                  >
                    {mode.label}
                  </Button>
                ))}
              </div>
            </div>

            {gradeMode === "score" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="course-score"
                  className="block text-sm font-medium"
                >
                  Nilai Angka (otomatis dikonversi ke huruf mutu)
                </label>
                <input
                  id="course-score"
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={numericScore}
                  onChange={(e) => setNumericScore(e.target.value)}
                  placeholder="Contoh: 86"
                  className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
            ) : null}

            {gradeMode === "letter" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="course-letter"
                  className="block text-sm font-medium"
                >
                  Huruf Mutu
                </label>
                <select
                  id="course-letter"
                  value={letterGrade}
                  onChange={(e) =>
                    setLetterGrade(e.target.value as LetterGrade)
                  }
                  className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                >
                  {LETTER_GRADES.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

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
                {createMutation.isPending
                  ? "Menyimpan..."
                  : "Simpan Mata Kuliah"}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-semibold">Prediktor IPK Target</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Hitung rata-rata IP semester yang dibutuhkan untuk mencapai target
            IPK kamu.
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="space-y-1.5">
              <label htmlFor="target-gpa" className="block text-sm font-medium">
                Target IPK (0.00 - 4.00)
              </label>
              <input
                id="target-gpa"
                type="number"
                min={0}
                max={4}
                step="0.01"
                value={targetGpa}
                onChange={(e) => setTargetGpa(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="upcoming-credits"
                className="block text-sm font-medium"
              >
                Rencana SKS Mendatang
              </label>
              <input
                id="upcoming-credits"
                type="number"
                min={1}
                max={40}
                value={upcomingCredits}
                onChange={(e) => setUpcomingCredits(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            {requiredSemesterGpa === null ? (
              <p className="text-sm text-[var(--text-muted)]">
                Masukkan target IPK antara 0.00 sampai 4.00 dan rencana SKS
                lebih dari 0.
              </p>
            ) : requiredSemesterGpa > 4 ? (
              <p className="text-sm text-[var(--danger)]">
                Untuk mencapai IPK {parsedTarget.toFixed(2)}, dibutuhkan IP{" "}
                <span className="tabular-nums font-semibold">
                  {requiredSemesterGpa.toFixed(2)}
                </span>{" "}
                pada {parsedUpcoming} SKS mendatang (melebihi skala maksimal
                4.00).
              </p>
            ) : requiredSemesterGpa < 0 ? (
              <p className="text-sm text-[var(--success)]">
                Target IPK {parsedTarget.toFixed(2)} sudah terlampaui oleh SKS
                bernilai yang ada saat ini.
              </p>
            ) : (
              <div className="space-y-1">
                <div className="text-xs text-[var(--text-muted)]">
                  IP Minimal Dibutuhkan
                </div>
                <div className="tabular-nums text-2xl font-semibold text-[var(--accent)]">
                  {requiredSemesterGpa.toFixed(2)}
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Rata-rata IP minimal pada {parsedUpcoming} SKS mendatang untuk
                  mencapai IPK {parsedTarget.toFixed(2)}.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <h2 className="text-base font-semibold">Daftar Mata Kuliah</h2>

        {coursesQuery.isLoading ? (
          <p className="text-sm text-[var(--text-muted)]">
            Memuat daftar mata kuliah...
          </p>
        ) : coursesQuery.error ? (
          <div className="space-y-3">
            <p className="text-sm text-[var(--danger)]">
              Gagal memuat mata kuliah: {coursesQuery.error.message}
            </p>
            <Button
              variant="secondary"
              onClick={() => void coursesQuery.refetch()}
            >
              Coba Lagi
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            Belum ada mata kuliah tersimpan. Tambahkan mata kuliah pertama kamu
            menggunakan formulir di atas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                  <th className="py-2 pr-4 font-medium">Mata Kuliah</th>
                  <th className="py-2 pr-4 font-medium">Sem</th>
                  <th className="py-2 pr-4 font-medium">SKS</th>
                  <th className="py-2 pr-4 font-medium">Angka</th>
                  <th className="py-2 pr-4 font-medium">Huruf</th>
                  <th className="py-2 pr-4 font-medium">Bobot</th>
                  <th className="py-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{course.name}</div>
                      {course.code ? (
                        <div className="text-xs text-[var(--text-muted)]">
                          {course.code}
                        </div>
                      ) : null}
                    </td>
                    <td className="tabular-nums py-3 pr-4">
                      {course.semester}
                    </td>
                    <td className="tabular-nums py-3 pr-4">{course.credits}</td>
                    <td className="tabular-nums py-3 pr-4">
                      {course.numericScore !== null ? course.numericScore : "-"}
                    </td>
                    <td className="py-3 pr-4">
                      <label className="sr-only" htmlFor={`grade-${course.id}`}>
                        Huruf mutu {course.name}
                      </label>
                      <select
                        id={`grade-${course.id}`}
                        value={course.letterGrade ?? ""}
                        disabled={updateGradeMutation.isPending}
                        onChange={(e) =>
                          updateGradeMutation.mutate({
                            id: course.id,
                            letter: e.target.value
                              ? (e.target.value as LetterGrade)
                              : null,
                          })
                        }
                        className="min-h-[44px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-sm"
                      >
                        <option value="">Belum dinilai</option>
                        {LETTER_GRADES.map((grade) => (
                          <option key={grade} value={grade}>
                            {grade}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="tabular-nums py-3 pr-4">
                      {course.gradePoint !== null
                        ? course.gradePoint.toFixed(1)
                        : "-"}
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        variant="danger"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(course.id)}
                      >
                        Hapus
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
