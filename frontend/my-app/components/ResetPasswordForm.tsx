"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  ApiError,
  resetHospitalPassword,
  validateHospitalResetToken,
} from "@/lib/api";
import { resetPasswordSchema, type ResetPasswordValues } from "@/lib/validators";
import FormField from "./FormField";
import PasswordInput from "./PasswordInput";
import ButtonLink, { buttonStyles } from "./ButtonLink";

type TokenStatus = "checking" | "valid" | "invalid";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get("token") ?? "");
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>(
    token ? "checking" : "invalid",
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (searchParams.get("token")) {
      router.replace("/hospital/reset-password");
    }
  }, [router, searchParams]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let active = true;

    validateHospitalResetToken(token)
      .then(() => {
        if (active) {
          setTokenStatus("valid");
        }
      })
      .catch(() => {
        if (active) {
          setTokenStatus("invalid");
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!successMessage) {
      return;
    }

    const timer = window.setTimeout(() => {
      router.push("/login");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [router, successMessage]);

  const onSubmit = async (values: ResetPasswordValues) => {
    setFormError(null);

    try {
      const result = await resetHospitalPassword({
        token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      setSuccessMessage(result.message);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setFormError("Too many attempts. Please try again later.");
        return;
      }

      if (
        error instanceof ApiError &&
        error.status === 400 &&
        error.message.toLowerCase().includes("invalid or has expired")
      ) {
        setTokenStatus("invalid");
        return;
      }

      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to reset your password. Please try again.",
      );
    }
  };

  if (successMessage) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm leading-6 text-green"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Password reset successful</p>
            <p className="mt-1">{successMessage}</p>
            <p className="mt-1">Redirecting you to the login page...</p>
          </div>
        </div>

        <ButtonLink href="/login" variant="solid" className="w-full">
          Go to login
        </ButtonLink>
      </div>
    );
  }

  if (tokenStatus === "checking") {
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-md border border-green-15 bg-mint p-3 text-sm font-semibold text-green"
      >
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        Checking your reset link...
      </div>
    );
  }

  if (tokenStatus === "invalid") {
    return (
      <div className="space-y-5">
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm leading-6 text-green"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">This reset link is invalid or has expired.</p>
            <p className="mt-1">Request a new password reset link to continue.</p>
          </div>
        </div>

        <ButtonLink
          href="/hospital/forgot-password"
          variant="solid"
          className="w-full"
        >
          Request a new link
        </ButtonLink>
      </div>
    );
  }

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

      <FormField
        id="newPassword"
        label="New password"
        error={errors.newPassword?.message}
      >
        <PasswordInput
          id="newPassword"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          aria-invalid={Boolean(errors.newPassword)}
          aria-describedby={
            errors.newPassword ? "newPassword-error" : undefined
          }
          {...registerField("newPassword")}
        />
      </FormField>

      <FormField
        id="confirmPassword"
        label="Confirm new password"
        error={errors.confirmPassword?.message}
      >
        <PasswordInput
          id="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={
            errors.confirmPassword ? "confirmPassword-error" : undefined
          }
          {...registerField("confirmPassword")}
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
            Resetting password...
          </>
        ) : (
          "Reset password"
        )}
      </button>
    </form>
  );
}
