import { config } from "./config";

export type Hospital = {
  id: number;
  name: string;
  city: string;
  province: string;
  district: string;
  owner_name: string;
  license_number: string;
  created_at: string;
  updated_at: string;
};

export type AuthResponse = {
  token: string;
  hospital: Hospital;
};

export type RegisterInput = {
  name: string;
  city: string;
  province: string;
  district: string;
  ownerName: string;
  licenseNumber: string;
  password: string;
};

export type LoginInput = {
  licenseNumber: string;
  password: string;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${config.apiUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.";

    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export function register(input: RegisterInput): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function login(input: LoginInput): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getMe(token: string): Promise<{ hospital: Hospital }> {
  return request<{ hospital: Hospital }>("/api/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}
