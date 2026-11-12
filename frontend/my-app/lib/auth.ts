import type { AuthResponse, Hospital } from "./api";

const TOKEN_KEY = "phip_token";
const HOSPITAL_KEY = "phip_hospital";

export const AUTH_EVENT = "phip-auth";

export type StoredAuth = {
  token: string;
  hospital: Hospital;
};

export function saveAuth(auth: AuthResponse): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(TOKEN_KEY, auth.token);
  window.localStorage.setItem(HOSPITAL_KEY, JSON.stringify(auth.hospital));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getAuth(): StoredAuth | null {
  if (typeof window === "undefined") {
    return null;
  }

  const token = window.localStorage.getItem(TOKEN_KEY);
  const hospital = window.localStorage.getItem(HOSPITAL_KEY);

  if (!token || !hospital) {
    return null;
  }

  try {
    return { token, hospital: JSON.parse(hospital) as Hospital };
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(HOSPITAL_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}
