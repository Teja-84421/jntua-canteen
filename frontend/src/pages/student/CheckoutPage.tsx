import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CalendarClock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { TextArea } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineError, PageLoader } from "../../components/ui/Feedback";
import { PageHeader } from "../../components/ui/Layout";
import { useCart } from "../../contexts/CartContext";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { checkoutSchema, type CheckoutInput } from "../../schemas/forms";
import { orderService } from "../../services/orders";
import { pickupService } from "../../services/pickups";
import type { PickupSlot } from "../../types/api";
import { validateCart } from "../../utils/cartValidation";
import { errorMessage } from "../../utils/errors";
import { formatCurrency, formatDate, formatTime } from "../../utils/format";

export default function CheckoutPage() {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [issues, setIssues] = useState<string[]>([]);
  const [checking, setChecking] = useState(true);
  const [placed, setPlaced] = useState(false); // once the order exists, an empty cart is expected (do not bounce back to /cart)
  const [serverError, setServerError] = useState<string | null>(null);
  const [day, setDay] = useState<string>("");
  const slots = useAsync(() => pickupService.slots(), []);
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<CheckoutInput>({ resolver: zodResolver(checkoutSchema), defaultValues: { pickup_slot: "", notes: "" } });
  const chosen = watch("pickup_slot");

  // Re-validate the cart against the server once when the page opens.
  useEffect(() => {
    let cancelled = false;
    if (cart.lines.length === 0) { setChecking(false); return; }
    validateCart(cart.lines).then((check) => {
      if (cancelled) return;
      cart.sync(check.updates, check.removeIds);
      setIssues(check.messages);
    }).finally(() => !cancelled && setChecking(false));
    return () => { cancelled = true; };
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slotData = slots.data;
  const byDay = useMemo(() => {
    const map = new Map<string, PickupSlot[]>();
    for (const s of slotData ?? []) map.set(s.date, [...(map.get(s.date) ?? []), s]);
    return map;
  }, [slotData]);
  const days = [...byDay.keys()].sort();
  const activeDay = day || days[0] || "";

  if (cart.lines.length === 0 && !placed) {
    return checking ? <PageLoader /> : <Navigate to="/cart" replace />;
  }
  if (checking || slots.loading) return <PageLoader label="Checking your cart…" />;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      // Only ids and quantities are sent. The server calculates prices and the total.
      const order = await orderService.place({
        pickup_slot: Number(values.pickup_slot),
        notes: values.notes,
        items: cart.lines.map((l) => ({ food_item: l.foodId, quantity: l.quantity })),
      });
      setPlaced(true);
      cart.clear();
      toast.success(`Order ${order.order_number} placed`);
      navigate(`/orders/${order.id}`, { replace: true, state: { startPayment: true } });
    } catch (e) {
      setServerError(errorMessage(e));
      void slots.reload();
    }
  });

  return (
    <div>
      <PageHeader title="Checkout" subtitle="Choose when you will collect your order." />
      {issues.length > 0 && (
        <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 text-sm text-ink-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
          <ul className="list-disc pl-4">{issues.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-semibold"><CalendarClock className="h-5 w-5 text-primary-500" />Pickup date &amp; time</h2>
            {slots.error ? <ErrorState message={slots.error} onRetry={slots.reload} /> : days.length === 0 ? (
              <EmptyState title="No pickup slots available" message="The canteen has not opened any upcoming slots yet. Please check back later." />
            ) : (
              <>
                <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Pickup date">
                  {days.map((d) => (
                    <button key={d} type="button" role="tab" aria-selected={d === activeDay} onClick={() => { setDay(d); setValue("pickup_slot", ""); }}
                      className={`whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium transition ${d === activeDay ? "border-primary-500 bg-primary-50 text-primary-700" : "border-line bg-white hover:border-primary-300"}`}>{formatDate(d)}</button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Pickup time">
                  {(byDay.get(activeDay) ?? []).map((s) => {
                    const full = s.available_capacity <= 0;
                    const selected = chosen === String(s.id);
                    return (
                      <label key={s.id} className={`rounded-lg border p-3 text-center transition ${full ? "cursor-not-allowed border-line bg-canvas text-ink-300" : selected ? "cursor-pointer border-primary-500 bg-primary-50 ring-2 ring-primary-100" : "cursor-pointer border-line bg-white hover:border-primary-300"}`}>
                        <input type="radio" value={s.id} disabled={full} className="sr-only" {...register("pickup_slot")} />
                        <span className="block text-sm font-semibold">{formatTime(s.start_time)} – {formatTime(s.end_time)}</span>
                        <span className={`block text-xs ${full ? "" : s.available_capacity <= 3 ? "text-accent-700" : "text-ink-500"}`}>{full ? "Full" : `${s.available_capacity} spot${s.available_capacity === 1 ? "" : "s"} left`}</span>
                      </label>
                    );
                  })}
                </div>
                {errors.pickup_slot && <p role="alert" className="mt-2 text-xs text-red-600">{errors.pickup_slot.message}</p>}
              </>
            )}
          </section>
          <section className="card p-5">
            <TextArea id="notes" label="Notes for the canteen (optional)" placeholder="e.g. less spicy" error={errors.notes?.message} {...register("notes")} />
          </section>
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold">Order summary</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {cart.lines.map((l) => <li key={l.foodId} className="flex justify-between py-2"><span>{l.quantity} × {l.name}</span><span className="font-medium">{formatCurrency(l.price * l.quantity)}</span></li>)}
          </ul>
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-base font-semibold text-ink-900"><span>Total</span><span>{formatCurrency(cart.subtotal)}</span></div>
          <p className="mt-2 text-xs text-ink-400">The final amount is calculated by the server when you place the order.</p>
          <div className="mt-4"><InlineError message={serverError} /></div>
          <Button type="submit" size="lg" className="mt-4 w-full" loading={isSubmitting} disabled={days.length === 0}>Place order &amp; pay</Button>
          <Link to="/cart" className="mt-3 block text-center text-sm text-ink-500 hover:text-primary-600">Back to cart</Link>
        </aside>
      </form>
    </div>
  );
}
