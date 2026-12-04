"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, forgotHospitalPassword } from "@/lib/api";
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/lib/validators";
import FormField, { inputClass } from "./FormField";
import ButtonLink, { buttonStyles } from "./ButtonLink";

export default function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      licenseNumber: "",
      email: "",
    },
  });

  const onSubmit = async (values: ForgotPasswordValues) => {
    setFormError(null);

    try {
      const result = await forgotHospitalPassword(values);
      setSuccessMessage(result.message);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setFormError("Too many attempts. Please try again later.");
        return;
      }

      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to send the reset link. Please try again.",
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
            <p className="font-semibold">Check your email</p>
            <p className="mt-1">{successMessage}</p>
          </div>
        </div>

        <ButtonLink href="/login" variant="solid" className="w-full">
          Back to login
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

      <FormField id="email" label="Registered email" error={errors.email?.message}>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="admin@hospital.example"
          className={inputClass}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...registerField("email")}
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
            Sending reset link...
          </>
        ) : (
          "Send reset link"
        )}
      </button>
    </form>
  );
}
