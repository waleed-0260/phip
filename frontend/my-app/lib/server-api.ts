import { cache } from "react";
import { redirect } from "next/navigation";
import type { Hospital } from "@/lib/api";
import { ApiError } from "@/lib/api";
import { backendFetch } from "@/lib/backend";
import { readToken } from "@/lib/auth-cookie";
import { requirePermission } from "@/lib/auth/require";
import { can } from "@/lib/permissions";
import type {
  ApiAuditRow,
  ApiLink,
  ApiPatientDetail,
  ApiPatientRow,
  ApiPrescriptionRow,
  ApiRecordRow,
  AuditLog,
  DashboardData,
  MedicalRecord,
  Pagination,
  Patient,
  Prescription,
  RecordListItem,
  RecordSummary,
  Role,
  StaffUser,
} from "@/lib/types";

type Session = {
  token: string;
  hospital: Hospital;
  staff: StaffUser | null;
  role: Role | null;
};

type ListFilters = {
  search?: string;
  status?: string;
  limit?: number;
  offset?: number;
};

export const getSession = cache(async (): Promise<Session | null> => {
  const token = await readToken();
  if (!token) {
    return null;
  }

  let response: Response;
  try {
    response = await backendFetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    hospital?: Hospital;
    staff?: StaffUser | null;
    role?: Role | null;
  };
  if (!data.hospital) {
    return null;
  }

  return {
    token,
    hospital: data.hospital,
    staff: data.staff ?? null,
    role: data.role ?? null,
  };
});

async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/clear");
  }
  return session;
}

async function apiGet<T>(path: string): Promise<T> {
  const session = await requireSession();

  let response: Response;
  try {
    response = await backendFetch(path, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
  } catch {
    throw new ApiError("Unable to reach the API server", 502);
  }

  if (response.status === 401) {
    redirect("/api/auth/clear");
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(
      payload?.message ?? "Unable to load data right now.",
      response.status,
    );
  }

  return (await response.json()) as T;
}

async function apiGetOrNull<T>(path: string): Promise<T | null> {
  return apiGet<T>(path).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  });
}

function hospitalPath(session: Session, suffix: string): string {
  return `/api/hospitals/${session.hospital.id}${suffix}`;
}

