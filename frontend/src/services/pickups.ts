import type { Order, PickupSlot } from "../types/api";
import { api } from "./api";

export type SlotInput = { date: string; start_time: string; end_time: string; capacity: number; is_active?: boolean };

export const pickupService = {
  async slots(date?: string): Promise<PickupSlot[]> {
    return (await api.get<PickupSlot[]>("/pickups/slots/", { params: date ? { date } : {} })).data;
  },
  async createSlot(data: SlotInput): Promise<PickupSlot> {
    return (await api.post<PickupSlot>("/pickups/slots/", data)).data;
  },
  async updateSlot(id: number, data: Partial<SlotInput>): Promise<PickupSlot> {
    return (await api.patch<PickupSlot>(`/pickups/slots/${id}/`, data)).data;
  },
  async deleteSlot(id: number): Promise<void> {
    await api.delete(`/pickups/slots/${id}/`);
  },
  async verifyQr(token: string): Promise<Order> {
    return (await api.post<Order>("/pickups/verify-qr/", { token })).data;
  },
};
