import type { AuthResponse, Hospital } from "./api";
import type { Role, StaffUser } from "./types";

const HOSPITAL_KEY = "phip_hospital";

export const AUTH_EVENT = "phip-auth";

export type StoredAuth = {
  hospital: Hospital;
  staff?: StaffUser | null;
  role?: Role | null;
};

export function saveAuth(auth: AuthResponse): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    HOSPITAL_KEY,
    JSON.stringify({
      hospital: auth.hospital,
      staff: auth.staff ?? null,
      role: auth.role ?? null,
    }),
  );
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function getAuth(): StoredAuth | null {
  if (typeof window === "undefined") {
    return null;
  }

  const hospital = window.localStorage.getItem(HOSPITAL_KEY);

  if (!hospital) {
    return null;
  }

  try {
    const parsed = JSON.parse(hospital) as Partial<StoredAuth> & Partial<Hospital>;
    const storedHospital = parsed.hospital ?? (parsed as Hospital);

    if (!storedHospital.id) {
      return null;
    }

    return {
      hospital: storedHospital as Hospital,
      staff: parsed.staff ?? null,
      role: parsed.role ?? null,
    };
  } catch {
    return null;
  }
}

export function clearAuth(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(HOSPITAL_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function postLoginPath(auth: AuthResponse): string {
  return auth.role ? "/dashboard" : "/setup";
}
