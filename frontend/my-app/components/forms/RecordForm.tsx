"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, createPatientRecord } from "@/lib/api";
import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import type { Patient } from "@/lib/types";

const RECORD_TYPES = [
  ["consultation", "Consultation"],
  ["laboratory", "Laboratory"],
  ["radiology", "Radiology"],
  ["vaccination", "Vaccination"],
  ["discharge_summary", "Discharge summary"],
  ["procedure", "Procedure"],
  ["other", "Other"],
] as const;

export default function RecordForm({ patient }: { patient?: Patient }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patient) return;
    setSaving(true);
    setError("");
    try {
      const formData = new FormData(event.currentTarget);
      const rawDetails = String(formData.get("details") || "").trim();
      const details: Record<string, unknown> = rawDetails ? JSON.parse(rawDetails) : {};
      if (!details || typeof details !== "object" || Array.isArray(details)) {
        throw new Error("Clinical details must be a JSON object.");
      }
      await createPatientRecord(patient.id, {
        record_type: String(formData.get("recordType") || ""),
        status: String(formData.get("status") || "active"),
        description: String(formData.get("description") || ""),
        details,
      });
      router.push(`/dashboard/patients/${patient.id}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message :
        e instanceof Error ? e.message : "Unable to save record.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DemoForm
      submitLabel="Create record"
      cancelHref={patient ? `/dashboard/patients/${patient.id}` : "/dashboard/records"}
      onSubmit={patient ? submit : undefined}
      submitting={saving}
    >
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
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
