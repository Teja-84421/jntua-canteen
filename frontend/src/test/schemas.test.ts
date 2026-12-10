import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "../schemas/auth";
import { checkoutSchema, foodSchema, slotSchema, stockAdjustSchema } from "../schemas/forms";

const validRegister = { first_name: "Asha", last_name: "", email: "a@b.com", roll_number: "", phone: "", department: "", year_of_study: "", password: "Str0ng!Pass", password_confirm: "Str0ng!Pass" };
const firstMessage = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("auth schemas", () => {
  it("login requires a valid email and a password", () => {
    expect(loginSchema.safeParse({ email: "x", password: "p" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "p" }).success).toBe(true);
  });
  it("register accepts a valid student", () => expect(registerSchema.safeParse(validRegister).success).toBe(true));
  it("register rejects mismatched / numeric / short passwords", () => {
    expect(firstMessage(registerSchema.safeParse({ ...validRegister, password_confirm: "different" }))).toBe("Passwords do not match");
    expect(registerSchema.safeParse({ ...validRegister, password: "12345678", password_confirm: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, password: "abc", password_confirm: "abc" }).success).toBe(false);
  });
  it("register validates Indian mobile numbers and year", () => {
    expect(registerSchema.safeParse({ ...validRegister, phone: "12345" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, phone: "9876543210" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...validRegister, year_of_study: "9" }).success).toBe(false);
  });
});

describe("form schemas", () => {
  it("checkout requires a pickup slot", () => {
    expect(firstMessage(checkoutSchema.safeParse({ pickup_slot: "", notes: "" }))).toBe("Please choose a pickup slot");
    expect(checkoutSchema.safeParse({ pickup_slot: "5", notes: "" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ pickup_slot: "5", notes: "x".repeat(256) }).success).toBe(false);
  });
  const food = { name: "Vada", category: "1", description: "", price: "15.50", preparation_minutes: "5", is_vegetarian: true, is_active: true, initial_stock: "10" };
  it("food rejects zero/negative/over-precise prices", () => {
    expect(foodSchema.safeParse(food).success).toBe(true);
    expect(foodSchema.safeParse({ ...food, price: "0" }).success).toBe(false);
    expect(foodSchema.safeParse({ ...food, price: "-5" }).success).toBe(false);
    expect(foodSchema.safeParse({ ...food, price: "1.234" }).success).toBe(false);
    expect(foodSchema.safeParse({ ...food, initial_stock: "-1" }).success).toBe(false);
  });
  it("stock adjustment needs a non-zero whole number", () => {
    expect(stockAdjustSchema.safeParse({ change: "-3", reason: "spoiled" }).success).toBe(true);
    expect(stockAdjustSchema.safeParse({ change: "0", reason: "x" }).success).toBe(false);
    expect(stockAdjustSchema.safeParse({ change: "1.5", reason: "x" }).success).toBe(false);
    expect(stockAdjustSchema.safeParse({ change: "", reason: "x" }).success).toBe(false);
  });
  it("slot end must be after start and date not in the past", () => {
    expect(slotSchema.safeParse({ date: "2099-01-01", start_time: "10:00", end_time: "10:30", capacity: "5" }).success).toBe(true);
    expect(slotSchema.safeParse({ date: "2099-01-01", start_time: "11:00", end_time: "10:30", capacity: "5" }).success).toBe(false);
    expect(slotSchema.safeParse({ date: "2000-01-01", start_time: "10:00", end_time: "10:30", capacity: "5" }).success).toBe(false);
    expect(slotSchema.safeParse({ date: "2099-01-01", start_time: "10:00", end_time: "10:30", capacity: "0" }).success).toBe(false);
  });
});
