"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import {
  ApiError,
  createPrescription,
  type PrescriptionItemInput,
} from "@/lib/api";
import type { MedicalRecord, Patient } from "@/lib/types";

export default function PrescriptionForm({
  patient,
  records,
}: {
  patient: Patient;
  records: MedicalRecord[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();

    const itemRows: Record<number, Record<string, string>> = {};
    for (const [key, value] of data.entries()) {
      const match = key.match(/^items\[(\d+)\]\[(\w+)\]$/);
      if (!match) {
        continue;
      }
      const index = Number(match[1]);
      itemRows[index] = itemRows[index] ?? {};
      itemRows[index][match[2]] = String(value).trim();
    }

    const items: PrescriptionItemInput[] = Object.values(itemRows)
      .filter((row) => row.medicine_name)
      .map((row) => ({
        medicine_name: row.medicine_name,
        dosage: row.dosage || null,
        frequency: row.frequency || null,
        duration_days: row.duration_days ? Number(row.duration_days) : null,
        instructions: row.instructions || null,
      }));

    if (items.length === 0) {
      setError("Add at least one medicine to this prescription.");
      return;
    }

    const recordId = text("record_id");
    const payload = {
      items,
      doctor_name: text("doctor_name") || null,
      diagnosis: text("diagnosis") || null,
      notes: text("notes") || null,
      ...(recordId ? { record_id: Number(recordId) } : {}),
    };

    setError(null);
    setSubmitting(true);

    try {
      const result = await createPrescription(patient.id, payload);
      router.push(`/dashboard/prescriptions/${result.prescription.id}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to create the prescription. Please try again.",
      );
      setSubmitting(false);
    }
  };

  return (
    <DemoForm
      submitLabel="Create prescription"
      cancelHref={`/dashboard/patients/${patient.id}`}
      onSubmit={onSubmit}
      submitting={submitting}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-green-15 bg-mint p-4">
        <div>
          <p className="text-sm font-semibold text-green">{patient.fullName}</p>
          <p className="mt-1 text-xs text-green-70">
            {patient.phipId} · {patient.localMrn}
          </p>
        </div>
        <span className="text-xs font-semibold text-green">Shared prescription</span>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="doctor_name" label="Prescribing doctor">
          <input
            id="doctor_name"
            name="doctor_name"
            type="text"
            placeholder="Doctor name"
            className={inputClass}
          />
        </FormField>

        <FormField id="record_id" label="Linked record (optional)">
          <select id="record_id" name="record_id" className={inputClass} defaultValue="">
            <option value="">No linked record</option>
            {records.map((record) => (
              <option key={record.id} value={record.id}>
                {record.recordType.replace(/_/g, " ")} · {record.createdAt.slice(0, 10)}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField id="diagnosis" label="Diagnosis">
        <input
          id="diagnosis"
          name="diagnosis"
          type="text"
          placeholder="Primary diagnosis"
          className={inputClass}
        />
      </FormField>

      <FormField id="notes" label="Notes">
        <textarea
          id="notes"
          name="notes"
          rows={3}
          placeholder="Counselling, follow-up, or special instructions"
          className={inputClass}
        />
      </FormField>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-heading text-lg font-semibold text-green">Medicines</h3>
          <span className="text-xs text-green-70">
            Enter at least one medicine
          </span>
        </div>

        {[1, 2].map((itemNumber) => (
          <fieldset
            key={itemNumber}
            className="rounded-md border border-green-15 p-4 sm:p-5"
          >
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-green-70">
              Medicine {itemNumber}
            </legend>

            <div className="mt-3 grid gap-5 sm:grid-cols-2">
              <FormField
                id={`medicine_name_${itemNumber}`}
                label="Medicine name"
              >
                <input
                  id={`medicine_name_${itemNumber}`}
                  name={`items[${itemNumber - 1}][medicine_name]`}
                  type="text"
                  placeholder="e.g. Amlodipine"
                  className={inputClass}
                />
              </FormField>

              <FormField id={`dosage_${itemNumber}`} label="Dosage">
                <input
                  id={`dosage_${itemNumber}`}
                  name={`items[${itemNumber - 1}][dosage]`}
                  type="text"
                  placeholder="e.g. 5 mg"
                  className={inputClass}
                />
              </FormField>

              <FormField id={`frequency_${itemNumber}`} label="Frequency">
                <input
                  id={`frequency_${itemNumber}`}
                  name={`items[${itemNumber - 1}][frequency]`}
                  type="text"
                  placeholder="e.g. Once daily"
                  className={inputClass}
                />
              </FormField>

              <FormField id={`duration_days_${itemNumber}`} label="Duration (days)">
                <input
                  id={`duration_days_${itemNumber}`}
                  name={`items[${itemNumber - 1}][duration_days]`}
                  type="number"
                  min={1}
                  placeholder="e.g. 30"
                  className={inputClass}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  id={`instructions_${itemNumber}`}
                  label="Instructions"
                >
                  <input
                    id={`instructions_${itemNumber}`}
                    name={`items[${itemNumber - 1}][instructions]`}
                    type="text"
                    placeholder="e.g. Take at night after food"
                    className={inputClass}
                  />
                </FormField>
              </div>
            </div>
          </fieldset>
        ))}
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </DemoForm>
  );
}
