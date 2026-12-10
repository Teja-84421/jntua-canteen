import type { CartLine } from "../contexts/CartContext";
import { foodService } from "../services/food";
import type { FoodItem, Order } from "../types/api";

export interface ReorderResult {
  added: FoodItem[];
  skipped: { name: string; reason: string }[];
}

/** Looks every item of a past order up on the server again, so prices and stock are current. */
export async function resolveReorder(order: Order): Promise<{ items: { food: FoodItem; quantity: number }[]; skipped: ReorderResult["skipped"] }> {
  const items: { food: FoodItem; quantity: number }[] = [];
  const skipped: ReorderResult["skipped"] = [];
  await Promise.all(
    order.items.map(async (line) => {
      try {
        const food = await foodService.item(line.food_item);
        if (!food.is_available) skipped.push({ name: line.item_name, reason: "currently unavailable" });
        else items.push({ food, quantity: Math.min(line.quantity, food.available_quantity) });
      } catch {
        skipped.push({ name: line.item_name, reason: "no longer on the menu" });
      }
    }),
  );
  return { items, skipped };
}

export type { CartLine };