function queryString(filters: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function text(value: string | null | undefined): string {
  return value ?? "";
}

function mapPatient(
  row: ApiPatientRow,
  link?: Partial<ApiLink>,
  hospitalId?: number,
): Patient {
  const isShared = Boolean(row.is_shared);
  return {
    id: row.id,
    phipId: text(row.phip_id),
    nationalIdType: row.national_id_type ?? "",
    fullName: text(row.full_name),
    fatherOrGuardian: text(row.father_or_guardian),
    dateOfBirth: text(row.date_of_birth),
    gender: row.gender ?? "",
    bloodGroup: text(row.blood_group),
    phone: text(row.phone),
    city: text(row.city),
    localMrn: isShared ? "" : text(link?.local_mrn ?? row.local_mrn),
    relationType: link?.relation_type ?? row.relation_type ?? "registered",
    status: link?.status ?? row.status ?? "active",
    firstVisitAt: text(link?.first_visit_at ?? row.first_visit_at),
    lastVisitAt: text(link?.last_visit_at ?? row.last_visit_at),
    createdByThisHospital: hospitalId !== undefined &&
      row.created_by_hospital_id === hospitalId,
    isShared,
    sourceHospitalId: row.source_hospital_id ?? null,
    sourceHospitalName: text(row.source_hospital_name),
  };
}

function mapRecord(row: ApiRecordRow): RecordSummary {
  return {
    id: row.id,
    recordType: row.record_type,
    patientName: text(row.patient_name),
    description: text(row.description),
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapRecordListItem(row: ApiRecordRow): RecordListItem {
  return {
    ...mapRecord(row),
    hospitalId: row.hospital_id,
    patientId: text(row.patient_id),
    patientIdentifier: text(row.patient_identifier),
  };
}

function mapMedicalRecord(row: ApiRecordRow): MedicalRecord {
  return {
    ...mapRecordListItem(row),
    details: row.details ?? {},
    updatedAt: row.updated_at,
  };
}

function mapPrescription(row: ApiPrescriptionRow): Prescription {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: text(row.patient?.full_name ?? row.patient_name),
    phipId: text(row.patient?.phip_id ?? row.phip_id),
    recordId: row.record_id ?? null,
    doctorName: text(row.doctor_name),
    diagnosis: text(row.diagnosis),
    notes: text(row.notes),
    prescribedAt: row.prescribed_at,
    issuingHospitalId: row.hospital_id ?? null,
    issuingHospitalName: row.issuing_hospital_name ?? null,
    isShared: row.is_shared ?? false,
    items: (row.items ?? []).map((item) => ({
      id: item.id,
      medicineName: item.medicine_name,
      dosage: text(item.dosage),
      frequency: text(item.frequency),
      durationDays: item.duration_days ?? null,
      instructions: text(item.instructions),
    })),
  };
}

function mapAudit(row: ApiAuditRow): AuditLog {
  return {
    id: row.id,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id ?? null,
    details: row.details ?? {},
    createdAt: row.created_at,
  };
}

export async function getDashboard(): Promise<DashboardData> {
  const session = await requirePermission("dashboard:view");
  const data = await apiGet<{
    hospital: Hospital;
    stats: DashboardData["stats"];
    recentRecords: ApiRecordRow[];
    recentActivity: ApiAuditRow[];
  }>(
    hospitalPath(session, "/dashboard"),
  );

  return {
    stats: data.stats,
    hospitalName: data.hospital.name,
    licenseNumber: data.hospital.license_number,
    ownerName: data.hospital.owner_name,
    location: `${data.hospital.city}, ${data.hospital.province}`,
    recentRecords: (data.recentRecords ?? []).map(mapRecord),
    recentActivity: (data.recentActivity ?? []).map(mapAudit),
  };
}

export async function getProfile(): Promise<Hospital> {
  const session = await requirePermission("hospital:manage");
  const data = await apiGet<{ hospital: Hospital }>(
    hospitalPath(session, "/profile"),
  );
  return data.hospital;
}

export async function getPatients(filters: ListFilters = {}): Promise<{
  patients: Patient[];
  total: number;
  pagination: Pagination;
}> {
  const session = await requirePermission("patient:read");
  const data = await apiGet<{
    patients: ApiPatientRow[];
    total: number;
    pagination: Pagination;
  }>(
    hospitalPath(session, `/patients${queryString({ ...filters })}`),
  );

  return {
    patients: (data.patients ?? []).map((row) => mapPatient(row)),
    total: data.total ?? 0,
    pagination: data.pagination,
  };
}

export async function getPatient(patientId: string): Promise<{
  patient: Patient;
  counts: { records: number; prescriptions: number };
  isShared?: boolean;
  readOnly?: boolean;
  canWriteSharedRecords?: boolean;
  canManageNationalConsent?: boolean;
  sourceHospitalId?: number | null;
  sourceHospitalName?: string | null;
} | null> {
  const session = await requirePermission("patient:read");
  const detail = await apiGetOrNull<ApiPatientDetail>(
    hospitalPath(session, `/patients/${encodeURIComponent(patientId)}`),
  );

  if (!detail) {
    return null;
  }

  return {
    patient: mapPatient(detail.patient, detail.link, session.hospital.id),
    counts: detail.counts ?? { records: 0, prescriptions: 0 },
    isShared: detail.isShared ?? Boolean(detail.patient.is_shared),
    readOnly: detail.readOnly ?? Boolean(detail.patient.is_shared),
    canWriteSharedRecords: detail.canWriteSharedRecords ?? false,
    canManageNationalConsent: detail.canManageNationalConsent ?? false,
    sourceHospitalId: detail.sourceHospitalId ?? detail.patient.source_hospital_id ?? null,
    sourceHospitalName: detail.sourceHospitalName ?? detail.patient.source_hospital_name ?? null,
  };
}

export async function getPatientDetail(patientId: string): Promise<{
  patient: Patient;
  counts: { records: number; prescriptions: number };
  records: MedicalRecord[];
  prescriptions: Prescription[];
  isShared?: boolean;
  readOnly?: boolean;
  canWriteSharedRecords?: boolean;
  canManageNationalConsent?: boolean;
  sourceHospitalId?: number | null;
  sourceHospitalName?: string | null;
} | null> {
  const session = await requirePermission("patient:read");
  const detail = await getPatient(patientId);
  if (!detail) {
    return null;
  }

  const base = hospitalPath(session, `/patients/${encodeURIComponent(patientId)}`);
  const [records, prescriptions] = await Promise.all([
    can(session.role, "record:read")
      ? apiGet<{ records: ApiRecordRow[] }>(`${base}/records${queryString({ limit: 100 })}`)
      : Promise.resolve({ records: [] as ApiRecordRow[] }),
    can(session.role, "prescription:read")
      ? apiGet<{ prescriptions: ApiPrescriptionRow[] }>(
          `${base}/prescriptions${queryString({ limit: 100 })}`,
        )
      : Promise.resolve({ prescriptions: [] as ApiPrescriptionRow[] }),
  ]);

  return {
    ...detail,
    records: (records.records ?? []).map(mapMedicalRecord),
    prescriptions: (prescriptions.prescriptions ?? []).map(mapPrescription),
  };
}

export async function getPatientRecords(
  patientId: string,
): Promise<MedicalRecord[]> {
  const session = await requirePermission("record:read");
  const data = await apiGet<{ records: ApiRecordRow[] }>(
    hospitalPath(
      session,
      `/patients/${encodeURIComponent(patientId)}/records${queryString({ limit: 100 })}`,
    ),
  );
  return (data.records ?? []).map(mapMedicalRecord);
}

export async function getRecords(filters: ListFilters = {}): Promise<{
  records: RecordListItem[];
  pagination: Pagination;
}> {
  const session = await requirePermission("record:read");
  const data = await apiGet<{
    records: ApiRecordRow[];
    pagination: Pagination;
  }>(hospitalPath(session, `/records${queryString(filters)}`));

  return {
    records: (data.records ?? []).map(mapRecordListItem),
    pagination: data.pagination,
  };
}

export async function getRecord(recordId: string): Promise<MedicalRecord | null> {
  const session = await requirePermission("record:read");
  const data = await apiGetOrNull<{ record: ApiRecordRow }>(
    hospitalPath(session, `/records/${encodeURIComponent(recordId)}`),
  );
  return data ? mapMedicalRecord(data.record) : null;
}

export async function getRecordDetails(
  patientId: string,
  recordId: string,
): Promise<MedicalRecord | null> {
  const session = await requirePermission("record:read");
  const data = await apiGetOrNull<{ record: ApiRecordRow }>(
    hospitalPath(
      session,
      `/patients/${encodeURIComponent(patientId)}/records/${encodeURIComponent(recordId)}`,
    ),
  );
  return data ? mapMedicalRecord(data.record) : null;
}

export async function getPrescriptions(filters: ListFilters = {}): Promise<{
  prescriptions: Prescription[];
  total: number;
  pagination: Pagination;
}> {
  const session = await requirePermission("prescription:read");
  const data = await apiGet<{
    prescriptions: ApiPrescriptionRow[];
    total: number;
    pagination: Pagination;
  }>(hospitalPath(session, `/prescriptions${queryString(filters)}`));

  return {
    prescriptions: (data.prescriptions ?? []).map(mapPrescription),
    total: data.total ?? 0,
    pagination: data.pagination,
  };
}

export async function getPrescription(
  prescriptionId: string,
): Promise<Prescription | null> {
  const session = await requirePermission("prescription:read");
  const data = await apiGetOrNull<{ prescription: ApiPrescriptionRow }>(
    hospitalPath(session, `/prescriptions/${encodeURIComponent(prescriptionId)}`),
  );
  return data ? mapPrescription(data.prescription) : null;
}

export async function getSharedPrescription(
  prescriptionId: string,
): Promise<Prescription | null> {
  const session = await requirePermission("prescription:read");
  const data = await apiGetOrNull<{ prescription: ApiPrescriptionRow }>(
    hospitalPath(
      session,
      `/prescriptions/${encodeURIComponent(prescriptionId)}/shared`,
    ),
  );
  return data ? mapPrescription(data.prescription) : null;
}

export async function getAudit(filters: ListFilters = {}): Promise<{
  logs: AuditLog[];
  pagination: Pagination;
}> {
  const session = await requirePermission("audit:read");
  const data = await apiGet<{
    logs: ApiAuditRow[];
    pagination: Pagination;
  }>(hospitalPath(session, `/audit${queryString(filters)}`));

  return {
    logs: (data.logs ?? []).map(mapAudit),
    pagination: data.pagination,
  };
}

export async function getRoles(): Promise<Role[]> {
  const session = await requirePermission("roles:manage");
  const data = await apiGet<{ roles: Role[] }>(hospitalPath(session, "/roles"));
  return data.roles ?? [];
}

export async function getStaffUsers(): Promise<StaffUser[]> {
  const session = await requirePermission("roles:manage");
  const data = await apiGet<{ users: StaffUser[] }>(hospitalPath(session, "/users"));
  return data.users ?? [];
}
