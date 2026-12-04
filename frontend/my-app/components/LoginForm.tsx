"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  ApiError,
  isApprovalError,
  login,
  type HospitalApprovalCode,
} from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { loginSchema, type LoginValues } from "@/lib/validators";
import ApprovalNotice from "./ApprovalNotice";
import FormField, { inputClass } from "./FormField";
import PasswordInput from "./PasswordInput";
import { buttonStyles } from "./ButtonLink";

type ApprovalError = {
  code: HospitalApprovalCode;
  message: string;
  reason: string | null;
};

export default function LoginForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<ApprovalError | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      licenseNumber: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    setApprovalError(null);

    try {
      const auth = await login(values);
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

      <FormField
        id="licenseNumber"
        label="License number"
        error={errors.licenseNumber?.message}
      >
        <input
          id="licenseNumber"
          type="text"
          autoComplete="username"
          placeholder="Enter your hospital license number"
          className={inputClass}
          aria-invalid={Boolean(errors.licenseNumber)}
          aria-describedby={
            errors.licenseNumber ? "licenseNumber-error" : undefined
          }
          {...registerField("licenseNumber")}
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

      <div className="text-right">
        <Link
          href="/hospital/forgot-password"
          className="text-sm font-semibold text-green underline underline-offset-4 transition-colors duration-200 ease-out hover:text-green-70"
        >
          Forgot password?
        </Link>
      </div>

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
          "Login"
        )}
      </button>
    </form>
  );
}
