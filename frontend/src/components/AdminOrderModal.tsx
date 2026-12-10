import { useState } from "react";
import { Link } from "react-router-dom";

import { useToast } from "../contexts/ToastContext";
import { orderService } from "../services/orders";
import type { Order, OrderStatus } from "../types/api";
import { errorMessage } from "../utils/errors";
import { formatDate, formatDateTime, formatTime } from "../utils/format";
import { OrderItemsTable } from "./OrderParts";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  CONFIRMED: { status: "PREPARING", label: "Start preparing" },
  PREPARING: { status: "READY", label: "Mark ready for pickup" },
};
const CANCELLABLE: OrderStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "PREPARING"];

interface Props { order: Order | null; onClose: () => void; onChanged: () => void; readOnly?: boolean }

/** Order details + the actions the backend allows (status flow, cancel). Completion happens only through QR verification. */
export function AdminOrderModal({ order, onClose, onChanged, readOnly }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  if (!order) return null;
  const next = NEXT[order.status];

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); onChanged(); onClose(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); setCancelling(false); }
  };

  return (
    <Modal open title={`Order ${order.order_number}`} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-2"><OrderStatusBadge status={order.status} /><PaymentStatusBadge status={order.payment_status} /></div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-ink-400">Customer</dt><dd className="font-medium text-ink-900">{order.customer_name}</dd><dd className="text-ink-500">{order.customer_email}</dd></div>
        <div><dt className="text-ink-400">Pickup</dt><dd className="font-medium text-ink-900">{formatDate(order.pickup_date)}</dd><dd className="text-ink-500">{formatTime(order.pickup_start)} – {formatTime(order.pickup_end)}</dd></div>
        <div><dt className="text-ink-400">Placed</dt><dd>{formatDateTime(order.created_at)}</dd></div>
        {order.notes && <div><dt className="text-ink-400">Notes</dt><dd>{order.notes}</dd></div>}
      </dl>
      <div className="mt-4 border-t border-line pt-3"><OrderItemsTable order={order} /></div>

      {!readOnly && (
        <div className="mt-5 space-y-3 border-t border-line pt-4">
          {next && <Button loading={busy} onClick={() => void run(() => orderService.setStatus(order.id, next.status), `Order is now ${next.status.toLowerCase()}`)}>{next.label}</Button>}
          {order.status === "READY" && <p className="text-sm text-ink-500">Ready. Complete the pickup by scanning the student’s QR code on the <Link to="/admin/scan" className="font-medium text-primary-600 hover:underline">Verify pickup</Link> page.</p>}
          {order.status === "PENDING_PAYMENT" && <p className="text-sm text-ink-500">Waiting for the student to pay. It cannot be prepared until payment is verified.</p>}
          {CANCELLABLE.includes(order.status) && (cancelling ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input aria-label="Cancellation reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (shown to student)" className="input" />
              <Button variant="danger" loading={busy} onClick={() => void run(() => orderService.cancel(order.id, reason || "Cancelled by canteen"), "Order cancelled")}>Confirm cancel</Button>
              <Button variant="ghost" onClick={() => setCancelling(false)}>Keep</Button>
            </div>
          ) : <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setCancelling(true)}>Cancel order</Button>)}
        </div>
      )}
    </Modal>
  );
}
