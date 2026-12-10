import type { CartLine } from "../contexts/CartContext";
import { foodService } from "../services/food";
import { formatCurrency } from "./format";

export interface CartCheck {
  messages: string[];
  updates: Pick<CartLine, "foodId" | "price" | "maxQuantity" | "name">[];
  removeIds: number[];
  blocking: boolean;
}

/**
 * Re-reads every cart item from the server before checkout. Catches sold-out items, reduced stock,
 * deactivated items and price changes. (The server re-checks all of this again when the order is placed.)
 */
export async function validateCart(lines: CartLine[]): Promise<CartCheck> {
  const result: CartCheck = { messages: [], updates: [], removeIds: [], blocking: false };
  await Promise.all(
    lines.map(async (line) => {
      try {
        const food = await foodService.item(line.foodId);
        const price = Number(food.price);
        if (!food.is_available) {
          result.removeIds.push(line.foodId);
          result.messages.push(`${line.name} is no longer available and was removed.`);
          return;
        }
        if (price !== line.price) result.messages.push(`Price of ${food.name} changed from ${formatCurrency(line.price)} to ${formatCurrency(price)}.`);
        if (food.available_quantity < line.quantity) result.messages.push(`Only ${food.available_quantity} of ${food.name} left. Quantity adjusted.`);
        result.updates.push({ foodId: line.foodId, price, maxQuantity: food.available_quantity, name: food.name });
      } catch {
        result.removeIds.push(line.foodId);
        result.messages.push(`${line.name} is no longer on the menu and was removed.`);
      }
    }),
  );
  result.blocking = result.removeIds.length === lines.length;
  return result;
}
