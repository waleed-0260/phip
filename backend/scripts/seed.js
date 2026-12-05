require('dotenv').config();

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');

const SALT_ROUNDS = 12;

function requireDemoPassword() {
  const password = String(process.env.DEMO_HOSPITAL_PASSWORD || '');
  if (!password) {
    throw new Error(
      'DEMO_HOSPITAL_PASSWORD must be set to seed demo hospitals (no default password)'
    );
  }
  if (password.length < 12) {
    throw new Error('DEMO_HOSPITAL_PASSWORD must be at least 12 characters long');
  }
  if (password.toLowerCase() === 'password123!') {
    throw new Error('DEMO_HOSPITAL_PASSWORD must not be the previously published demo password');
  }
  return password;
}

const HOSPITALS = [
  {
    name: 'Shifa International Hospital',
    city: 'Islamabad',
    province: 'Islamabad Capital Territory',
    district: 'Islamabad',
    ownerName: 'Dr. Muhammad Aslam',
    licenseNumber: 'ISB-SHIFA-001',
    email: 'admin@shifa.example',
  },
  {
    name: 'Jinnah Hospital Lahore',
    city: 'Lahore',
    province: 'Punjab',
    district: 'Lahore',
    ownerName: 'Dr. Shahid Malik',
    licenseNumber: 'LHR-JINNAH-002',
    email: 'admin@jinnah.example',
  },
  {
    name: 'Aga Khan University Hospital',
    city: 'Karachi',
    province: 'Sindh',
    district: 'Karachi',
    ownerName: 'Dr. Farah Ali',
    licenseNumber: 'KHI-AGAKHAN-003',
    email: 'admin@agakhan.example',
  },
];

const PATIENTS = [
  {
    key: 'ahmed',
    nationalIdType: 'CNIC',
    nationalId: '3520187654321',
    fullName: 'Ahmed Raza',
    fatherOrGuardian: 'Muhammad Raza',
    dateOfBirth: '1985-04-12',
    gender: 'male',
    bloodGroup: 'O+',
    phone: '+92-300-1234567',
    city: 'Lahore',
  },
  {
    key: 'fatima',
    nationalIdType: 'CNIC',
    nationalId: '4210176543210',
    fullName: 'Fatima Noor',
    fatherOrGuardian: 'Noor Ahmed',
    dateOfBirth: '1992-09-23',
    gender: 'female',
    bloodGroup: 'A+',
    phone: '+92-321-2345678',
    city: 'Karachi',
  },
  {
    key: 'bilal',
    nationalIdType: 'CNIC',
    nationalId: '6110198765432',
    fullName: 'Bilal Khan',
    fatherOrGuardian: 'Khan Zaman',
    dateOfBirth: '1978-01-30',
    gender: 'male',
    bloodGroup: 'B+',
    phone: '+92-333-3456789',
    city: 'Islamabad',
  },
  {
    key: 'ayesha',
    nationalIdType: 'CNIC',
    nationalId: '3520281122334',
    fullName: 'Ayesha Siddiqui',
    fatherOrGuardian: 'Tariq Siddiqui',
    dateOfBirth: '2001-06-15',
    gender: 'female',
    bloodGroup: 'AB+',
    phone: '+92-345-4567890',
    city: 'Lahore',
  },
  {
    key: 'hassan',
    nationalIdType: 'CNIC',
    nationalId: '3630299887766',
    fullName: 'Hassan Ali',
    fatherOrGuardian: 'Ali Akbar',
    dateOfBirth: '1965-11-05',
    gender: 'male',
    bloodGroup: 'O-',
    phone: '+92-301-5678901',
    city: 'Multan',
  },
  {
    key: 'zainab',
    nationalIdType: 'B_FORM',
    nationalId: '6110312345678',
    fullName: 'Zainab Ahmed',
    fatherOrGuardian: 'Ahmed Raza',
    dateOfBirth: '2015-03-18',
    gender: 'female',
    bloodGroup: 'B+',
    phone: '+92-300-1234567',
    city: 'Islamabad',
  },
];

