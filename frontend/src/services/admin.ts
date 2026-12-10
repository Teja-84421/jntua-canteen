import type {
  ActivityLog, DashboardStats, InventoryRow, Paginated, PlatformStats, Role, SalesPeriod, SalesReport, StockMovement, TopItem, User,
} from "../types/api";
import { api } from "./api";

export const inventoryService = {
  async list(lowStock = false, page = 1): Promise<Paginated<InventoryRow>> {
    return (await api.get<Paginated<InventoryRow>>("/inventory/", { params: { low_stock: lowStock ? "true" : undefined, page } })).data;
  },
  async adjust(foodId: number, data: { change: number; reason: string; low_stock_threshold?: number }): Promise<InventoryRow> {
    return (await api.post<InventoryRow>(`/inventory/${foodId}/adjust/`, data)).data;
  },
  async movements(foodItem?: number, page = 1): Promise<Paginated<StockMovement>> {
    return (await api.get<Paginated<StockMovement>>("/inventory/movements/", { params: { food_item: foodItem, page } })).data;
  },
};

export const analyticsService = {
  async dashboard(): Promise<DashboardStats> {
    return (await api.get<DashboardStats>("/analytics/dashboard/")).data;
  },
  async sales(period: SalesPeriod, start?: string, end?: string): Promise<SalesReport> {
    return (await api.get<SalesReport>("/analytics/sales/", { params: { period, start, end } })).data;
  },
  async topItems(start?: string, end?: string): Promise<TopItem[]> {
    return (await api.get<TopItem[]>("/analytics/top-items/", { params: { start, end } })).data;
  },
  async platform(): Promise<PlatformStats> {
    return (await api.get<PlatformStats>("/analytics/platform/")).data;
  },
};

export interface StaffInput {
  email: string;
  password: string;
  password_confirm: string;
  first_name: string;
  last_name?: string;
  phone?: string;
  role: Exclude<Role, "STUDENT">;
}

export const userAdminService = {
  async list(params: { role?: Role | ""; search?: string; is_active?: "true" | "false" | ""; page?: number }): Promise<Paginated<User>> {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined));
    return (await api.get<Paginated<User>>("/admin/users/", { params: clean })).data;
  },
  async setActive(id: number, active: boolean): Promise<User> {
    return (await api.post<User>(`/admin/users/${id}/${active ? "activate" : "deactivate"}/`)).data;
  },
  async createStaff(data: StaffInput): Promise<User> {
    return (await api.post<User>("/admin/users/", data)).data;
  },
  async activityLogs(params: { action?: string; page?: number }): Promise<Paginated<ActivityLog>> {
    return (await api.get<Paginated<ActivityLog>>("/admin/activity-logs/", { params: { ...params, action: params.action || undefined } })).data;
  },
};
