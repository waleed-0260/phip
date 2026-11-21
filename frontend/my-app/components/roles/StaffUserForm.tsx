"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError, createStaffUser } from "@/lib/api";
import { formatRole } from "@/lib/format";
import {
  createStaffSchema,
  type CreateStaffValues,
} from "@/lib/validators";
import FormField, { inputClass } from "@/components/FormField";
import PasswordInput from "@/components/PasswordInput";
import { buttonStyles } from "@/components/ButtonLink";
import type { Role } from "@/lib/types";

export default function StaffUserForm({ roles }: { roles: Role[] }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "doctor",
    },
  });

  const onSubmit = async (values: CreateStaffValues) => {
    setFormError(null);
    try {
      await createStaffUser(values);
      router.push("/dashboard/roles");
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to add this staff member. Please try again.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm font-semibold leading-6 text-green"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{formError}</p>
        </div>
      ) : null}

      <FormField id="name" label="Full name" error={errors.name?.message}>
        <input
          id="name"
          type="text"
          autoComplete="name"
          placeholder="Enter staff full name"
          className={inputClass}
          aria-invalid={Boolean(errors.name)}
          {...registerField("name")}
        />
      </FormField>

      <FormField id="email" label="Staff email" error={errors.email?.message}>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="name@hospital.com"
          className={inputClass}
          aria-invalid={Boolean(errors.email)}
          {...registerField("email")}
        />
      </FormField>

      <FormField
        id="password"
        label="Temporary password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          aria-invalid={Boolean(errors.password)}
          {...registerField("password")}
        />
      </FormField>

      <FormField id="role" label="Role" error={errors.role?.message}>
        <select
          id="role"
          className={inputClass}
          aria-invalid={Boolean(errors.role)}
          {...registerField("role")}
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {formatRole(role)}
            </option>
          ))}
        </select>
      </FormField>

      <button
        type="submit"
        disabled={isSubmitting}
        className={buttonStyles(
          "solid",
          "disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {isSubmitting ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            Saving...
          </>
        ) : (
          "Add staff member"
        )}
      </button>
    </form>
  );
}
