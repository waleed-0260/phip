"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FormField, { inputClass } from "@/components/FormField";
import DemoForm from "@/components/dashboard/DemoForm";
import { ApiError, updateProfile, type Hospital } from "@/lib/api";

export default function ProfileForm({ hospital }: { hospital: Hospital }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    setError(null);
    setSuccess(false);
    setSubmitting(true);

    try {
      await updateProfile({
        name: String(data.get("name") ?? ""),
        ownerName: String(data.get("ownerName") ?? ""),
        city: String(data.get("city") ?? ""),
        province: String(data.get("province") ?? ""),
        district: String(data.get("district") ?? ""),
      });
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to update the profile. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DemoForm
      submitLabel="Save profile"
      cancelHref="/dashboard/profile"
      onSubmit={onSubmit}
      submitting={submitting}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField id="name" label="Hospital name">
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="organization"
              defaultValue={hospital.name}
              className={inputClass}
            />
          </FormField>
        </div>

        <FormField id="owner_name" label="Owner or administrator">
          <input
            id="owner_name"
            name="ownerName"
            type="text"
            autoComplete="name"
            defaultValue={hospital.owner_name}
            className={inputClass}
          />
        </FormField>

        <FormField id="city" label="City">
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            defaultValue={hospital.city}
            className={inputClass}
          />
        </FormField>

        <FormField id="province" label="Province">
          <input
            id="province"
            name="province"
            type="text"
            autoComplete="address-level1"
            defaultValue={hospital.province}
            className={inputClass}
          />
        </FormField>

        <FormField id="district" label="District">
          <input
            id="district"
            name="district"
            type="text"
            autoComplete="address-level2"
            defaultValue={hospital.district}
            className={inputClass}
          />
        </FormField>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="text-sm font-semibold text-green">
          Profile updated.
        </p>
      ) : null}
    </DemoForm>
  );
}
