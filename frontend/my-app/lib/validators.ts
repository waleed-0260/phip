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
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long"),
});

export const loginSchema = z.object({
  licenseNumber: required("License number"),
  password: z.string().min(1, "Password is required"),
});

export type RegisterValues = z.infer<typeof registerSchema>;
export type LoginValues = z.infer<typeof loginSchema>;
