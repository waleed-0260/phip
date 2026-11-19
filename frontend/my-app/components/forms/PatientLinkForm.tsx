"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import {
  ApiError,
  updatePatientLink,
  type PatientLinkInput,
} from "@/lib/api";
import type { Patient } from "@/lib/types";

export default function PatientLinkForm({ patient }: { patient: Patient }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();

    const payload: PatientLinkInput = {
      local_mrn: text("local_mrn") || null,
      status: (text("status") || "active") as PatientLinkInput["status"],
      last_visit_at: text("last_visit_at") || null,
    };

    setError(null);
    setSuccess(false);
    setSubmitting(true);

    try {
      await updatePatientLink(patient.id, payload);
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to update the hospital link. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DemoForm
      submitLabel="Update hospital link"
      cancelHref={`/dashboard/patients/${patient.id}`}
      onSubmit={onSubmit}
      submitting={submitting}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="local_mrn" label="Local MRN">
          <input
            id="local_mrn"
            name="local_mrn"
            type="text"
            defaultValue={patient.localMrn}
            className={inputClass}
          />
        </FormField>

        <FormField id="status" label="Hospital status">
          <select
            id="status"
            name="status"
            className={inputClass}
            defaultValue={patient.status === "revoked" ? "active" : patient.status}
          >
            <option value="active">Active</option>
            <option value="discharged">Discharged</option>
          </select>
        </FormField>

        <FormField id="last_visit_at" label="Last visit">
          <input
            id="last_visit_at"
            name="last_visit_at"
            type="datetime-local"
            defaultValue={patient.lastVisitAt ? patient.lastVisitAt.slice(0, 16) : ""}
            className={inputClass}
          />
        </FormField>

        <FormField id="relation_type" label="Relationship">
          <input
            id="relation_type"
            type="text"
            value={patient.relationType}
            readOnly
            className={`${inputClass} opacity-70`}
          />
        </FormField>
      </div>

      <p className="text-xs leading-5 text-green-70">
        This form updates only the link between this hospital and the shared
        patient identity.
      </p>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="text-sm font-semibold text-green">
          Hospital link updated.
        </p>
      ) : null}
    </DemoForm>
  );
}
