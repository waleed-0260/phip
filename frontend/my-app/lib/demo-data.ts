export type DemoHospital = {
  id: number;
  name: string;
  city: string;
  province: string;
  district: string;
  owner_name: string;
  license_number: string;
  created_at: string;
};

export type RelationType = "registered" | "treating" | "referred" | "emergency";
export type PatientStatus = "active" | "discharged" | "revoked";
export type RecordStatus = "active" | "pending" | "archived";

export type DemoPatient = {
  id: string;
  phipId: string;
  nationalIdType: "CNIC" | "B_FORM" | "PASSPORT";
  fullName: string;
  fatherOrGuardian: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other";
  bloodGroup: string;
  phone: string;
  city: string;
  localMrn: string;
  relationType: RelationType;
  status: PatientStatus;
  firstVisitAt: string;
  lastVisitAt: string | null;
  createdByThisHospital: boolean;
};

export type DemoRecord = {
  id: number;
  patientId: string | null;
  patientName: string;
  patientIdentifier: string;
  recordType: string;
  description: string;
  status: RecordStatus;
  details: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type DemoPrescriptionItem = {
  id: number;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number | null;
  instructions: string;
};

export type DemoPrescription = {
  id: number;
  patientId: string;
  patientName: string;
  phipId: string;
  recordId: number | null;
  doctorName: string;
  diagnosis: string;
  notes: string;
  prescribedAt: string;
  items: DemoPrescriptionItem[];
};

export type DemoAuditLog = {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export const demoHospital: DemoHospital = {
  id: 1,
  name: "Shifa International Hospital",
  city: "Islamabad",
  province: "Islamabad Capital Territory",
  district: "Islamabad",
  owner_name: "Dr. Muhammad Aslam",
  license_number: "ISB-SHIFA-001",
  created_at: "2026-09-01T08:00:00Z",
};

export const demoPatients: DemoPatient[] = [
  {
    id: "a1f0c7e2-4b3d-4c8e-9f21-000000000001",
    phipId: "PHIP-2026-000001",
    nationalIdType: "CNIC",
    fullName: "Ahmed Raza",
    fatherOrGuardian: "Muhammad Raza",
    dateOfBirth: "1985-04-12",
    gender: "male",
    bloodGroup: "O+",
    phone: "+92-300-1234567",
    city: "Lahore",
    localMrn: "SHI-0001",
    relationType: "registered",
    status: "active",
    firstVisitAt: "2026-09-14T09:20:00Z",
    lastVisitAt: "2026-11-10T11:45:00Z",
    createdByThisHospital: true,
  },
  {
    id: "a1f0c7e2-4b3d-4c8e-9f21-000000000002",
    phipId: "PHIP-2026-000002",
    nationalIdType: "CNIC",
    fullName: "Fatima Noor",
    fatherOrGuardian: "Noor Ahmed",
    dateOfBirth: "1992-09-23",
    gender: "female",
    bloodGroup: "A+",
    phone: "+92-321-2345678",
    city: "Karachi",
    localMrn: "SHI-0002",
    relationType: "treating",
    status: "active",
    firstVisitAt: "2026-10-02T14:10:00Z",
    lastVisitAt: "2026-11-08T10:15:00Z",
    createdByThisHospital: false,
  },
  {
    id: "a1f0c7e2-4b3d-4c8e-9f21-000000000003",
    phipId: "PHIP-2026-000003",
    nationalIdType: "B_FORM",
    fullName: "Zainab Ahmed",
    fatherOrGuardian: "Ahmed Raza",
    dateOfBirth: "2015-03-18",
    gender: "female",
    bloodGroup: "B+",
    phone: "+92-300-1234567",
    city: "Islamabad",
    localMrn: "SHI-0003",
    relationType: "registered",
    status: "active",
    firstVisitAt: "2026-11-01T08:30:00Z",
    lastVisitAt: "2026-11-01T08:30:00Z",
    createdByThisHospital: true,
  },
  {
    id: "a1f0c7e2-4b3d-4c8e-9f21-000000000004",
    phipId: "PHIP-2026-000004",
    nationalIdType: "CNIC",
    fullName: "Bilal Khan",
    fatherOrGuardian: "Khan Zaman",
    dateOfBirth: "1978-01-30",
    gender: "male",
    bloodGroup: "B+",
    phone: "+92-333-3456789",
    city: "Islamabad",
    localMrn: "SHI-0004",
    relationType: "referred",
    status: "active",
    firstVisitAt: "2026-08-20T09:00:00Z",
    lastVisitAt: "2026-10-30T13:30:00Z",
    createdByThisHospital: false,
  },
  {
    id: "a1f0c7e2-4b3d-4c8e-9f21-000000000005",
    phipId: "PHIP-2026-000005",
    nationalIdType: "CNIC",
    fullName: "Hassan Ali",
    fatherOrGuardian: "Ali Akbar",
    dateOfBirth: "1965-11-05",
    gender: "male",
    bloodGroup: "O-",
    phone: "+92-301-5678901",
    city: "Multan",
    localMrn: "SHI-0005",
    relationType: "treating",
    status: "discharged",
    firstVisitAt: "2026-06-11T10:00:00Z",
    lastVisitAt: "2026-09-30T15:20:00Z",
    createdByThisHospital: false,
  },
];

export const demoRecords: DemoRecord[] = [
  {
    id: 1,
    patientId: demoPatients[0].id,
    patientName: "Ahmed Raza",
    patientIdentifier: "PHIP-2026-000001",
    recordType: "consultation",
    description:
      "Routine follow-up for hypertension. BP 138/88, advised low-salt diet and continued medication.",
    status: "active",
    details: {
      vitals: { bp: "138/88", pulse: 78, temp_c: 36.8, weight_kg: 82 },
      diagnosis: "Essential hypertension",
    },
    createdAt: "2026-11-10T11:45:00Z",
    updatedAt: "2026-11-10T11:45:00Z",
  },
  {
    id: 2,
    patientId: demoPatients[0].id,
    patientName: "Ahmed Raza",
    patientIdentifier: "PHIP-2026-000001",
    recordType: "laboratory",
    description: "Complete blood count and lipid profile. LDL slightly elevated.",
    status: "active",
    details: {
      lab: {
        hemoglobin: "14.2 g/dL",
        ldl: "142 mg/dL",
        hdl: "41 mg/dL",
        triglycerides: "168 mg/dL",
      },
    },
    createdAt: "2026-11-10T10:30:00Z",
    updatedAt: "2026-11-10T10:30:00Z",
  },
  {
    id: 3,
    patientId: demoPatients[1].id,
    patientName: "Fatima Noor",
    patientIdentifier: "PHIP-2026-000002",
    recordType: "consultation",
    description:
      "Presented with seasonal allergic rhinitis. Prescribed antihistamine and nasal spray.",
    status: "active",
    details: {
      vitals: { bp: "118/76", pulse: 84, temp_c: 37.0 },
      diagnosis: "Allergic rhinitis",
    },
    createdAt: "2026-11-08T10:15:00Z",
    updatedAt: "2026-11-08T10:15:00Z",
  },
  {
    id: 4,
    patientId: demoPatients[2].id,
    patientName: "Zainab Ahmed",
    patientIdentifier: "PHIP-2026-000003",
    recordType: "vaccination",
    description: "Routine pediatric immunisation. No adverse reaction observed.",
    status: "active",
    details: { vaccine: "MMR", dose_number: 2, administered_by: "Nurse Sana Iqbal" },
    createdAt: "2026-11-01T08:30:00Z",
    updatedAt: "2026-11-01T08:30:00Z",
  },
  {
    id: 5,
    patientId: demoPatients[3].id,
    patientName: "Bilal Khan",
    patientIdentifier: "PHIP-2026-000004",
    recordType: "radiology",
    description: "Chest X-ray PA view. No active infiltrate or consolidation.",
    status: "archived",
    details: { modality: "X-ray", body_part: "Chest", impression: "Normal study" },
    createdAt: "2026-10-30T13:30:00Z",
    updatedAt: "2026-10-30T13:30:00Z",
  },
  {
    id: 6,
    patientId: demoPatients[4].id,
    patientName: "Hassan Ali",
    patientIdentifier: "PHIP-2026-000005",
    recordType: "discharge_summary",
    description:
      "Admitted for community-acquired pneumonia, improved on IV antibiotics and discharged in stable condition.",
    status: "active",
    details: {
      admitting_diagnosis: "Community-acquired pneumonia",
      length_of_stay_days: 5,
      discharge_medication: "Amoxicillin-clavulanate",
    },
    createdAt: "2026-09-30T15:20:00Z",
    updatedAt: "2026-09-30T15:20:00Z",
  },
  {
    id: 7,
    patientId: demoPatients[1].id,
    patientName: "Fatima Noor",
    patientIdentifier: "PHIP-2026-000002",
    recordType: "laboratory",
    description: "Thyroid function tests within normal limits pending review.",
    status: "pending",
    details: { lab: { tsh: "2.1 mIU/L", t3: "1.2 ng/mL", t4: "8.4 ug/dL" } },
    createdAt: "2026-11-09T09:00:00Z",
    updatedAt: "2026-11-09T09:00:00Z",
  },
  {
    id: 8,
    patientId: demoPatients[0].id,
    patientName: "Ahmed Raza",
    patientIdentifier: "PHIP-2026-000001",
    recordType: "consultation",
    description: "Initial assessment for elevated blood pressure.",
    status: "archived",
    details: { diagnosis: "Stage 1 hypertension" },
    createdAt: "2026-08-15T09:10:00Z",
    updatedAt: "2026-08-15T09:10:00Z",
  },
];

export const demoPrescriptions: DemoPrescription[] = [
  {
    id: 1,
    patientId: demoPatients[0].id,
    patientName: "Ahmed Raza",
    phipId: "PHIP-2026-000001",
    recordId: 1,
    doctorName: "Dr. Muhammad Aslam",
    diagnosis: "Essential hypertension",
    notes: "Review blood pressure in 4 weeks.",
    prescribedAt: "2026-11-10T11:50:00Z",
    items: [
      {
        id: 1,
        medicineName: "Amlodipine",
        dosage: "5 mg",
        frequency: "Once daily",
        durationDays: 30,
        instructions: "Take at night",
      },
      {
        id: 2,
        medicineName: "Aspirin",
        dosage: "75 mg",
        frequency: "Once daily",
        durationDays: 30,
        instructions: "After breakfast",
      },
    ],
  },
  {
    id: 2,
    patientId: demoPatients[1].id,
    patientName: "Fatima Noor",
    phipId: "PHIP-2026-000002",
    recordId: 3,
    doctorName: "Dr. Sana Tariq",
    diagnosis: "Allergic rhinitis",
    notes: "Avoid known allergens.",
    prescribedAt: "2026-11-08T10:20:00Z",
    items: [
      {
        id: 3,
        medicineName: "Cetirizine",
        dosage: "10 mg",
        frequency: "Once daily",
        durationDays: 14,
        instructions: "May cause drowsiness",
      },
      {
        id: 4,
        medicineName: "Fluticasone nasal spray",
        dosage: "50 mcg",
        frequency: "Two sprays per nostril daily",
        durationDays: 30,
        instructions: "Shake before use",
      },
    ],
  },
  {
    id: 3,
    patientId: demoPatients[4].id,
    patientName: "Hassan Ali",
    phipId: "PHIP-2026-000005",
    recordId: 6,
    doctorName: "Dr. Ayesha Riaz",
    diagnosis: "Community-acquired pneumonia",
    notes: "Complete full antibiotic course.",
    prescribedAt: "2026-09-30T15:25:00Z",
    items: [
      {
        id: 5,
        medicineName: "Amoxicillin-clavulanate",
        dosage: "625 mg",
        frequency: "Three times daily",
        durationDays: 7,
        instructions: "Take with food",
      },
      {
        id: 6,
        medicineName: "Paracetamol",
        dosage: "500 mg",
        frequency: "As needed",
        durationDays: 5,
        instructions: "Max 4 g per day",
      },
    ],
  },
  {
    id: 4,
    patientId: demoPatients[3].id,
    patientName: "Bilal Khan",
    phipId: "PHIP-2026-000004",
    recordId: null,
    doctorName: "Dr. Farah Ali",
    diagnosis: "Type 2 diabetes mellitus",
    notes: "Lifestyle counselling provided.",
    prescribedAt: "2026-10-30T14:00:00Z",
    items: [
      {
        id: 7,
        medicineName: "Metformin",
        dosage: "500 mg",
        frequency: "Twice daily",
        durationDays: 30,
        instructions: "Take with meals",
      },
    ],
  },
];

export const demoAuditLogs: DemoAuditLog[] = [
  {
    id: 1,
    action: "patient.registered",
    entityType: "patient",
    entityId: null,
    details: { patientName: "Ahmed Raza", phipId: "PHIP-2026-000001" },
    createdAt: "2026-11-10T11:40:00Z",
  },
  {
    id: 2,
    action: "record.created",
    entityType: "record",
    entityId: 1,
    details: { patientName: "Ahmed Raza", recordType: "consultation" },
    createdAt: "2026-11-10T11:45:00Z",
  },
  {
    id: 3,
    action: "prescription.created",
    entityType: "prescription",
    entityId: 1,
    details: { patientName: "Ahmed Raza", itemCount: 2 },
    createdAt: "2026-11-10T11:50:00Z",
  },
  {
    id: 4,
    action: "patient.linked",
    entityType: "patient",
    entityId: null,
    details: { patientName: "Fatima Noor", phipId: "PHIP-2026-000002" },
    createdAt: "2026-11-08T10:10:00Z",
  },
  {
    id: 5,
    action: "record.updated",
    entityType: "record",
    entityId: 7,
    details: { fields: ["status"] },
    createdAt: "2026-11-09T09:05:00Z",
  },
  {
    id: 6,
    action: "patient.link_updated",
    entityType: "patient",
    entityId: null,
    details: { fields: ["status"], patientName: "Hassan Ali" },
    createdAt: "2026-09-30T15:30:00Z",
  },
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return `${String(date.getUTCDate()).padStart(2, "0")} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");

  return `${formatDate(value)}, ${hours}:${minutes} UTC`;
}

export function getDemoPatient(id: string): DemoPatient | null {
  return demoPatients.find((patient) => patient.id === id) ?? null;
}

export function getDemoRecord(id: number): DemoRecord | null {
  return demoRecords.find((record) => record.id === id) ?? null;
}

export function getDemoPrescription(id: number): DemoPrescription | null {
  return demoPrescriptions.find((prescription) => prescription.id === id) ?? null;
}

export function getPatientRecords(patientId: string): DemoRecord[] {
  return demoRecords.filter((record) => record.patientId === patientId);
}

export function getPatientPrescriptions(patientId: string): DemoPrescription[] {
  return demoPrescriptions.filter((prescription) => prescription.patientId === patientId);
}

export function getRecentRecords(limit = 5): DemoRecord[] {
  return [...demoRecords]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function getRecentAuditLogs(limit = 5): DemoAuditLog[] {
  return [...demoAuditLogs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export const demoStats = {
  totalPatients: demoPatients.length,
  totalRecords: demoRecords.length,
  activeRecords: demoRecords.filter((record) => record.status === "active").length,
  archivedRecords: demoRecords.filter((record) => record.status === "archived").length,
  totalPrescriptions: demoPrescriptions.length,
};
