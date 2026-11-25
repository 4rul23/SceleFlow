import type {
  Assignment,
  AssignmentStatus,
  Course,
  CoursesListResponse,
  CreateAssignmentInput,
  CreateCourseInput,
  LmsSettingsInput,
  LmsStatusResponse,
  LmsSyncResponse,
  SceleLoginInput,
  UpdateAssignmentInput,
  UpdateCourseInput,
} from "@ddp/shared";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const data = (await response.json().catch(() => null)) as {
    error?: string | { message?: string };
    message?: string;
    code?: string;
  } | null;

  if (!response.ok) {
    const message =
      typeof data?.error === "string"
        ? data.error
        : data?.error?.message ??
          data?.message ??
          `Permintaan gagal (${response.status})`;
    throw new ApiError(message, response.status, data?.code);
  }

  return data as T;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  timestamp: number;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),

  courses: {
    list: ((
      scope?: "current" | "all" | { queryKey: readonly unknown[] }
    ) => {
      const validScope =
        scope === "current" || scope === "all" ? scope : undefined;
      const query = validScope ? `?scope=${encodeURIComponent(validScope)}` : "";
      return request<CoursesListResponse>(`/api/courses${query}`);
    }) as {
      (scope?: "current" | "all"): Promise<CoursesListResponse>;
      (context: {
        queryKey: readonly unknown[];
      }): Promise<CoursesListResponse>;
    },
    create: (input: CreateCourseInput) =>
      request<{ course: Course }>("/api/courses", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: string, input: UpdateCourseInput) =>
      request<{ course: Course }>(`/api/courses/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(
        `/api/courses/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      ),
  },

  assignments: {
    list: (status?: AssignmentStatus) => {
      const query = status ? `?status=${encodeURIComponent(status)}` : "";
      return request<{ assignments: Assignment[] }>(
        `/api/assignments${query}`
      );
    },
    create: (input: CreateAssignmentInput) =>
      request<{ assignment: Assignment }>("/api/assignments", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (id: string, input: UpdateAssignmentInput) =>
      request<{ assignment: Assignment }>(
        `/api/assignments/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(input),
        }
      ),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(
        `/api/assignments/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      ),
  },

  lms: {
    status: () => request<LmsStatusResponse>("/api/lms/status"),
    loginScele: (input: SceleLoginInput) =>
      request<{ ok: boolean; status: LmsStatusResponse; sync: LmsSyncResponse }>(
        "/api/lms/scele/login",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
    sync: () =>
      request<LmsSyncResponse>("/api/lms/sync", {
        method: "POST",
      }),
    updateSettings: (input: LmsSettingsInput) =>
      request<{ ok: boolean; status: LmsStatusResponse }>("/api/lms/settings", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    disconnect: () =>
      request<{ ok: boolean; status: LmsStatusResponse }>(
        "/api/lms/disconnect",
        { method: "POST" }
      ),
  },
};
