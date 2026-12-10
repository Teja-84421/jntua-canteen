import type { Announcement, Notification, Paginated } from "../types/api";
import { api } from "./api";

export const notificationService = {
  async list(params: { unread?: boolean; page?: number } = {}): Promise<Paginated<Notification>> {
    return (await api.get<Paginated<Notification>>("/notifications/", { params: { ...params, unread: params.unread ? "true" : undefined } })).data;
  },
  async unreadCount(): Promise<number> {
    return (await api.get<{ unread: number }>("/notifications/unread-count/")).data.unread;
  },
  async markRead(id: number): Promise<Notification> {
    return (await api.post<Notification>(`/notifications/${id}/read/`)).data;
  },
  async markAllRead(): Promise<void> {
    await api.post("/notifications/read-all/");
  },
  async announcements(): Promise<Paginated<Announcement>> {
    return (await api.get<Paginated<Announcement>>("/notifications/announcements/")).data;
  },
  async createAnnouncement(data: { title: string; message: string }): Promise<Announcement> {
    return (await api.post<Announcement>("/notifications/announcements/", data)).data;
  },
  async deactivateAnnouncement(id: number): Promise<void> {
    await api.delete(`/notifications/announcements/${id}/`);
  },
};
