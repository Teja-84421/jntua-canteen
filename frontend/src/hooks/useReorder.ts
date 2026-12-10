import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCart } from "../contexts/CartContext";
import { useToast } from "../contexts/ToastContext";
import type { Order } from "../types/api";
import { resolveReorder } from "../utils/reorder";

export function useReorder() {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const reorder = async (order: Order) => {
    setBusy(true);
    try {
      const { items, skipped } = await resolveReorder(order);
      items.forEach(({ food, quantity }) => cart.add(food, quantity));
      if (skipped.length) toast.info(`Skipped: ${skipped.map((s) => `${s.name} (${s.reason})`).join(", ")}`);
      if (items.length) {
        toast.success("Items added to your cart");
        navigate("/cart");
      } else if (!skipped.length) toast.info("Nothing to add.");
    } finally {
      setBusy(false);
    }
  };
  return { reorder, busy };
}
