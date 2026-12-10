import type { Order, OrderStatus, Paginated } from "../types/api";
import { api } from "./api";

export interface OrderQuery {
  status?: OrderStatus | "";
  date?: string;
  search?: string;
  page?: number;
}

export interface PlaceOrderInput {
  pickup_slot: number;
  items: { food_item: number; quantity: number }[];
  notes?: string;
}

const clean = (q: object) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== "" && v !== undefined));

export const orderService = {
  async list(query: OrderQuery = {}): Promise<Paginated<Order>> {
    return (await api.get<Paginated<Order>>("/orders/", { params: clean(query) })).data;
  },
  async get(id: number): Promise<Order> {
    return (await api.get<Order>(`/orders/${id}/`)).data;
  },
  /** Only item ids + quantities + slot are sent. The server calculates every price and the total. */
  async place(input: PlaceOrderInput): Promise<Order> {
    return (await api.post<Order>("/orders/", input)).data;
  },
  async cancel(id: number, reason = ""): Promise<Order> {
    return (await api.post<Order>(`/orders/${id}/cancel/`, { reason })).data;
  },
  async setStatus(id: number, status: OrderStatus): Promise<Order> {
    return (await api.post<Order>(`/orders/${id}/status/`, { status })).data;
  },
  /** QR is a PNG protected by the user's token, so it is fetched as a blob and shown via an object URL. */
  async qrImage(id: number): Promise<Blob> {
    return (await api.get<Blob>(`/orders/${id}/qr/`, { responseType: "blob" })).data;
  },
};
