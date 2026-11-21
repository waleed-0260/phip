import { getAuth } from "@/lib/auth";
import type { Role, StaffUser } from "@/lib/types";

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
  hospital: Hospital;
  staff?: StaffUser | null;
  role?: Role | null;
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

export type StaffLoginInput = {
  role: Role;
  hospital_name: string;
  email: string;
  password: string;
};

export type CreateStaffInput = {
  name: string;
  email: string;
  password: string;
  role: Role;
};

export type ProfileInput = {
  name: string;
  city: string;
  province: string;
  district: string;
  ownerName: string;
};

export type PatientRegisterInput = {
  national_id_type: string;
  national_id: string;
  full_name: string;
  date_of_birth: string;
  gender?: string | null;
  father_or_guardian?: string | null;
  blood_group?: string | null;
  phone?: string | null;
  city?: string | null;
  local_mrn?: string | null;
};

export type PatientUpdateInput = {
  full_name?: string;
  father_or_guardian?: string | null;
  date_of_birth?: string;
  gender?: string | null;
  blood_group?: string | null;
  phone?: string | null;
  city?: string | null;
};

export type PatientLinkInput = {
  local_mrn?: string | null;
  status?: "active" | "discharged";
  last_visit_at?: string | null;
};

export type PrescriptionItemInput = {
  medicine_name: string;
  dosage?: string | null;
  frequency?: string | null;
  duration_days?: number | null;
  instructions?: string | null;
};

export type PrescriptionInput = {
  items: PrescriptionItemInput[];
  doctor_name?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  record_id?: number;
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
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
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

export function staffLogin(input: StaffLoginInput): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/staff/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logout(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>("/api/auth/logout", {
    method: "POST",
  });
}

export function getMe(): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/me");
}

function hospitalPath(suffix: string): string {
  const hospital = getAuth()?.hospital;
  if (!hospital) {
    throw new ApiError("No hospital session found. Please log in again.", 401);
  }
  return `/api/backend/hospitals/${hospital.id}${suffix}`;
}

export function getRoles(): Promise<{ roles: Role[] }> {
  return request<{ roles: Role[] }>(hospitalPath("/roles"));
}

export function getStaffUsers(): Promise<{ users: StaffUser[] }> {
  return request<{ users: StaffUser[] }>(hospitalPath("/users"));
}

export function createStaffUser(
  input: CreateStaffInput,
): Promise<{ staff: StaffUser }> {
  return request<{ staff: StaffUser }>(hospitalPath("/users"), {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateStaffRole(
  userId: number,
  role: Role,
): Promise<{ staff: StaffUser }> {
  return request<{ staff: StaffUser }>(hospitalPath(`/users/${userId}/role`), {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function deleteStaffUser(userId: number): Promise<{ staff: StaffUser }> {
  return request<{ staff: StaffUser }>(hospitalPath(`/users/${userId}`), {
    method: "DELETE",
  });
}

export function updateProfile(
  input: ProfileInput,
): Promise<{ hospital: Hospital }> {
  return request(hospitalPath("/profile"), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function registerPatient(input: PatientRegisterInput): Promise<{
  message: string;
  patient: { id: string };
  already_existed: boolean;
}> {
  return request(hospitalPath("/patients"), {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updatePatient(
  patientId: string,
  input: PatientUpdateInput,
): Promise<{ message: string; patient: { id: string } }> {
  return request(hospitalPath(`/patients/${encodeURIComponent(patientId)}`), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updatePatientLink(
  patientId: string,
  input: PatientLinkInput,
): Promise<{ message: string; link: { local_mrn: string | null } }> {
  return request(hospitalPath(`/patients/${encodeURIComponent(patientId)}/link`), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function createPrescription(
  patientId: string,
  input: PrescriptionInput,
): Promise<{ prescription: { id: number } }> {
  return request(
    hospitalPath(`/patients/${encodeURIComponent(patientId)}/prescriptions`),
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function deletePrescription(
  prescriptionId: number,
): Promise<{ message: string }> {
  return request(hospitalPath(`/prescriptions/${prescriptionId}`), {
    method: "DELETE",
  });
}