const LINKS = [
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'ahmed',
    localMrn: 'SHI-0001',
    relationType: 'registered',
    status: 'active',
    firstVisitAt: '2026-09-14T09:20:00Z',
    lastVisitAt: '2026-11-10T11:45:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'fatima',
    localMrn: 'SHI-0002',
    relationType: 'treating',
    status: 'active',
    firstVisitAt: '2026-10-02T14:10:00Z',
    lastVisitAt: '2026-11-08T10:15:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'zainab',
    localMrn: 'SHI-0003',
    relationType: 'registered',
    status: 'active',
    firstVisitAt: '2026-11-01T08:30:00Z',
    lastVisitAt: '2026-11-01T08:30:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'ahmed',
    localMrn: 'JH-0001',
    relationType: 'treating',
    status: 'active',
    firstVisitAt: '2026-08-21T12:00:00Z',
    lastVisitAt: '2026-11-05T16:40:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'ayesha',
    localMrn: 'JH-0002',
    relationType: 'registered',
    status: 'active',
    firstVisitAt: '2026-07-19T09:00:00Z',
    lastVisitAt: '2026-10-28T13:30:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'hassan',
    localMrn: 'JH-0003',
    relationType: 'treating',
    status: 'discharged',
    firstVisitAt: '2026-06-11T10:00:00Z',
    lastVisitAt: '2026-09-30T15:20:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'fatima',
    localMrn: 'AKH-0001',
    relationType: 'registered',
    status: 'active',
    firstVisitAt: '2026-09-05T11:30:00Z',
    lastVisitAt: '2026-11-09T09:50:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'bilal',
    localMrn: 'AKH-0002',
    relationType: 'registered',
    status: 'active',
    firstVisitAt: '2026-10-12T08:00:00Z',
    lastVisitAt: '2026-11-11T12:20:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'hassan',
    localMrn: 'AKH-0003',
    relationType: 'treating',
    status: 'active',
    firstVisitAt: '2026-10-25T17:10:00Z',
    lastVisitAt: '2026-11-12T10:05:00Z',
  },
];

const RECORDS = [
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'ahmed',
    recordType: 'consultation',
    description:
      'Routine follow-up for hypertension. BP 138/88, advised low-salt diet and continued medication.',
    status: 'active',
    details: {
      vitals: { bp: '138/88', pulse: 78, temp_c: 36.8, weight_kg: 82 },
      diagnosis: 'Essential hypertension',
    },
    createdAt: '2026-11-10T11:45:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'ahmed',
    recordType: 'laboratory',
    description: 'Complete blood count and lipid profile. LDL slightly elevated.',
    status: 'active',
    details: {
      lab: {
        hemoglobin: '14.2 g/dL',
        ldl: '142 mg/dL',
        hdl: '41 mg/dL',
        triglycerides: '168 mg/dL',
      },
    },
    createdAt: '2026-11-10T10:30:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'fatima',
    recordType: 'consultation',
    description:
      'Presented with seasonal allergic rhinitis. Prescribed antihistamine and nasal spray.',
    status: 'active',
    details: {
      vitals: { bp: '118/76', pulse: 84, temp_c: 37.0 },
      diagnosis: 'Allergic rhinitis',
    },
    createdAt: '2026-11-08T10:15:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'zainab',
    recordType: 'vaccination',
    description: 'Routine pediatric immunisation. No adverse reaction observed.',
    status: 'active',
    details: { vaccine: 'MMR', dose_number: 2, administered_by: 'Nurse Sana Iqbal' },
    createdAt: '2026-11-01T08:30:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'ahmed',
    recordType: 'radiology',
    description: 'Chest X-ray PA view. No active infiltrate or consolidation.',
    status: 'archived',
    details: { modality: 'X-ray', body_part: 'Chest', impression: 'Normal study' },
    createdAt: '2026-11-05T16:40:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'ayesha',
    recordType: 'laboratory',
    description: 'Thyroid function tests within normal limits pending review.',
    status: 'pending',
    details: { lab: { tsh: '2.1 mIU/L', t3: '1.2 ng/mL', t4: '8.4 ug/dL' } },
    createdAt: '2026-10-28T13:30:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'hassan',
    recordType: 'discharge_summary',
    description:
      'Admitted for community-acquired pneumonia, improved on IV antibiotics and discharged in stable condition.',
    status: 'active',
    details: {
      admitting_diagnosis: 'Community-acquired pneumonia',
      length_of_stay_days: 5,
      discharge_medication: 'Amoxicillin-clavulanate',
    },
    createdAt: '2026-09-30T15:20:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'fatima',
    recordType: 'consultation',
    description:
      'Migraine with aura, frequency increased over the past month. Started on preventive therapy.',
    status: 'active',
    details: { vitals: { bp: '112/72', pulse: 70 }, diagnosis: 'Migraine with aura' },
    createdAt: '2026-11-09T09:50:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'bilal',
    recordType: 'laboratory',
    description: 'HbA1c and fasting glucose indicate newly diagnosed type 2 diabetes.',
    status: 'active',
    details: { lab: { hba1c: '7.8%', fasting_glucose: '142 mg/dL' } },
    createdAt: '2026-11-11T12:20:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'hassan',
    recordType: 'admission',
    description:
      'Admitted with acute exacerbation of COPD. Managed with nebulisers and corticosteroids.',
    status: 'active',
    details: {
      ward: 'Respiratory',
      oxygen_saturation: '89% on room air',
      treatment: 'Nebulised salbutamol, prednisolone',
    },
    createdAt: '2026-11-12T10:05:00Z',
  },
];

