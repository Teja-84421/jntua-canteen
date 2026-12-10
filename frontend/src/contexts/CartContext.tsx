import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { FoodItem } from "../types/api";
import { MAX_QUANTITY_PER_ITEM } from "../utils/format";

/** What the cart remembers about a food item. `price` is for DISPLAY only; the server recalculates everything. */
export interface CartLine {
  foodId: number;
  name: string;
  price: number;
  image: string | null;
  isVegetarian: boolean;
  quantity: number;
  /** stock level when last seen, used to cap the stepper */
  maxQuantity: number;
}

const STORAGE_KEY = "jntua_cart";

export const lineLimit = (line: Pick<CartLine, "maxQuantity">) => Math.max(0, Math.min(MAX_QUANTITY_PER_ITEM, line.maxQuantity));

/** Pure helper (unit tested): display subtotal in paise-safe arithmetic. */
export function cartSubtotal(lines: CartLine[]): number {
  const paise = lines.reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0);
  return paise / 100;
}

interface CartApi {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  add: (item: FoodItem, quantity?: number) => { added: number; capped: boolean };
  setQuantity: (foodId: number, quantity: number) => void;
  remove: (foodId: number) => void;
  clear: () => void;
  /** replace display data (price/stock) after re-validating against the server */
  sync: (updates: Pick<CartLine, "foodId" | "price" | "maxQuantity" | "name">[], removeIds: number[]) => void;
  quantityOf: (foodId: number) => number;
}

const CartContext = createContext<CartApi | null>(null);

function load(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((l) => l && typeof l.foodId === "number" && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  // Every change is computed from this ref (always the latest lines), so several calls in the same
  // render can never overwrite each other or create duplicate lines for one food item.
  const latest = useRef(lines);

  const apply = useCallback((fn: (prev: CartLine[]) => CartLine[]) => {
    latest.current = fn(latest.current);
    setLines(latest.current);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  const add = useCallback(
    (item: FoodItem, quantity = 1) => {
      const existing = latest.current.find((l) => l.foodId === item.id);
      const limit = Math.min(MAX_QUANTITY_PER_ITEM, item.available_quantity);
      const target = Math.min((existing?.quantity ?? 0) + quantity, limit);
      const added = target - (existing?.quantity ?? 0);
      if (added <= 0) return { added: 0, capped: true };
      const next: CartLine = {
        foodId: item.id, name: item.name, price: Number(item.price), image: item.image,
        isVegetarian: item.is_vegetarian, quantity: target, maxQuantity: item.available_quantity,
      };
      apply((prev) => (existing ? prev.map((l) => (l.foodId === item.id ? next : l)) : [...prev, next]));
      return { added, capped: target === limit };
    },
    [apply],
  );

  const setQuantity = useCallback((foodId: number, quantity: number) => {
    apply((prev) =>
      quantity <= 0 ? prev.filter((l) => l.foodId !== foodId) : prev.map((l) => (l.foodId === foodId ? { ...l, quantity: Math.min(quantity, lineLimit(l)) } : l)),
    );
  }, [apply]);

  const remove = useCallback((foodId: number) => apply((prev) => prev.filter((l) => l.foodId !== foodId)), [apply]);
  const clear = useCallback(() => apply(() => []), [apply]);

  const sync = useCallback<CartApi["sync"]>((updates, removeIds) => {
    apply((prev) =>
      prev
        .filter((l) => !removeIds.includes(l.foodId))
        .map((l) => {
          const u = updates.find((x) => x.foodId === l.foodId);
          if (!u) return l;
          const merged = { ...l, ...u };
          return { ...merged, quantity: Math.min(merged.quantity, lineLimit(merged)) };
        })
        .filter((l) => l.quantity > 0),
    );
  }, [apply]);

  const value = useMemo<CartApi>(
    () => ({
      lines,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: cartSubtotal(lines),
      add, setQuantity, remove, clear, sync,
      quantityOf: (id) => lines.find((l) => l.foodId === id)?.quantity ?? 0,
    }),
    [lines, add, setQuantity, remove, clear, sync],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
