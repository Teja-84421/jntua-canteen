import { AlertCircle, ArrowLeft, CalendarClock, CheckCircle2, CreditCard, QrCode, RotateCcw, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { OrderItemsTable, OrderTimeline } from "../../components/OrderParts";
import { QRImage } from "../../components/QRImage";
import { OrderStatusBadge, PaymentStatusBadge } from "../../components/StatusBadge";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { ErrorState, PageLoader } from "../../components/ui/Feedback";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { usePayment } from "../../hooks/usePayment";
import { usePolling } from "../../hooks/usePolling";
import { useReorder } from "../../hooks/useReorder";
import { orderService } from "../../services/orders";
import { errorMessage } from "../../utils/errors";
import { ACTIVE_STATUSES, ORDER_STATUS, QR_STATUSES, formatCurrency, formatDate, formatDateTime, formatTime } from "../../utils/format";

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { data: order, loading, error, reload } = useAsync(() => orderService.get(Number(id)), [id]);
  const payment = usePayment(order, () => void reload());
  const { reorder, busy: reordering } = useReorder();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Live updates: refresh while the order is still active (backend has no WebSockets).
  usePolling(reload, 10000, !!order && ACTIVE_STATUSES.includes(order.status));

  // Coming from checkout: open the payment straight away (once).
  const autoStarted = useRef(false);
  useEffect(() => {
    const wantsPayment = (location.state as { startPayment?: boolean } | null)?.startPayment;
    if (wantsPayment && order?.status === "PENDING_PAYMENT" && !autoStarted.current) {
      autoStarted.current = true;
      navigate(location.pathname, { replace: true, state: null });
      void payment.pay();
    }
  }, [order, location, navigate, payment]);

  if (loading) return <PageLoader />;
  if (error || !order) return <ErrorState message={error ?? "Order not found."} onRetry={reload} />;

  const info = ORDER_STATUS[order.status];
  const processing = payment.state === "processing";

  const cancel = async () => {
    setCancelling(true);
    try {
      await orderService.cancel(order.id, "Cancelled by student");
      toast.success("Order cancelled");
      setConfirmCancel(false);
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
      setConfirmCancel(false);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/orders" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-600"><ArrowLeft className="h-4 w-4" />All orders</Link>

      {order.status === "CONFIRMED" && payment.state === "success" && (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-secondary-200 bg-secondary-50 p-4"><CheckCircle2 className="h-6 w-6 text-secondary-600" /><div><p className="font-semibold text-ink-900">Payment successful — order confirmed!</p><p className="text-sm text-ink-700">{payment.message}</p></div></div>
      )}
      {payment.state === "failed" && <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"><XCircle className="mt-0.5 h-5 w-5 text-red-500" /><div><p className="font-semibold text-ink-900">Payment failed</p><p className="text-sm text-ink-700">{payment.message}</p></div></div>}
      {payment.state === "cancelled" && <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4"><AlertCircle className="mt-0.5 h-5 w-5 text-accent-600" /><p className="text-sm text-ink-700">{payment.message}</p></div>}

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-400">Order ID</p>
            <h1 className="text-2xl font-semibold">{order.order_number}</h1>
            <p className="mt-1 text-sm text-ink-500">Placed {formatDateTime(order.created_at)}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5"><OrderStatusBadge status={order.status} /><PaymentStatusBadge status={order.payment_status} /></div>
        </div>

        {order.status !== "CANCELLED" && <p className="mt-5 text-sm text-ink-700">{info.hint}</p>}
        {order.status === "CANCELLED" ? (
          <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">This order was cancelled{order.cancelled_reason ? `: ${order.cancelled_reason}` : "."}{order.payment_status === "REFUND_PENDING" && " Your refund is being processed."}</div>
        ) : <div className="mt-6"><OrderTimeline status={order.status} /></div>}

        <div className="mt-6 flex items-center gap-3 rounded-lg bg-canvas p-3 text-sm">
          <CalendarClock className="h-5 w-5 text-primary-500" />
          <span>Pickup <strong>{formatDate(order.pickup_date)}, {formatTime(order.pickup_start)} – {formatTime(order.pickup_end)}</strong></span>
        </div>

        {order.status === "PENDING_PAYMENT" && (
          <div className="mt-5 rounded-xl border border-accent-200 bg-accent-50 p-4">
            <p className="text-sm text-ink-700">Pay <strong>{formatCurrency(order.total_amount)}</strong> to confirm this order. Unpaid orders are released automatically after a short time.</p>
            <Button className="mt-3" loading={processing} onClick={() => void payment.pay()}><CreditCard className="h-4 w-4" />{processing ? "Processing…" : payment.state === "idle" ? "Pay now" : "Try payment again"}</Button>
            {payment.mockMode && <p className="mt-2 text-xs text-ink-500">Test mode: the backend development gateway is active (no real money).</p>}
          </div>
        )}

        {QR_STATUSES.includes(order.status) && (
          <div className="mt-5 flex flex-col items-center rounded-xl border border-line p-5 text-center">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><QrCode className="h-4 w-4 text-primary-500" />Show this QR code at the counter</p>
            <QRImage orderId={order.id} />
            <p className="mt-3 text-xs text-ink-400">It can be scanned only once. Don’t share it.</p>
          </div>
        )}
        {order.status === "COMPLETED" && order.qr_used_at && <p className="mt-4 text-sm text-ink-500">Collected on {formatDateTime(order.qr_used_at)}.</p>}

        <div className="mt-6 border-t border-line pt-4"><OrderItemsTable order={order} /></div>
        {order.notes && <p className="mt-3 text-sm text-ink-500">Note: {order.notes}</p>}

        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant="outline" loading={reordering} onClick={() => void reorder(order)}><RotateCcw className="h-4 w-4" />Order again</Button>
          {(order.status === "PENDING_PAYMENT" || order.status === "CONFIRMED") && <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmCancel(true)}>Cancel order</Button>}
        </div>
      </div>

      <ConfirmDialog open={confirmCancel} title="Cancel this order?" danger loading={cancelling} confirmLabel="Cancel order" onClose={() => setConfirmCancel(false)} onConfirm={() => void cancel()}
        message={order.status === "CONFIRMED" ? "Your payment will be marked for refund. Paid orders can only be cancelled until shortly before pickup." : "The items and your pickup spot will be released."} />
    </div>
  );
}