const PRESCRIPTIONS = [
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'ahmed',
    doctorName: 'Dr. Muhammad Aslam',
    diagnosis: 'Essential hypertension',
    notes: 'Review blood pressure in 4 weeks.',
    prescribedAt: '2026-11-10T11:50:00Z',
    items: [
      {
        medicineName: 'Amlodipine',
        dosage: '5 mg',
        frequency: 'Once daily',
        durationDays: 30,
        instructions: 'Take at night',
      },
      {
        medicineName: 'Aspirin',
        dosage: '75 mg',
        frequency: 'Once daily',
        durationDays: 30,
        instructions: 'After breakfast',
      },
    ],
  },
  {
    hospital: 'ISB-SHIFA-001',
    patient: 'fatima',
    doctorName: 'Dr. Sana Tariq',
    diagnosis: 'Allergic rhinitis',
    notes: 'Avoid known allergens.',
    prescribedAt: '2026-11-08T10:20:00Z',
    items: [
      {
        medicineName: 'Cetirizine',
        dosage: '10 mg',
        frequency: 'Once daily',
        durationDays: 14,
        instructions: 'May cause drowsiness',
      },
      {
        medicineName: 'Fluticasone nasal spray',
        dosage: '50 mcg',
        frequency: 'Two sprays per nostril daily',
        durationDays: 30,
        instructions: 'Shake before use',
      },
    ],
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'ahmed',
    doctorName: 'Dr. Shahid Malik',
    diagnosis: 'Hypertension follow-up',
    notes: 'Continue current medication.',
    prescribedAt: '2026-11-05T16:45:00Z',
    items: [
      {
        medicineName: 'Amlodipine',
        dosage: '5 mg',
        frequency: 'Once daily',
        durationDays: 30,
        instructions: 'Take at night',
      },
    ],
  },
  {
    hospital: 'LHR-JINNAH-002',
    patient: 'hassan',
    doctorName: 'Dr. Ayesha Riaz',
    diagnosis: 'Community-acquired pneumonia',
    notes: 'Complete full antibiotic course.',
    prescribedAt: '2026-09-30T15:25:00Z',
    items: [
      {
        medicineName: 'Amoxicillin-clavulanate',
        dosage: '625 mg',
        frequency: 'Three times daily',
        durationDays: 7,
        instructions: 'Take with food',
      },
      {
        medicineName: 'Paracetamol',
        dosage: '500 mg',
        frequency: 'As needed',
        durationDays: 5,
        instructions: 'Max 4 g per day',
      },
    ],
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'fatima',
    doctorName: 'Dr. Farah Ali',
    diagnosis: 'Migraine with aura',
    notes: 'Keep a headache diary.',
    prescribedAt: '2026-11-09T09:55:00Z',
    items: [
      {
        medicineName: 'Propranolol',
        dosage: '40 mg',
        frequency: 'Twice daily',
        durationDays: 30,
        instructions: 'Do not stop abruptly',
      },
      {
        medicineName: 'Sumatriptan',
        dosage: '50 mg',
        frequency: 'At onset of migraine',
        durationDays: 10,
        instructions: 'Max two doses in 24 hours',
      },
    ],
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'bilal',
    doctorName: 'Dr. Farah Ali',
    diagnosis: 'Type 2 diabetes mellitus',
    notes: 'Lifestyle counselling provided.',
    prescribedAt: '2026-11-11T12:25:00Z',
    items: [
      {
        medicineName: 'Metformin',
        dosage: '500 mg',
        frequency: 'Twice daily',
        durationDays: 30,
        instructions: 'Take with meals',
      },
    ],
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    patient: 'hassan',
    doctorName: 'Dr. Imran Baig',
    diagnosis: 'Acute exacerbation of COPD',
    notes: 'Follow up with pulmonology.',
    prescribedAt: '2026-11-12T10:10:00Z',
    items: [
      {
        medicineName: 'Salbutamol inhaler',
        dosage: '100 mcg',
        frequency: 'Two puffs every 6 hours as needed',
        durationDays: 30,
        instructions: 'Rinse mouth after use',
      },
      {
        medicineName: 'Prednisolone',
        dosage: '30 mg',
        frequency: 'Once daily',
        durationDays: 5,
        instructions: 'Take in the morning with food',
      },
    ],
  },
];

