"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import {
  ApiError,
  registerPatient,
  type PatientRegisterInput,
} from "@/lib/api";

export default function PatientRegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const optional = (key: string) => text(key) || null;

    const payload: PatientRegisterInput = {
      national_consent: data.get("national_consent") === "on",
      national_id_type: text("national_id_type"),
      national_id: text("national_id"),
      full_name: text("full_name"),
      date_of_birth: text("date_of_birth"),
      father_or_guardian: optional("father_or_guardian"),
      gender: optional("gender"),
      blood_group: optional("blood_group"),
      phone: optional("phone"),
      city: optional("city"),
      local_mrn: optional("local_mrn"),
    };

    setError(null);
    setSubmitting(true);

    try {
      const result = await registerPatient(payload);
      router.push(`/dashboard/patients/${result.patient.id}`);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to register the patient. Please try again.",
      );
      setSubmitting(false);
    }
  };

  return (
    <DemoForm
      submitLabel="Register or link patient"
      cancelHref="/dashboard/patients"
      onSubmit={onSubmit}
      submitting={submitting}
    >
      <p className="rounded-md border border-green-15 bg-mint p-3 text-sm leading-6 text-green">
        If the national ID already exists in PHIP, this hospital will link to the
        existing patient record instead of creating a duplicate. The relationship
        is set automatically: registered for new patients and treating for linked
        patients.
      </p>

      <label className="flex items-start gap-3 text-sm">
        <input name="national_consent" type="checkbox" required className="mt-1" />
        <span>
          I confirm that the patient or their authorized representative consented to sharing
          their information with authorized PHIP hospitals for healthcare and treatment.
        </span>
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="national_id_type" label="National ID type">
          <select
            id="national_id_type"
            name="national_id_type"
            className={inputClass}
            defaultValue="CNIC"
          >
            <option value="CNIC">CNIC</option>
            <option value="B_FORM">B-Form</option>
            <option value="PASSPORT">Passport</option>
          </select>
        </FormField>

        <FormField id="national_id" label="National ID number">
          <input
            id="national_id"
            name="national_id"
            type="text"
            placeholder="e.g. 35202-1234567-1"
            className={inputClass}
          />
        </FormField>

        <FormField id="full_name" label="Full name">
          <input
            id="full_name"
            name="full_name"
            type="text"
            autoComplete="name"
            placeholder="Patient full name"
            className={inputClass}
          />
        </FormField>

        <FormField id="father_or_guardian" label="Father or guardian">
          <input
            id="father_or_guardian"
            name="father_or_guardian"
            type="text"
            placeholder="Father or guardian name"
            className={inputClass}
          />
        </FormField>

        <FormField id="date_of_birth" label="Date of birth">
          <input
            id="date_of_birth"
            name="date_of_birth"
            type="date"
            className={inputClass}
          />
        </FormField>

        <FormField id="gender" label="Gender">
          <select id="gender" name="gender" className={inputClass} defaultValue="">
            <option value="" disabled>
              Select gender
            </option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </FormField>

        <FormField id="blood_group" label="Blood group">
          <select id="blood_group" name="blood_group" className={inputClass} defaultValue="">
            <option value="" disabled>
              Select blood group
            </option>
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </FormField>

        <FormField id="phone" label="Phone">
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+92-300-1234567"
            className={inputClass}
          />
        </FormField>

        <FormField id="city" label="City">
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            placeholder="Patient city"
            className={inputClass}
          />
        </FormField>

        <FormField id="local_mrn" label="Local MRN">
          <input
            id="local_mrn"
            name="local_mrn"
            type="text"
            placeholder="This hospital's medical record number"
            className={inputClass}
          />
        </FormField>

      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </DemoForm>
  );
}
