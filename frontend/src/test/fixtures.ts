import type { FoodItem, Order, PickupSlot, User } from "../types/api";

export const student: User = { id: 1, email: "stu@example.com", first_name: "Asha", last_name: "K", phone: "9876543210", roll_number: "21001A0501", role: "STUDENT", is_active: true, date_joined: "2026-12-01T10:00:00Z", profile: null };
export const canteenAdmin: User = { ...student, id: 2, email: "canteen@example.com", first_name: "Chef", role: "CANTEEN_ADMIN" };
export const superAdmin: User = { ...student, id: 3, email: "super@example.com", first_name: "Boss", role: "SUPER_ADMIN" };

export const food = (over: Partial<FoodItem> = {}): FoodItem => ({
  id: 10, category: 1, category_name: "Breakfast", name: "Masala Dosa", description: "Crispy", price: "40.00", image: null,
  is_vegetarian: true, preparation_minutes: 10, is_active: true, available_quantity: 8, is_available: true, ...over,
});

export const slot = (over: Partial<PickupSlot> = {}): PickupSlot => ({ id: 5, date: "2099-01-02", start_time: "10:00:00", end_time: "10:30:00", capacity: 10, booked_count: 2, available_capacity: 8, is_active: true, ...over });

export const order = (over: Partial<Order> = {}): Order => ({
  id: 100, order_number: "JC2612041A2B", status: "CONFIRMED", status_display: "Confirmed (paid)", payment_status: "SUCCESS", total_amount: "80.00", notes: "",
  pickup_slot: 5, pickup_date: "2099-01-02", pickup_start: "10:00:00", pickup_end: "10:30:00", customer_email: "stu@example.com", customer_name: "Asha",
  items: [{ food_item: 10, item_name: "Masala Dosa", unit_price: "40.00", quantity: 2, line_total: "80.00" }],
  qr_used_at: null, cancelled_reason: "", created_at: "2026-12-04T08:00:00Z", updated_at: "2026-12-04T08:00:00Z", ...over,
});

export const page = <T,>(results: T[]) => ({ count: results.length, next: null, previous: null, results });
