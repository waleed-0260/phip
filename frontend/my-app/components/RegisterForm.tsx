"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import {
  ApiError,
  register,
  sendHospitalVerificationCode,
  verifyHospitalVerificationCode,
  type RegisterResponse,
} from "@/lib/api";
import { registerSchema, type RegisterValues } from "@/lib/validators";
import FormField, { inputClass } from "./FormField";
import PasswordInput from "./PasswordInput";
import ButtonLink, { buttonStyles } from "./ButtonLink";

export default function RegisterForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [registration, setRegistration] = useState<RegisterResponse | null>(null);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const {
    register: registerField,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      city: "",
      province: "",
      district: "",
      ownerName: "",
      licenseNumber: "",
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (resendSeconds <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const resetVerification = () => {
    setEmailVerificationToken(null);
    setEmailSent(false);
    setEmailCode("");
    setResendSeconds(0);
    setVerificationMessage(null);
  };

  const errorMessage = (error: unknown, fallback: string) =>
    error instanceof ApiError ? error.message : fallback;

  const handleSendCode = async () => {
    setFormError(null);
    setVerificationMessage(null);
    setSendingCode(true);

    try {
      const result = await sendHospitalVerificationCode(getValues("email").trim());
      setEmailSent(true);
      setEmailVerificationToken(null);
      setEmailCode("");
      setResendSeconds(60);
      setVerificationMessage(
        `${result.message} The code expires in ${Math.floor(result.expiresInSeconds / 60)} minutes.`,
      );
    } catch (error) {
      setFormError(errorMessage(error, "Unable to send the verification code."));
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    setFormError(null);
    setVerificationMessage(null);
    setVerifyingCode(true);

    try {
      const result = await verifyHospitalVerificationCode(
        getValues("email").trim(),
        emailCode.trim(),
      );
      setEmailVerificationToken(result.emailVerificationToken);
      setResendSeconds(0);
      setVerificationMessage("Email verified. You can now create your account.");
    } catch (error) {
      setEmailVerificationToken(null);
      setFormError(errorMessage(error, "Unable to verify the code."));
    } finally {
      setVerifyingCode(false);
    }
  };

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);

    if (!emailVerificationToken) {
      setFormError("Verify your email before creating your account.");
      return;
    }

    try {
      const result = await register({ ...values, emailVerificationToken });
      setRegistration(result);
    } catch (error) {
      setFormError(
        errorMessage(error, "Unable to create your account. Please try again."),
      );
    }
  };

  if (registration) {
    return (
      <div className="space-y-5">
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm leading-6 text-green"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Registration submitted</p>
            <p className="mt-1">{registration.message}</p>
          </div>
        </div>

        <dl className="rounded-md border border-green-15 bg-white p-4 text-sm">
          <div className="flex justify-between gap-4 py-1">
            <dt className="text-green-70">Hospital</dt>
            <dd className="text-right font-semibold text-green">
              {registration.hospital.name}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-1">
            <dt className="text-green-70">License number</dt>
            <dd className="text-right font-mono text-green">
              {registration.hospital.license_number}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-1">
            <dt className="text-green-70">Status</dt>
            <dd className="text-right font-semibold text-green">
              Pending approval
            </dd>
          </div>
        </dl>

        <p className="text-sm leading-6 text-green-70">
          A platform administrator will review your registration. You will be
          able to log in once your hospital is approved.
        </p>

        <ButtonLink href="/login" variant="solid" className="w-full">
          Go to login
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

      {verificationMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-green bg-mint p-3 text-sm font-semibold leading-6 text-green"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{verificationMessage}</p>
        </div>
      ) : null}

      <FormField id="name" label="Hospital name" error={errors.name?.message}>
        <input
          id="name"
          type="text"
          autoComplete="organization"
          placeholder="e.g. Pakistan Institute of Medical Sciences"
          className={inputClass}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          {...registerField("name")}
        />
      </FormField>

      <FormField
        id="ownerName"
        label="Owner name"
        error={errors.ownerName?.message}
      >
        <input
          id="ownerName"
          type="text"
          autoComplete="name"
          placeholder="Full name of the owner or administrator"
          className={inputClass}
          aria-invalid={Boolean(errors.ownerName)}
          aria-describedby={errors.ownerName ? "ownerName-error" : undefined}
          {...registerField("ownerName")}
        />
      </FormField>

      <FormField
        id="licenseNumber"
        label="License number"
        error={errors.licenseNumber?.message}
      >
        <input
          id="licenseNumber"
          type="text"
          autoComplete="off"
          placeholder="Enter your hospital license number"
          className={inputClass}
          aria-invalid={Boolean(errors.licenseNumber)}
          aria-describedby={
            errors.licenseNumber ? "licenseNumber-error" : undefined
          }
          {...registerField("licenseNumber")}
        />
      </FormField>

      <FormField id="email" label="Email address" error={errors.email?.message}>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="admin@hospital.example"
          className={inputClass}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...registerField("email", {
            onChange: resetVerification,
          })}
        />
      </FormField>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <button
          type="button"
          onClick={handleSendCode}
          disabled={sendingCode || resendSeconds > 0}
          className={buttonStyles(
            "outline",
            "disabled:cursor-not-allowed disabled:opacity-60",
          )}
        >
          {sendingCode ? (
            <>
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              Sending code...
            </>
          ) : resendSeconds > 0 ? (
            `Resend in ${resendSeconds}s`
          ) : emailSent ? (
            "Resend code"
          ) : (
            "Get code"
          )}
        </button>

        {emailSent ? (
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <input
              id="emailCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              value={emailCode}
              onChange={(event) =>
                setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className={inputClass}
              aria-label="Verification code"
            />
            <button
              type="button"
              onClick={handleVerifyCode}
              disabled={verifyingCode || Boolean(emailVerificationToken) || emailCode.length !== 6}
              className={buttonStyles(
                "outline",
                "disabled:cursor-not-allowed disabled:opacity-60",
              )}
            >
              {verifyingCode ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : emailVerificationToken ? (
                "Verified"
              ) : (
                "Verify"
              )}
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="province"
          label="Province"
          error={errors.province?.message}
        >
          <input
            id="province"
            type="text"
            autoComplete="address-level1"
            placeholder="e.g. Punjab"
            className={inputClass}
            aria-invalid={Boolean(errors.province)}
            aria-describedby={errors.province ? "province-error" : undefined}
            {...registerField("province")}
          />
        </FormField>

        <FormField id="city" label="City" error={errors.city?.message}>
          <input
            id="city"
            type="text"
            autoComplete="address-level2"
            placeholder="e.g. Lahore"
            className={inputClass}
            aria-invalid={Boolean(errors.city)}
            aria-describedby={errors.city ? "city-error" : undefined}
            {...registerField("city")}
          />
        </FormField>
      </div>

      <FormField id="district" label="District" error={errors.district?.message}>
        <input
          id="district"
          type="text"
          autoComplete="address-level2"
          placeholder="e.g. Lahore District"
          className={inputClass}
          aria-invalid={Boolean(errors.district)}
          aria-describedby={errors.district ? "district-error" : undefined}
          {...registerField("district")}
        />
      </FormField>

      <FormField
        id="password"
        label="Password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...registerField("password")}
        />
      </FormField>

      <button
        type="submit"
        disabled={isSubmitting || !emailVerificationToken || sendingCode || verifyingCode}
        className={buttonStyles(
          "solid",
          "w-full disabled:cursor-not-allowed disabled:opacity-60",
        )}
      >
        {isSubmitting ? (
          <>
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            Creating account...
          </>
        ) : emailVerificationToken ? (
          "Create account"
        ) : (
          "Verify email to create account"
        )}
      </button>
    </form>
  );
}
