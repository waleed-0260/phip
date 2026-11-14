"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError, register } from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { registerSchema, type RegisterValues } from "@/lib/validators";
import FormField, { inputClass } from "./FormField";
import PasswordInput from "./PasswordInput";
import { buttonStyles } from "./ButtonLink";

export default function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      city: "",
      province: "",
      district: "",
      ownerName: "",
      licenseNumber: "",
      password: "",
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);

    try {
      const auth = await register(values);
      saveAuth(auth);
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to create your account. Please try again.",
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
        disabled={isSubmitting}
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
        ) : (
          "Create account"
        )}
      </button>
    </form>
  );
}