const AUDIT_EVENTS = [
  {
    hospital: 'ISB-SHIFA-001',
    action: 'patient.registered',
    entityType: 'patient',
    details: { patientName: 'Ahmed Raza', phipId: 'seed' },
    createdAt: '2026-11-10T11:40:00Z',
  },
  {
    hospital: 'ISB-SHIFA-001',
    action: 'record.created',
    entityType: 'record',
    details: { patientName: 'Ahmed Raza', recordType: 'consultation' },
    createdAt: '2026-11-10T11:45:00Z',
  },
  {
    hospital: 'LHR-JINNAH-002',
    action: 'prescription.created',
    entityType: 'prescription',
    details: { patientName: 'Ahmed Raza', itemCount: 1 },
    createdAt: '2026-11-05T16:45:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    action: 'patient.registered',
    entityType: 'patient',
    details: { patientName: 'Bilal Khan' },
    createdAt: '2026-11-11T12:15:00Z',
  },
  {
    hospital: 'KHI-AGAKHAN-003',
    action: 'record.created',
    entityType: 'record',
    details: { patientName: 'Hassan Ali', recordType: 'admission' },
    createdAt: '2026-11-12T10:05:00Z',
  },
];

function hashNationalId(type, value) {
  const secret = process.env.PATIENT_ID_HMAC_SECRET;
  if (!secret) {
    throw new Error('PATIENT_ID_HMAC_SECRET is not configured');
  }

  return crypto
    .createHmac('sha256', secret)
    .update(`${type}:${value}`)
    .digest('hex');
}

function creatorLicenseForPatient(patientKey) {
  const registered = LINKS.find(
    (link) => link.patient === patientKey && link.relationType === 'registered'
  );
  if (registered) {
    return registered.hospital;
  }

  const first = LINKS.find((link) => link.patient === patientKey);
  return first ? first.hospital : null;
}

