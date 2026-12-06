import { getAuth } from "@/lib/auth";
import type {
  ApiPrescriptionItem,
  Pagination,
  Prescription,
  Role,
  StaffUser,
} from "@/lib/types";

export type HospitalStatus = "pending" | "approved" | "rejected";

export type Hospital = {
  id: number;
  name: string;
  city: string;
  province: string;
  district: string;
  owner_name: string;
  license_number: string;
  status?: HospitalStatus;
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
};

export type AuthResponse = {
  hospital: Hospital;
  staff?: StaffUser | null;
  role?: Role | null;
};

export type RegisterResponse = {
  message: string;
  hospital: Hospital;
};

export type HospitalApprovalCode =
  | "HOSPITAL_PENDING_APPROVAL"
  | "HOSPITAL_REJECTED";

export type RegisterInput = {
  name: string;
  city: string;
  province: string;
  district: string;
  ownerName: string;
  licenseNumber: string;
  email: string;
  password: string;
  emailVerificationToken?: string;
};

export type LoginInput = {
  licenseNumber: string;
  password: string;
};

export type ForgotPasswordInput = {
  licenseNumber: string;
  email: string;
};

export type ResetPasswordInput = {
  token: string;
  newPassword: string;
  confirmPassword: string;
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
  national_consent: boolean;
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

export type ShareStatus =
  | "not_requested"
  | "pending"
  | "approved"
  | "rejected"
  | "revoked"
  | "expired";

export type ShareHospitalStatus = {
  hospitalId: number;
  hospitalName: string;
  hospitalLabel: string;
  status: ShareStatus;
  requestId: number | null;
  batchId: string | null;
  expiresAt: string | null;
  reason: string | null;
};

export type ShareStatusResponse = {
  patientId: string;
  summary: {
    total: number;
    shared: number;
    pending: number;
    rejected: number;
    revoked: number;
    expired: number;
    not_requested: number;
    shareCount: number;
    totalIncludingOwn: number;
  };
  hospitals: ShareHospitalStatus[];
};

export type ShareRequestRow = {
  id: number;
  batch_id: string | null;
  patient_id: string;
  requesting_hospital_id: number;
  owner_hospital_id: number;
  status: Exclude<ShareStatus, "not_requested" | "expired">;
  reason: string | null;
  requested_at: string;
  responded_at: string | null;
  response_note: string | null;
  consent_note: string | null;
  expires_at: string | null;
  owner_hospital_name?: string;
  requesting_hospital_name?: string;
  phip_id: string;
  patient_full_name: string | null;
};

export type ShareListResponse = {
  requests: ShareRequestRow[];
  total: number;
  pagination: Pagination;
};

export type BulkShareResponse = {
  batchId: string;
  created: number;
  skipped: number;
  totalOtherHospitals: number;
  message?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  rejectionReason?: string | null;

  constructor(
    message: string,
    status: number,
    code?: string,
    rejectionReason?: string | null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.rejectionReason = rejectionReason ?? null;
  }
}

export function isApprovalError(
  error: unknown,
): error is ApiError & { code: HospitalApprovalCode } {
  return (
    error instanceof ApiError &&
    (error.code === "HOSPITAL_PENDING_APPROVAL" ||
      error.code === "HOSPITAL_REJECTED")
  );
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
    const body =
      payload && typeof payload === "object"
        ? (payload as {
            message?: unknown;
            code?: unknown;
            rejectionReason?: unknown;
          })
        : null;

    const message =
      typeof body?.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";
    const code = typeof body?.code === "string" ? body.code : undefined;
    const rejectionReason =
      typeof body?.rejectionReason === "string" ? body.rejectionReason : null;

    throw new ApiError(message, response.status, code, rejectionReason);
  }

  return payload as T;
}

