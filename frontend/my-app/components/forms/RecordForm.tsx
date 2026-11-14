import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import type { DemoPatient } from "@/lib/demo-data";

const RECORD_TYPES = [
  ["consultation", "Consultation"],
  ["laboratory", "Laboratory"],
  ["radiology", "Radiology"],
  ["vaccination", "Vaccination"],
  ["discharge_summary", "Discharge summary"],
  ["procedure", "Procedure"],
  ["other", "Other"],
] as const;

export default function RecordForm({ patient }: { patient?: DemoPatient }) {
  return (
    <DemoForm
      submitLabel="Create record"
      cancelHref={patient ? `/dashboard/patients/${patient.id}` : "/dashboard/records"}
    >
      {patient ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-green-15 bg-mint p-4">
          <div>
            <p className="text-sm font-semibold text-green">{patient.fullName}</p>
            <p className="mt-1 text-xs text-green-70">
              {patient.phipId} · {patient.localMrn}
            </p>
          </div>
          <span className="text-xs font-semibold text-green">Patient-linked record</span>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="patient_name" label="Patient name">
            <input
              id="patient_name"
              name="patientName"
              type="text"
              placeholder="Name used on this hospital record"
              className={inputClass}
            />
          </FormField>

          <FormField id="patient_identifier" label="Patient identifier">
            <input
              id="patient_identifier"
              name="patientIdentifier"
              type="text"
              placeholder="PHIP ID, local MRN, or other identifier"
              className={inputClass}
            />
          </FormField>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="record_type" label="Record type">
          <select
            id="record_type"
            name="recordType"
            className={inputClass}
            defaultValue="consultation"
          >
            {RECORD_TYPES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="record_status" label="Status">
          <select
            id="record_status"
            name="status"
            className={inputClass}
            defaultValue="active"
          >
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="archived">Archived</option>
          </select>
        </FormField>
      </div>

      <FormField id="description" label="Summary">
        <textarea
          id="description"
          name="description"
          rows={5}
          placeholder="Clinical summary, findings, treatment, or follow-up instructions"
          className={inputClass}
        />
      </FormField>

      {patient ? (
        <FormField id="details" label="Additional clinical details (JSON, optional)">
          <textarea
            id="details"
            name="details"
            rows={4}
            placeholder={'{\n  "diagnosis": "Essential hypertension",\n  "vitals": { "bp": "138/88" }\n}'}
            className={`${inputClass} font-mono`}
          />
        </FormField>
      ) : null}
    </DemoForm>
  );
}
