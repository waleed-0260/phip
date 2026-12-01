"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  ApiError,
  isApprovalError,
  staffLogin,
  type HospitalApprovalCode,
} from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { formatRole } from "@/lib/format";
import { staffLoginSchema, type StaffLoginValues } from "@/lib/validators";
import ApprovalNotice from "./ApprovalNotice";
import FormField, { inputClass } from "./FormField";
import PasswordInput from "./PasswordInput";
import { buttonStyles } from "./ButtonLink";

const staffRoleOptions = ["admin", "doctor", "data_entry"] as const;

type ApprovalError = {
  code: HospitalApprovalCode;
  message: string;
  reason: string | null;
};

export default function StaffLoginForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<ApprovalError | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<StaffLoginValues>({
    resolver: zodResolver(staffLoginSchema),
    defaultValues: {
      role: "admin",
      hospital_name: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: StaffLoginValues) => {
    setFormError(null);
    setApprovalError(null);

    try {
      const auth = await staffLogin(values);
      saveAuth(auth);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      if (isApprovalError(error)) {
        setApprovalError({
          code: error.code,
          message: error.message,
          reason: error.rejectionReason ?? null,
        });
        return;
      }

      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to log in. Please try again.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {approvalError ? (
        <ApprovalNotice
          code={approvalError.code}
          message={approvalError.message}
          reason={approvalError.reason}
        />
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm font-semibold leading-6 text-green"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{formError}</p>
        </div>
      ) : null}

      <FormField id="role" label="Role" error={errors.role?.message}>
        <select
          id="role"
          className={inputClass}
          aria-invalid={Boolean(errors.role)}
          aria-describedby={errors.role ? "role-error" : undefined}
          {...registerField("role")}
        >
          {staffRoleOptions.map((role) => (
            <option key={role} value={role}>
              {formatRole(role)}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        id="hospital_name"
        label="Hospital name"
        error={errors.hospital_name?.message}
      >
        <input
          id="hospital_name"
          type="text"
          autoComplete="organization"
          placeholder="Enter your hospital name"
          className={inputClass}
          aria-invalid={Boolean(errors.hospital_name)}
          aria-describedby={
            errors.hospital_name ? "hospital_name-error" : undefined
          }
          {...registerField("hospital_name")}
        />
      </FormField>

      <FormField id="email" label="Staff email" error={errors.email?.message}>
        <input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="name@hospital.com"
          className={inputClass}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...registerField("email")}
        />
      </FormField>

      <FormField
        id="password"
        label="Password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...registerField("password")}
        />
      </FormField>

      <button
        type="submit"
        disabled={isSubmitting}
        className={buttonStyles(
          "solid",
          "w-full disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {isSubmitting ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            Logging in...
          </>
        ) : (
          "Staff login"
        )}
      </button>
    </form>
  );
}
