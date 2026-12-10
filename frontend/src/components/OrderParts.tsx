import { CalendarClock, Check, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import type { Order, OrderStatus } from "../types/api";
import { ORDER_STATUS, formatCurrency, formatDate, formatDateTime, formatTime } from "../utils/format";
import { OrderStatusBadge } from "./StatusBadge";

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: "PENDING_PAYMENT", label: "Placed" },
  { status: "CONFIRMED", label: "Confirmed" },
  { status: "PREPARING", label: "Preparing" },
  { status: "READY", label: "Ready" },
  { status: "COMPLETED", label: "Collected" },
];

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") return null;
  const current = STEPS.findIndex((s) => s.status === status);
  return (
    <ol className="flex items-start" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i < current || status === "COMPLETED";
        const active = i === current && status !== "COMPLETED";
        return (
          <li key={s.status} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? "step" : undefined}>
            {i > 0 && <span className={`absolute right-1/2 top-3.5 h-0.5 w-full ${i <= current || status === "COMPLETED" ? "bg-secondary-400" : "bg-line"}`} aria-hidden />}
            <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${done ? "bg-secondary-500 text-white" : active ? "bg-primary-500 text-white ring-4 ring-primary-100" : "border border-line bg-white text-ink-400"}`}>
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 text-[11px] font-medium sm:text-xs ${done || active ? "text-ink-900" : "text-ink-400"}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export const itemsSummary = (order: Order) => order.items.map((i) => `${i.quantity}× ${i.item_name}`).join(", ");

export function OrderCard({ order }: { order: Order }) {
  return (
    <Link to={`/orders/${order.id}`} className="card flex items-center gap-4 p-4 transition hover:border-primary-200 hover:shadow-pop">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink-900">{order.order_number}</span>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="mt-1 truncate text-sm text-ink-500">{itemsSummary(order)}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-400">
          <CalendarClock className="h-3.5 w-3.5" />Pickup {formatDate(order.pickup_date)}, {formatTime(order.pickup_start)} · placed {formatDateTime(order.created_at)}
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-ink-900">{formatCurrency(order.total_amount)}</p>
        <p className="mt-1 hidden text-xs text-ink-400 sm:block">{ORDER_STATUS[order.status].hint.split(".")[0]}</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-300" />
    </Link>
  );
}

export function OrderItemsTable({ order }: { order: Order }) {
  return (
    <div className="divide-y divide-line text-sm">
      {order.items.map((i) => (
        <div key={i.food_item} className="flex items-center justify-between py-2">
          <span>{i.quantity} × {i.item_name} <span className="text-ink-400">@ {formatCurrency(i.unit_price)}</span></span>
          <span className="font-medium text-ink-900">{formatCurrency(i.line_total)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between pt-3 text-base font-semibold text-ink-900"><span>Total</span><span>{formatCurrency(order.total_amount)}</span></div>
    </div>
  );
}
