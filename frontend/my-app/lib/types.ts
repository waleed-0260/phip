export type RelationType = "registered" | "treating" | "referred" | "emergency";
export type PatientStatus = "active" | "discharged" | "revoked";
export type RecordStatus = "active" | "pending" | "archived";
import type { Role } from "@/lib/permissions";

export type NationalIdType = "CNIC" | "B_FORM" | "PASSPORT" | "";
export type { Role } from "@/lib/permissions";
export type StaffStatus = "active" | "inactive";

export type StaffUser = {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  role: Role;
  status: StaffStatus;
  created_at: string;
  updated_at: string;
};

export type Patient = {
  id: string;
  phipId: string;
  nationalIdType: NationalIdType;
  fullName: string;
  fatherOrGuardian: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other" | "";
  bloodGroup: string;
  phone: string;
  city: string;
  localMrn: string;
  relationType: RelationType;
  status: PatientStatus;
  firstVisitAt: string;
  lastVisitAt: string;
  createdByThisHospital: boolean;
  isShared: boolean;
  sourceHospitalId: number | null;
  sourceHospitalName: string | null;
};

export type RecordSummary = {
  id: number;
  recordType: string;
  patientName: string;
  description: string;
  status: RecordStatus;
  createdAt: string;
};

export type RecordListItem = RecordSummary & {
  hospitalId?: number;
  patientId: string;
  patientIdentifier: string;
};

export type MedicalRecord = RecordListItem & {
  details: Record<string, unknown>;
  updatedAt: string;
};

export type PrescriptionItem = {
  id: number;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number | null;
  instructions: string;
};

export type Prescription = {
  id: number;
  patientId: string;
  patientName: string;
  phipId: string;
  recordId: number | null;
  doctorName: string;
  diagnosis: string;
  notes: string;
  prescribedAt: string;
  issuingHospitalId?: number | null;
  issuingHospitalName: string | null;
  isShared: boolean;
  items: PrescriptionItem[];
};

export type AuditLog = {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export type Pagination = {
  total: number;
  limit: number;
  offset: number;
};

export type ApiPatientRow = {
  id: string;
  phip_id: string;
  full_name: string;
  date_of_birth: string | null;
  gender: "male" | "female" | "other" | null;
  local_mrn: string | null;
  relation_type: RelationType;
  status: PatientStatus;
  first_visit_at: string | null;
  last_visit_at: string | null;
  national_id_type?: NationalIdType;
  father_or_guardian?: string | null;
  blood_group?: string | null;
  phone?: string | null;
  city?: string | null;
  created_by_hospital_id?: number;
  is_shared?: boolean;
  source_hospital_id?: number | null;
  source_hospital_name?: string | null;
};

export type ApiLink = {
  hospital_id: number;
  patient_id: string;
  local_mrn: string | null;
  relation_type: RelationType;
  status: PatientStatus;
  first_visit_at: string | null;
  last_visit_at: string | null;
};

export type ApiPatientDetail = {
  patient: ApiPatientRow;
  link: ApiLink;
  counts: { records: number; prescriptions: number };
  isShared?: boolean;
  readOnly?: boolean;
  canWriteSharedRecords?: boolean;
  canManageNationalConsent?: boolean;
  sourceHospitalId?: number | null;
  sourceHospitalName?: string | null;
};

export type ApiRecordRow = {
  hospital_id?: number;
  id: number;
  patient_id?: string | null;
  patient_name: string | null;
  patient_identifier: string | null;
  record_type: string;
  description: string | null;
  status: RecordStatus;
  details?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type ApiPrescriptionItem = {
  id: number;
  medicine_name: string;
  dosage: string | null;
  frequency: string | null;
  duration_days: number | null;
  instructions: string | null;
};

export type ApiPrescriptionRow = {
  id: number;
  patient_id: string;
  hospital_id?: number | null;
  record_id: number | null;
  phip_id?: string;
  patient_name?: string;
  patient?: { id: string; phip_id: string; full_name: string | null };
  doctor_name: string | null;
  diagnosis: string | null;
  notes: string | null;
  prescribed_at: string;
  issuing_hospital_name?: string | null;
  is_shared?: boolean;
  items: ApiPrescriptionItem[];
};

export type ApiAuditRow = {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  details: Record<string, unknown>;
  created_at: string;
};

export type ApiStats = {
  total_records: number;
  active_records: number;
  archived_records: number;
  total_patients: number;
  registered_patients: number;
  national_patients: number;
  other_hospital_patients: number;
  total_prescriptions: number;
};

export type DashboardData = {
  stats: ApiStats;
  hospitalName: string;
  licenseNumber: string;
  ownerName: string;
  location: string;
  recentRecords: RecordSummary[];
  recentActivity: AuditLog[];
};
