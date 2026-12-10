import { z } from "zod";

const phone = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit mobile number");

const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((v) => !/^\d+$/.test(v), "Password cannot be only numbers");

const yearOfStudy = z
  .string()
  .refine((v) => v === "" || (Number(v) >= 1 && Number(v) <= 6), "Choose a year between 1 and 6");

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    first_name: z.string().trim().min(1, "First name is required").max(150),
    last_name: z.string().trim().max(150),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    roll_number: z.string().trim().max(20, "Roll number is too long"),
    phone,
    department: z.string().trim().max(60),
    year_of_study: yearOfStudy,
    password,
    password_confirm: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.password === d.password_confirm, { path: ["password_confirm"], message: "Passwords do not match" });
export type RegisterInput = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(150),
  last_name: z.string().trim().max(150),
  phone,
  department: z.string().trim().max(60),
  year_of_study: yearOfStudy,
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    old_password: z.string().min(1, "Enter your current password"),
    new_password: password,
    confirm: z.string().min(1, "Please confirm the new password"),
  })
  .refine((d) => d.new_password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
