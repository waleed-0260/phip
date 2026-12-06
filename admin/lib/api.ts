import { clearSession, getToken } from "./auth";
import type {
  AdminLoginResponse,
  HospitalListResponse,
  HospitalResponse,
  HospitalStatus,
} from "./types";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "https://phip-api.muhammadwaleedahsan43.workers.dev/").replace(
  /\/+$/,
  ""
);

export class AdminApiError extends Error {
  status: number;
  code?: string;
  rejectionReason?: string | null;

  constructor(
    message: string,
    status: number,
    body?: { code?: string; rejectionReason?: string | null } | null
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = body?.code;
    this.rejectionReason = body?.rejectionReason ?? null;
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, token } = options;
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AdminApiError(
      "Could not reach the API. Is the backend running?",
      0,
      null
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const payload = (data ?? {}) as {
      message?: string;
      code?: string;
      rejectionReason?: string | null;
    };

    if (response.status === 401 && token) {
      clearSession();
    }

    throw new AdminApiError(
      payload.message || `Request failed with status ${response.status}`,
      response.status,
      payload
    );
  }

  return data as T;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof AdminApiError && error.status === 401;
}

export async function login(email: string, password: string): Promise<AdminLoginResponse> {
  return request<AdminLoginResponse>("/api/auth/admin/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function listHospitals(params: {
  status?: HospitalStatus;
  search?: string;
  page?: number;
  limit?: number;
} = {}): Promise<HospitalListResponse> {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<HospitalListResponse>(`/api/admin/hospitals${suffix}`, {
    token: getToken(),
  });
}

export async function getHospital(id: number): Promise<HospitalResponse> {
  return request<HospitalResponse>(`/api/admin/hospitals/${id}`, {
    token: getToken(),
  });
}

export async function approveHospital(id: number): Promise<HospitalResponse> {
  return request<HospitalResponse>(`/api/admin/hospitals/${id}/approve`, {
    method: "PATCH",
    token: getToken(),
  });
}

export async function rejectHospital(id: number, reason: string): Promise<HospitalResponse> {
  return request<HospitalResponse>(`/api/admin/hospitals/${id}/reject`, {
    method: "PATCH",
    body: { reason },
    token: getToken(),
  });
}

export type ActivityPage = {
  logs: {
    id: number;
    summary: string;
    actorName: string | null;
    hospitalName: string;
    createdAt: string;
  }[];
  pagination: { total: number };
};

export function listActivity(limit: number, offset: number): Promise<ActivityPage> {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return request<ActivityPage>(`/api/admin/audit?${query}`, { token: getToken() });
}
