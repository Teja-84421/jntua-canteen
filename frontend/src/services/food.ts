import type { Category, FoodItem, Paginated } from "../types/api";
import { api } from "./api";

export interface FoodQuery {
  search?: string;
  category?: number | "";
  is_vegetarian?: boolean | "";
  available?: boolean;
  ordering?: string;
  min_price?: string;
  max_price?: string;
  page?: number;
}

const clean = (q: object) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== "" && v !== undefined && v !== null));

export const foodService = {
  async categories(): Promise<Category[]> {
    return (await api.get<Category[]>("/food/categories/")).data;
  },
  async items(query: FoodQuery = {}): Promise<Paginated<FoodItem>> {
    return (await api.get<Paginated<FoodItem>>("/food/items/", { params: clean(query) })).data;
  },
  async item(id: number): Promise<FoodItem> {
    return (await api.get<FoodItem>(`/food/items/${id}/`)).data;
  },
  // ---- canteen staff ----
  async createItem(form: FormData): Promise<FoodItem> {
    return (await api.post<FoodItem>("/food/items/", form)).data;
  },
  async updateItem(id: number, form: FormData): Promise<FoodItem> {
    return (await api.patch<FoodItem>(`/food/items/${id}/`, form)).data;
  },
  async setItemActive(id: number, is_active: boolean): Promise<FoodItem> {
    return (await api.patch<FoodItem>(`/food/items/${id}/`, { is_active })).data;
  },
  async createCategory(data: { name: string; description?: string }): Promise<Category> {
    return (await api.post<Category>("/food/categories/", data)).data;
  },
  async updateCategory(id: number, data: Partial<Pick<Category, "name" | "description" | "is_active">>): Promise<Category> {
    return (await api.patch<Category>(`/food/categories/${id}/`, data)).data;
  },
};
