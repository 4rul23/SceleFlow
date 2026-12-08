import type {
  Assignment,
  AssignmentStatus,
  AuthLogoutResponse,
  AuthMeResponse,
  Course,
  CoursesListResponse,
  CreateAssignmentInput,
  CreateCourseInput,
  FasilkomProgramKey,
  LmsSettingsInput,
  LmsStatusResponse,
  LmsSyncResponse,
  SceleLoginInput,
  SceleTokenInput,
  SsoUser,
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
    credentials: "include",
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

export interface CurriculumPlanResponse {
  programKey: FasilkomProgramKey;
  currentSemester: number | null;
  manualCompletedIds: string[];
  plannedSodokIds: string[];
  deferredCompulsoryIds: string[];
  updatedAt: number | null;
}

export interface SaveCurriculumPlanInput {
  programKey: FasilkomProgramKey;
  currentSemester: number | null;
  manualCompletedIds: string[];
  plannedSodokIds: string[];
  deferredCompulsoryIds: string[];
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),

  auth: {
    me: () => request<AuthMeResponse>("/api/auth/me"),
    login: (input: SceleLoginInput) =>
      request<{ ok: boolean; user: SsoUser; sync: LmsSyncResponse }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      ),
    loginDemo: () =>
      request<{
        ok: boolean;
        authenticated: boolean;
        user: SsoUser;
        isDemo?: boolean;
      }>("/api/auth/demo", {
        method: "POST",
      }),
    logout: () =>
      request<AuthLogoutResponse>("/api/auth/logout", {
        method: "POST",
      }),
    getSsoLoginUrl: (nextPath = "/") =>
      `/api/auth/sso/login?next=${encodeURIComponent(nextPath)}`,
  },

  courses: {
    list: ((
      arg?:
        | "current"
        | "all"
        | { scope?: "current" | "all"; includeExcluded?: boolean }
        | { queryKey: readonly unknown[] }
    ) => {
      const params = new URLSearchParams();
      if (arg === "current" || arg === "all") {
        params.set("scope", arg);
      } else if (arg && typeof arg === "object" && !("queryKey" in arg)) {
        if (arg.scope === "current" || arg.scope === "all") {
          params.set("scope", arg.scope);
        }
        if (arg.includeExcluded) {
          params.set("includeExcluded", "true");
        }
      }
      const query = params.toString();
      return request<CoursesListResponse>(
        `/api/courses${query ? `?${query}` : ""}`
      );
    }) as {
      (
        arg?:
          | "current"
          | "all"
          | { scope?: "current" | "all"; includeExcluded?: boolean }
      ): Promise<CoursesListResponse>;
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
    connectSceleToken: (input: SceleTokenInput) =>
      request<{ ok: boolean; status: LmsStatusResponse; sync: LmsSyncResponse }>(
        "/api/lms/scele/token",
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

  curriculum: {
    getPlan: (programKey: FasilkomProgramKey) =>
      request<CurriculumPlanResponse>(
        `/api/curriculum/plan?program=${encodeURIComponent(programKey)}`
      ),
    savePlan: (input: SaveCurriculumPlanInput) =>
      request<CurriculumPlanResponse>("/api/curriculum/plan", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
  },
};
