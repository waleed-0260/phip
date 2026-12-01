export type HospitalStatus = "pending" | "approved" | "rejected";

export interface Hospital {
  id: number;
  name: string;
  city: string | null;
  province: string | null;
  district: string | null;
  owner_name: string;
  license_number: string;
  status: HospitalStatus;
  rejection_reason: string | null;
  reviewed_by: number | null;
  reviewed_by_name: string | null;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HospitalListResponse {
  hospitals: Hospital[];
  pagination: Pagination;
}

export interface AdminStaff {
  id: number;
  name: string;
  email: string;
  role: string;
  hospital_id: number;
  hospital_name: string;
}

export interface AdminHospital {
  id: number;
  name: string;
  license_number: string;
  status: HospitalStatus;
}

export interface AdminLoginResponse {
  message: string;
  token: string;
  hospital: AdminHospital;
  staff: AdminStaff;
  role: string;
}

export interface HospitalResponse {
  message?: string;
  hospital: Hospital;
}

export interface AdminSession {
  token: string;
  name: string;
  email: string;
  role: string;
}
