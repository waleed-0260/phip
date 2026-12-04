import { z } from "zod";

const required = (label: string) =>
  z.string().trim().min(1, `${label} is required`);

export const registerSchema = z.object({
  name: required("Hospital name"),
  city: required("City"),
  province: required("Province"),
  district: required("District"),
  ownerName: required("Owner name"),
  licenseNumber: required("License number"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long"),
});

export const loginSchema = z.object({
  licenseNumber: required("License number"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  licenseNumber: required("License number"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
});

export const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters long")
      .max(128, "Password must be at most 128 characters"),
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const staffRoles = ["admin", "doctor", "data_entry"] as const;

export const staffLoginSchema = z.object({
  role: z.enum(staffRoles),
  hospital_name: required("Hospital name"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const createStaffSchema = z.object({
  name: required("Full name"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
  role: z.enum(staffRoles),
});

export type RegisterValues = z.infer<typeof registerSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type StaffLoginValues = z.infer<typeof staffLoginSchema>;
export type CreateStaffValues = z.infer<typeof createStaffSchema>;
