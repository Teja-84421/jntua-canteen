import { z } from "zod";

import { toISODate } from "../utils/format";

export const checkoutSchema = z.object({
  pickup_slot: z.string().min(1, "Please choose a pickup slot"),
  notes: z.string().max(255, "Notes can be at most 255 characters"),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const foodSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  category: z.string().min(1, "Choose a category"),
  description: z.string().max(2000),
  price: z
    .string()
    .min(1, "Price is required")
    .refine((v) => Number(v) > 0, "Price must be greater than 0")
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Use at most 2 decimal places"),
  preparation_minutes: z.string().refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, "Enter minutes (1 or more)"),
  is_vegetarian: z.boolean(),
  is_active: z.boolean(),
  initial_stock: z.string().refine((v) => v === "" || (Number.isInteger(Number(v)) && Number(v) >= 0), "Enter 0 or more"),
});
export type FoodFormInput = z.infer<typeof foodSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  description: z.string().max(255),
});
export type CategoryFormInput = z.infer<typeof categorySchema>;

export const stockAdjustSchema = z.object({
  change: z
    .string()
    .refine((v) => Number.isInteger(Number(v)) && v.trim() !== "", "Enter a whole number")
    .refine((v) => Number(v) !== 0, "Change cannot be 0"),
  reason: z.string().trim().min(1, "Give a short reason").max(120),
});
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;

export const slotSchema = z
  .object({
    date: z.string().min(1, "Choose a date"),
    start_time: z.string().min(1, "Start time is required"),
    end_time: z.string().min(1, "End time is required"),
    capacity: z.string().refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, "Capacity must be 1 or more"),
  })
  .refine((d) => d.date >= toISODate(new Date()), { path: ["date"], message: "Date cannot be in the past" })
  .refine((d) => !d.start_time || !d.end_time || d.end_time > d.start_time, { path: ["end_time"], message: "End must be after start" });
export type SlotFormInput = z.infer<typeof slotSchema>;

export const staffSchema = z
  .object({
    first_name: z.string().trim().min(1, "First name is required"),
    last_name: z.string().trim(),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    role: z.enum(["CANTEEN_ADMIN", "SUPER_ADMIN"]),
    password: z.string().min(8, "Use at least 8 characters"),
    password_confirm: z.string().min(1, "Please confirm the password"),
  })
  .refine((d) => d.password === d.password_confirm, { path: ["password_confirm"], message: "Passwords do not match" });
export type StaffFormInput = z.infer<typeof staffSchema>;

export const announcementSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  message: z.string().trim().min(1, "Message is required").max(1000),
});
export type AnnouncementFormInput = z.infer<typeof announcementSchema>;