async function upsertHospital(client, hospital, passwordHash) {
  const { rows } = await client.query(
    `INSERT INTO hospitals
       (name, city, province, district, owner_name, license_number, password_hash, status, email, email_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'approved', $8, TRUE)
     ON CONFLICT (license_number) DO UPDATE SET
       name = EXCLUDED.name,
       city = EXCLUDED.city,
       province = EXCLUDED.province,
       district = EXCLUDED.district,
       owner_name = EXCLUDED.owner_name,
       password_hash = EXCLUDED.password_hash,
       status = 'approved',
       email = EXCLUDED.email,
       email_verified = TRUE,
       updated_at = NOW()
     RETURNING id`,
    [
      hospital.name,
      hospital.city,
      hospital.province,
      hospital.district,
      hospital.ownerName,
      hospital.licenseNumber,
      passwordHash,
      hospital.email,
    ]
  );

  return rows[0].id;
}

async function upsertPatient(client, patient, hospitalId) {
  const nationalIdHash = hashNationalId(patient.nationalIdType, patient.nationalId);

  const { rows } = await client.query(
    `INSERT INTO patients
       (national_id_type, national_id_hash, full_name, father_or_guardian,
        date_of_birth, gender, blood_group, phone, city, created_by_hospital_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (national_id_type, national_id_hash) DO UPDATE SET
       updated_at = NOW()
     RETURNING id, phip_id, full_name`,
    [
      patient.nationalIdType,
      nationalIdHash,
      patient.fullName,
      patient.fatherOrGuardian,
      patient.dateOfBirth,
      patient.gender,
      patient.bloodGroup,
      patient.phone,
      patient.city,
      hospitalId,
    ]
  );

  return rows[0];
}

async function upsertLink(client, link, hospitalId, patientId) {
  const { rows } = await client.query(
    `INSERT INTO hospital_patients
       (hospital_id, patient_id, local_mrn, relation_type, status, first_visit_at, last_visit_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (hospital_id, patient_id) DO UPDATE SET
       local_mrn = EXCLUDED.local_mrn,
       relation_type = EXCLUDED.relation_type,
       status = EXCLUDED.status,
       first_visit_at = EXCLUDED.first_visit_at,
       last_visit_at = EXCLUDED.last_visit_at
     RETURNING id`,
    [
      hospitalId,
      patientId,
      link.localMrn,
      link.relationType,
      link.status,
      link.firstVisitAt,
      link.lastVisitAt,
    ]
  );

  return rows[0].id;
}

async function ensureRecord(client, record, hospitalId, patient) {
  const existing = await client.query(
    `SELECT id
     FROM hospital_records
     WHERE hospital_id = $1
       AND patient_id = $2
       AND record_type = $3
       AND description IS NOT DISTINCT FROM $4
       AND deleted_at IS NULL
     LIMIT 1`,
    [hospitalId, patient.id, record.recordType, record.description]
  );

  if (existing.rows[0]) {
    return existing.rows[0].id;
  }

  const { rows } = await client.query(
    `INSERT INTO hospital_records
       (hospital_id, patient_id, patient_name, patient_identifier, record_type,
        description, status, details, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
     RETURNING id`,
    [
      hospitalId,
      patient.id,
      patient.full_name,
      patient.phip_id,
      record.recordType,
      record.description,
      record.status,
      JSON.stringify(record.details || {}),
      record.createdAt,
    ]
  );

  return rows[0].id;
}

async function ensurePrescription(client, prescription, hospitalId, patient) {
  const existing = await client.query(
    `SELECT id
     FROM prescriptions
     WHERE hospital_id = $1
       AND patient_id = $2
       AND doctor_name IS NOT DISTINCT FROM $3
       AND diagnosis IS NOT DISTINCT FROM $4
       AND deleted_at IS NULL
     LIMIT 1`,
    [hospitalId, patient.id, prescription.doctorName, prescription.diagnosis]
  );

  if (existing.rows[0]) {
    return false;
  }

  const { rows } = await client.query(
    `INSERT INTO prescriptions
       (patient_id, hospital_id, doctor_name, diagnosis, notes, prescribed_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      patient.id,
      hospitalId,
      prescription.doctorName,
      prescription.diagnosis,
      prescription.notes,
      prescription.prescribedAt,
    ]
  );

  const prescriptionId = rows[0].id;

  for (const item of prescription.items) {
    await client.query(
      `INSERT INTO prescription_items
         (prescription_id, medicine_name, dosage, frequency, duration_days, instructions)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        prescriptionId,
        item.medicineName,
        item.dosage,
        item.frequency,
        item.durationDays,
        item.instructions,
      ]
    );
  }

  return true;
}

