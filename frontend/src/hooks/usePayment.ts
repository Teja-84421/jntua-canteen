import { useCallback, useState } from "react";

import { useAuth } from "../contexts/AuthContext";
import { paymentService } from "../services/payments";
import type { Order } from "../types/api";
import { errorMessage } from "../utils/errors";

export type PayState = "idle" | "processing" | "success" | "failed" | "cancelled";

interface RazorpaySuccess { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
interface RazorpayInstance { open: () => void; on: (event: "payment.failed", cb: (r: { error?: { description?: string } }) => void) => void }
interface RazorpayCtor { new (options: Record<string, unknown>): RazorpayInstance }
declare global { interface Window { Razorpay?: RazorpayCtor } }

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay(): Promise<RazorpayCtor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay failed to load")));
    script.onerror = () => reject(new Error("Could not load the payment window. Check your internet connection."));
    document.body.appendChild(script);
  });
}

/**
 * Payment flow:
 *  1. POST /payments/initiate/  -> server creates the gateway order and tells us the amount.
 *  2. Real mode: Razorpay Checkout opens in the browser. Card details are typed into Razorpay's own window,
 *     never into our app. After payment we send Razorpay's 3 values to POST /payments/verify/.
 *     Dev mock mode (backend PAYMENT_MOCK_MODE): POST /payments/mock-confirm/, which the backend verifies the same way.
 *  3. The order is "paid" only when the BACKEND answers SUCCESS. A Razorpay popup callback alone never marks anything paid.
 */
export function usePayment(order: Order | null, onFinished?: () => void) {
  const { user } = useAuth();
  const [state, setState] = useState<PayState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [mockMode, setMockMode] = useState(false);

  const finish = useCallback((s: PayState, msg: string | null) => {
    setState(s);
    setMessage(msg);
    onFinished?.();
  }, [onFinished]);

  const pay = useCallback(async () => {
    if (!order) return;
    setState("processing");
    setMessage(null);
    try {
      const init = await paymentService.initiate(order.id);
      setMockMode(init.mock_mode);

      if (init.mock_mode) {
        const payment = await paymentService.mockConfirm(order.id);
        if (payment.status === "SUCCESS") finish("success", "Payment verified by the server.");
        else finish("failed", "Payment could not be verified.");
        return;
      }

      const Razorpay = await loadRazorpay();
      await new Promise<void>((resolve) => {
        const rzp = new Razorpay({
          key: init.gateway_key_id,
          amount: init.amount_paise,
          currency: "INR",
          order_id: init.payment.gateway_order_id,
          name: "JNTUA Canteen",
          description: `Order ${order.order_number}`,
          prefill: { name: user ? `${user.first_name} ${user.last_name}`.trim() : "", email: user?.email ?? "", contact: user?.phone ?? "" },
          theme: { color: "#527DA8" },
          handler: async (response: RazorpaySuccess) => {
            try {
              const payment = await paymentService.verify(response);
              if (payment.status === "SUCCESS") finish("success", "Payment verified by the server.");
              else finish("failed", "Payment could not be verified.");
            } catch (e) {
              finish("failed", `Verification failed: ${errorMessage(e)}`);
            }
            resolve();
          },
          modal: { ondismiss: () => { finish("cancelled", "Payment cancelled. Your order is held until the payment window ends."); resolve(); } },
        });
        rzp.on("payment.failed", (r) => { finish("failed", r.error?.description ?? "The payment failed. You can try again."); resolve(); });
        rzp.open();
      });
    } catch (e) {
      finish("failed", errorMessage(e));
    }
  }, [order, user, finish]);

  return { state, message, mockMode, pay, reset: () => { setState("idle"); setMessage(null); } };
}
