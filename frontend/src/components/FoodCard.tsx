import { Plus, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

import { useCart } from "../contexts/CartContext";
import { useToast } from "../contexts/ToastContext";
import type { FoodItem } from "../types/api";
import { MAX_QUANTITY_PER_ITEM, formatCurrency } from "../utils/format";
import { FoodImage } from "./FoodImage";
import { QuantityStepper } from "./QuantityStepper";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Layout";

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <span title={veg ? "Vegetarian" : "Non-vegetarian"} className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border-2 ${veg ? "border-emerald-600" : "border-red-600"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-emerald-600" : "bg-red-600"}`} />
      <span className="sr-only">{veg ? "Vegetarian" : "Non-vegetarian"}</span>
    </span>
  );
}

export function FoodCard({ item }: { item: FoodItem }) {
  const cart = useCart();
  const toast = useToast();
  const inCart = cart.quantityOf(item.id);
  const max = Math.min(MAX_QUANTITY_PER_ITEM, item.available_quantity);

  const add = () => {
    const r = cart.add(item);
    if (r.added === 0) toast.info(`You already have the maximum available (${max}) of ${item.name}.`);
    else toast.success(`${item.name} added to cart`);
  };

  return (
    <article className={`card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-pop ${item.is_available ? "" : "opacity-90"}`}>
      <Link to={`/menu/${item.id}`} className="relative block overflow-hidden" aria-label={`View ${item.name}`}>
        <FoodImage src={item.image} alt={item.name} seed={item.category} className={`aspect-[16/9] w-full transition duration-300 sm:aspect-[4/3] group-hover:scale-[1.03] ${item.is_available ? "" : "grayscale"}`} />
        {!item.is_available && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/60"><Badge tone="red" className="bg-white text-sm">Unavailable</Badge></span>
        )}
        {item.is_available && item.available_quantity <= 5 && (
          <span className="absolute left-2 top-2"><Badge tone="orange" className="bg-white">Only {item.available_quantity} left</Badge></span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs text-ink-500">
          <span>{item.category_name}</span>
          <VegMark veg={item.is_vegetarian} />
        </div>
        <Link to={`/menu/${item.id}`} className="line-clamp-1 text-base font-semibold text-ink-900 hover:text-primary-600">{item.name}</Link>
        <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-ink-500">{item.description || "Freshly prepared at the campus canteen."}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-lg font-semibold text-ink-900">{formatCurrency(item.price)}</span>
          {!item.is_available ? (
            <Button size="sm" variant="outline" disabled>Sold out</Button>
          ) : inCart > 0 ? (
            <QuantityStepper size="sm" value={inCart} max={max} min={0} label={item.name} onChange={(q) => cart.setQuantity(item.id, q)} />
          ) : (
            <Button size="sm" onClick={add} aria-label={`Add ${item.name} to cart`}><Plus className="h-4 w-4" />Add</Button>
          )}
        </div>
        {inCart > 0 && (
          <Link to="/cart" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline"><ShoppingBag className="h-3.5 w-3.5" />In your cart · view</Link>
        )}
      </div>
    </article>
  );
}