async function ensureAuditEvent(client, event, hospitalId) {
  const existing = await client.query(
    `SELECT id
     FROM hospital_audit_logs
     WHERE hospital_id = $1
       AND action = $2
       AND (details->>'seedEvent') = $3
     LIMIT 1`,
    [hospitalId, event.action, `${event.action}:${event.createdAt}`]
  );

  if (existing.rows[0]) {
    return false;
  }

  await client.query(
    `INSERT INTO hospital_audit_logs
       (hospital_id, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, $3, NULL, $4, $5)`,
    [
      hospitalId,
      event.action,
      event.entityType,
      JSON.stringify({
        ...event.details,
        seedEvent: `${event.action}:${event.createdAt}`,
      }),
      event.createdAt,
    ]
  );

  return true;
}

async function main() {
  const passwordHash = await bcrypt.hash(requireDemoPassword(), SALT_ROUNDS);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const hospitalIds = new Map();
    for (const hospital of HOSPITALS) {
      const id = await upsertHospital(client, hospital, passwordHash);
      hospitalIds.set(hospital.licenseNumber, id);
    }

    const patients = new Map();
    for (const patient of PATIENTS) {
      const creatorLicense = creatorLicenseForPatient(patient.key);
      const creatorHospitalId = hospitalIds.get(creatorLicense);

      if (!creatorHospitalId) {
        throw new Error(`No hospital found for patient ${patient.key}`);
      }

      const row = await upsertPatient(client, patient, creatorHospitalId);
      patients.set(patient.key, row);
    }

    for (const link of LINKS) {
      const hospitalId = hospitalIds.get(link.hospital);
      const patient = patients.get(link.patient);

      if (!hospitalId || !patient) {
        throw new Error(`Cannot link ${link.patient} to ${link.hospital}`);
      }

      await upsertLink(client, link, hospitalId, patient.id);
    }

    let recordCount = 0;
    for (const record of RECORDS) {
      const hospitalId = hospitalIds.get(record.hospital);
      const patient = patients.get(record.patient);

      if (!hospitalId || !patient) {
        throw new Error(`Cannot create record for ${record.patient} at ${record.hospital}`);
      }

      await ensureRecord(client, record, hospitalId, patient);
      recordCount += 1;
    }

    let prescriptionCount = 0;
    for (const prescription of PRESCRIPTIONS) {
      const hospitalId = hospitalIds.get(prescription.hospital);
      const patient = patients.get(prescription.patient);

      if (!hospitalId || !patient) {
        throw new Error(
          `Cannot create prescription for ${prescription.patient} at ${prescription.hospital}`
        );
      }

      const created = await ensurePrescription(client, prescription, hospitalId, patient);
      if (created) {
        prescriptionCount += 1;
      }
    }

    let auditCount = 0;
    for (const event of AUDIT_EVENTS) {
      const hospitalId = hospitalIds.get(event.hospital);

      if (!hospitalId) {
        throw new Error(`Cannot create audit event for ${event.hospital}`);
      }

      const created = await ensureAuditEvent(client, event, hospitalId);
      if (created) {
        auditCount += 1;
      }
    }

    await client.query('COMMIT');

    console.log('Seed completed successfully.');
    console.log(`Hospitals: ${HOSPITALS.length}`);
    console.log(`Patients: ${PATIENTS.length}`);
    console.log(`Links: ${LINKS.length}`);
    console.log(`Records ensured: ${recordCount}`);
    console.log(`Prescriptions created this run: ${prescriptionCount}`);
    console.log(`Audit events created this run: ${auditCount}`);
    console.log('');
    console.log('Demo hospitals use the password supplied in DEMO_HOSPITAL_PASSWORD.');
    for (const hospital of HOSPITALS) {
      console.log(`  ${hospital.licenseNumber} -> ${hospital.name}`);
    }
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Rollback failed:', rollbackErr.message);
    }
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