export function register(input: RegisterInput): Promise<RegisterResponse> {
  return request<RegisterResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function sendHospitalVerificationCode(email: string): Promise<{
  message: string;
  expiresInSeconds: number;
}> {
  return request("/api/auth/hospital/send-code", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function verifyHospitalVerificationCode(
  email: string,
  code: string,
): Promise<{
  message: string;
  emailVerificationToken: string;
  expiresInSeconds: number;
}> {
  return request("/api/auth/hospital/verify-code", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

export function login(input: LoginInput): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function forgotHospitalPassword(
  input: ForgotPasswordInput,
): Promise<{ message: string }> {
  return request<{ message: string }>("/api/auth/hospital/forgot-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function validateHospitalResetToken(
  token: string,
): Promise<{ valid: boolean }> {
  return request<{ valid: boolean }>(
    `/api/auth/hospital/reset-password/validate?token=${encodeURIComponent(token)}`,
  );
}

export function resetHospitalPassword(
  input: ResetPasswordInput,
): Promise<{ message: string }> {
  return request<{ message: string }>("/api/auth/hospital/reset-password", {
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

export function updateNationalConsent(
  patientId: string,
  status: "granted" | "restricted" | "withdrawn",
) {
  return request(hospitalPath(`/patients/${encodeURIComponent(patientId)}/national-consent`), {
    method: "PATCH",
    body: JSON.stringify({ status, confirmed: true }),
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

function shareQuery(status?: string): string {
  return status ? `?status=${encodeURIComponent(status)}` : "";
}

export function requestShareHistory(
  patientId: string,
  reason: string,
): Promise<BulkShareResponse> {
  return request(hospitalPath("/share-requests/bulk"), {
    method: "POST",
    body: JSON.stringify({ patientId, reason }),
  });
}

export function requestShareFromHospital(
  patientId: string,
  ownerHospitalId: number,
  reason: string,
): Promise<{ message: string; request: ShareRequestRow }> {
  return request(hospitalPath("/share-requests"), {
    method: "POST",
    body: JSON.stringify({ patientId, ownerHospitalId, reason }),
  });
}

export function getShareStatus(patientId: string): Promise<ShareStatusResponse> {
  return request(
    hospitalPath(`/patients/${encodeURIComponent(patientId)}/share-status`),
  );
}

export function cancelShareBatch(
  batchId: string,
): Promise<{ message: string; cancelled: number }> {
  return request(
    hospitalPath(`/share-requests/batch/${encodeURIComponent(batchId)}/cancel`),
    { method: "POST" },
  );
}

export function getIncomingShareRequests(status?: string): Promise<ShareListResponse> {
  return request(hospitalPath(`/share-requests/incoming${shareQuery(status)}`));
}

export function getIncomingShareRequestCount(status?: string): Promise<{ total: number }> {
  return request(hospitalPath(`/share-requests/incoming/count${shareQuery(status)}`));
}

export function getOutgoingShareRequests(status?: string): Promise<ShareListResponse> {
  return request(hospitalPath(`/share-requests/outgoing${shareQuery(status)}`));
}

export function approveShareRequest(
  id: number,
  input: { expiresInDays: number; consentNote?: string | null },
): Promise<{ message: string; request: ShareRequestRow }> {
  return request(hospitalPath(`/share-requests/${id}/approve`), {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function rejectShareRequest(
  id: number,
  note: string,
): Promise<{ message: string; request: ShareRequestRow }> {
  return request(hospitalPath(`/share-requests/${id}/reject`), {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export function revokeShareRequest(
  id: number,
): Promise<{ message: string; request: ShareRequestRow }> {
  return request(hospitalPath(`/share-requests/${id}/revoke`), {
    method: "POST",
  });
}

export function cancelShareRequest(
  id: number,
): Promise<{ message: string; request: ShareRequestRow }> {
  return request(hospitalPath(`/share-requests/${id}/cancel`), {
    method: "POST",
  });
}

type PatientPrescriptionRow = {
  id: number;
  patient_id: string;
  hospital_id?: number | null;
  record_id?: number | null;
  phip_id?: string;
  patient_name?: string | null;
  patient?: { id: string; phip_id: string; full_name: string | null } | null;
  doctor_name?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  prescribed_at: string;
  issuing_hospital_name?: string | null;
  is_shared?: boolean;
  items?: ApiPrescriptionItem[];
};

function mapPatientPrescription(row: PatientPrescriptionRow): Prescription {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient?.full_name ?? row.patient_name ?? "",
    phipId: row.patient?.phip_id ?? row.phip_id ?? "",
    recordId: row.record_id ?? null,
    doctorName: row.doctor_name ?? "",
    diagnosis: row.diagnosis ?? "",
    notes: row.notes ?? "",
    prescribedAt: row.prescribed_at,
    issuingHospitalId: row.hospital_id ?? null,
    issuingHospitalName: row.issuing_hospital_name ?? null,
    isShared: row.is_shared ?? false,
    items: (row.items ?? []).map((item) => ({
      id: item.id,
      medicineName: item.medicine_name,
      dosage: item.dosage ?? "",
      frequency: item.frequency ?? "",
      durationDays: item.duration_days ?? null,
      instructions: item.instructions ?? "",
    })),
  };
}

export function getPatientPrescriptions(patientId: string): Promise<{
  prescriptions: Prescription[];
  total: number;
}> {
  return request<{ prescriptions: PatientPrescriptionRow[]; total: number }>(
    hospitalPath(
      `/patients/${encodeURIComponent(patientId)}/prescriptions?limit=100`,
    ),
  ).then((data) => ({
    prescriptions: (data.prescriptions ?? []).map(mapPatientPrescription),
    total: data.total,
  }));
}

export type HospitalConnection = {
  id: number;
  requesting_hospital_id: number;
  receiving_hospital_id: number;
  requesting_hospital_name: string;
  receiving_hospital_name: string;
  other_hospital_name: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  requested_at: string;
  responded_at: string | null;
};
export function getHospitalConnections(
  direction: "incoming" | "outgoing" | "all",
  status?: string
): Promise<{ requests: HospitalConnection[]; total: number }> {
  const endpoint = direction === "all"
    ? "/hospital-connections" : `/hospital-share-requests/${direction}`;
  return request(hospitalPath(`${endpoint}${status ? `?status=${encodeURIComponent(status)}` : ""}`));
}
export function getPendingHospitalConnectionCount(): Promise<{ total: number }> {
  return request(hospitalPath("/hospital-share-requests/incoming/count"));
}
export function changeHospitalConnection(id: number, action: "approve" | "reject" | "revoke" | "request"):
  Promise<{ message: string; connection: HospitalConnection }> {
  return request(hospitalPath(`/hospital-connections/${id}/${action}`), { method: "POST" });
}

export type ClinicalRecordVersion = {
  previous_version: number;
  previous_record: { description?: string | null; [key: string]: unknown };
  modified_by_hospital_id: number | null;
  modified_by_staff_id: number | null;
  modified_at: string;
};
export function createPatientRecord(patientId: string, input: {
  record_type: string; description: string; status: string;
  details: Record<string, unknown>;
}): Promise<{ record: { id: number } }> {
  return request(hospitalPath(`/patients/${encodeURIComponent(patientId)}/records`),
    { method: "POST", body: JSON.stringify(input) });
}
export function updateClinicalRecord(
  patientId: string, recordId: number,
  input: { status: string; description: string }
): Promise<{ record: { id: number }; message?: string }> {
  const path = patientId
    ? `/patients/${encodeURIComponent(patientId)}/records/${recordId}`
    : `/records/${recordId}`;
  return request(hospitalPath(path), { method: "PATCH", body: JSON.stringify(input) });
}
export function getClinicalRecordVersions(patientId: string, recordId: number):
  Promise<{ versions: ClinicalRecordVersion[] }> {
  return request(hospitalPath(
    `/patients/${encodeURIComponent(patientId)}/records/${recordId}/versions`
  ));
}
