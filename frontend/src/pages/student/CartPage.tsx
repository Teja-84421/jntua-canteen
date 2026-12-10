import { ShoppingBag, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { FoodImage } from "../../components/FoodImage";
import { QuantityStepper } from "../../components/QuantityStepper";
import { Button, LinkButton } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/Feedback";
import { PageHeader } from "../../components/ui/Layout";
import { lineLimit, useCart } from "../../contexts/CartContext";
import { formatCurrency } from "../../utils/format";

export default function CartPage() {
  const { lines, subtotal, setQuantity, remove, clear } = useCart();
  const navigate = useNavigate();

  if (lines.length === 0) {
    return (
      <div>
        <PageHeader title="Your cart" />
        <EmptyState icon={<ShoppingBag className="h-6 w-6" />} title="Your cart is empty" message="Add something tasty from the menu to get started." action={<LinkButton to="/menu">Browse menu</LinkButton>} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Your cart" subtitle={`${lines.length} item${lines.length > 1 ? "s" : ""}`} actions={<Button variant="ghost" size="sm" onClick={clear}><Trash2 className="h-4 w-4" />Clear cart</Button>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.foodId} className="card flex gap-4 p-3 sm:p-4">
              <Link to={`/menu/${l.foodId}`}><FoodImage src={l.image} alt={l.name} seed={l.foodId} className="h-20 w-20 rounded-lg sm:h-24 sm:w-24" /></Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/menu/${l.foodId}`} className="line-clamp-1 font-semibold text-ink-900 hover:text-primary-600">{l.name}</Link>
                  <button onClick={() => remove(l.foodId)} aria-label={`Remove ${l.name}`} className="rounded-lg p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
                <p className="text-sm text-ink-500">{formatCurrency(l.price)} each</p>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <QuantityStepper size="sm" value={l.quantity} min={0} max={lineLimit(l)} label={l.name} onChange={(q) => setQuantity(l.foodId, q)} />
                  <span className="font-semibold text-ink-900">{formatCurrency(l.price * l.quantity)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd className="font-medium">{formatCurrency(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-500">Taxes &amp; service fees</dt><dd className="text-ink-500">None</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold text-ink-900"><dt>Total</dt><dd>{formatCurrency(subtotal)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-ink-400">Prices are confirmed by the canteen server when you place the order.</p>
          <Button size="lg" className="mt-4 w-full" onClick={() => navigate("/checkout")}>Proceed to checkout</Button>
          <LinkButton to="/menu" variant="ghost" className="mt-2 w-full">Add more items</LinkButton>
        </aside>
      </div>
    </div>
  );
}
