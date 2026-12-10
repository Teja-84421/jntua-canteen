import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { CartProvider, cartSubtotal, useCart, type CartLine } from "../contexts/CartContext";
import { food } from "./fixtures";

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;
const line = (price: number, quantity: number): CartLine => ({ foodId: 1, name: "x", price, image: null, isVegetarian: true, quantity, maxQuantity: 99 });

describe("cart calculations", () => {
  it("subtotal avoids floating-point drift", () => {
    expect(cartSubtotal([line(0.1, 3), line(0.2, 1)])).toBe(0.5);
    expect(cartSubtotal([line(40, 2), line(25.5, 1)])).toBe(105.5);
    expect(cartSubtotal([])).toBe(0);
  });

  it("adds items, merges duplicates and totals them", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.add(food({ id: 1, price: "40.00" })); result.current.add(food({ id: 1, price: "40.00" })); });
    act(() => { result.current.add(food({ id: 2, name: "Idli", price: "25.50" }), 2); });
    expect(result.current.lines).toHaveLength(2);
    expect(result.current.itemCount).toBe(4);
    expect(result.current.subtotal).toBe(131);
    expect(result.current.quantityOf(1)).toBe(2);
  });

  it("never exceeds the available stock or the per-item maximum", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    let r = { added: 0, capped: false };
    act(() => { r = result.current.add(food({ id: 1, available_quantity: 3 }), 5); });
    expect(result.current.quantityOf(1)).toBe(3);
    expect(r.capped).toBe(true);
    act(() => { r = result.current.add(food({ id: 1, available_quantity: 3 })); });
    expect(r.added).toBe(0);
    act(() => { result.current.add(food({ id: 2, available_quantity: 50 }), 50); });
    expect(result.current.quantityOf(2)).toBe(10);
  });

  it("changes quantity, removes at zero, clears and persists", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.add(food({ id: 1 }), 2); });
    act(() => result.current.setQuantity(1, 4));
    expect(result.current.quantityOf(1)).toBe(4);
    expect(JSON.parse(localStorage.getItem("jntua_cart") ?? "[]")).toHaveLength(1);
    act(() => result.current.setQuantity(1, 0));
    expect(result.current.lines).toHaveLength(0);
    act(() => { result.current.add(food({ id: 3 })); result.current.clear(); });
    expect(result.current.lines).toHaveLength(0);
  });

  it("sync applies server price changes and removes unavailable items", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.add(food({ id: 1, price: "40.00" }), 2); result.current.add(food({ id: 2 }), 1); });
    act(() => result.current.sync([{ foodId: 1, price: 45, maxQuantity: 1, name: "Masala Dosa" }], [2]));
    expect(result.current.lines).toHaveLength(1);
    expect(result.current.lines[0]).toMatchObject({ price: 45, quantity: 1 });
  });
});
