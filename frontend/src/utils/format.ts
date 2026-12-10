import type { OrderStatus, PaymentStatus } from "../types/api";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
export const formatCurrency = (value: string | number) => inr.format(Number(value));

/** "10:30:00" -> "10:30 AM" */
export function formatTime(value: string): string {
  const [h, m] = value.split(":").map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}

/** "2026-12-05" (a calendar date, no timezone) -> "Sat, 5 Dec". Parsed as local to avoid off-by-one days. */
export function formatDate(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export type Tone = "neutral" | "blue" | "teal" | "orange" | "red" | "green";

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone; hint: string }> = {
  PENDING_PAYMENT: { label: "Pending payment", tone: "orange", hint: "Complete the payment to confirm your order." },
  CONFIRMED: { label: "Confirmed", tone: "blue", hint: "Payment received. The canteen will start preparing soon." },
  PREPARING: { label: "Preparing", tone: "blue", hint: "Your food is being prepared." },
  READY: { label: "Ready for pickup", tone: "teal", hint: "Show your QR code at the counter." },
  COMPLETED: { label: "Completed", tone: "green", hint: "Collected. Enjoy your meal!" },
  CANCELLED: { label: "Cancelled", tone: "red", hint: "This order was cancelled." },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  NOT_STARTED: { label: "Not paid", tone: "orange" },
  CREATED: { label: "Awaiting payment", tone: "orange" },
  SUCCESS: { label: "Paid", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  REFUND_PENDING: { label: "Refund pending", tone: "blue" },
};

/** Orders a student may still be waiting on. */
export const ACTIVE_STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "READY"];
export const QR_STATUSES: OrderStatus[] = ["CONFIRMED", "PREPARING", "READY"];

export const MAX_QUANTITY_PER_ITEM = 10; // same default as the backend's MAX_QUANTITY_PER_ITEM (enforced server-side)
