import type { Paginated, Payment, PaymentInitiateResponse } from "../types/api";
import { api } from "./api";

export interface RazorpayVerifyInput {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export const paymentService = {
  async initiate(order: number): Promise<PaymentInitiateResponse> {
    return (await api.post<PaymentInitiateResponse>("/payments/initiate/", { order })).data;
  },
  /** The backend recomputes the signature; the order only becomes paid if it is valid. */
  async verify(input: RazorpayVerifyInput): Promise<Payment> {
    return (await api.post<Payment>("/payments/verify/", input)).data;
  },
  /** Backend development gateway (only works while PAYMENT_MOCK_MODE is on). Still goes through server verification. */
  async mockConfirm(order: number): Promise<Payment> {
    return (await api.post<Payment>("/payments/mock-confirm/", { order })).data;
  },
  async list(params: { status?: string; page?: number } = {}): Promise<Paginated<Payment>> {
    return (await api.get<Paginated<Payment>>("/payments/", { params })).data;
  },
};
