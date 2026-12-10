import { ArrowLeft, Clock, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { FoodImage } from "../../components/FoodImage";
import { VegMark } from "../../components/FoodCard";
import { QuantityStepper } from "../../components/QuantityStepper";
import { Button } from "../../components/ui/Button";
import { ErrorState, PageLoader } from "../../components/ui/Feedback";
import { Badge } from "../../components/ui/Layout";
import { useCart } from "../../contexts/CartContext";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { foodService } from "../../services/food";
import { MAX_QUANTITY_PER_ITEM, formatCurrency } from "../../utils/format";

export default function FoodDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const cart = useCart();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const { data: item, loading, error, reload } = useAsync(() => foodService.item(Number(id)), [id]);

  if (loading) return <PageLoader />;
  if (error || !item) return <ErrorState message={error ?? "Item not found."} onRetry={reload} />;

  const max = Math.min(MAX_QUANTITY_PER_ITEM, item.available_quantity);
  const add = (goToCart: boolean) => {
    const r = cart.add(item, qty);
    if (r.added === 0) return toast.info(`You already have the maximum available (${max}).`);
    toast.success(`${r.added} × ${item.name} added to cart`);
    if (goToCart) navigate("/cart");
  };

  return (
    <div>
      <Link to="/menu" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-primary-600"><ArrowLeft className="h-4 w-4" />Back to menu</Link>
      <div className="card grid overflow-hidden md:grid-cols-2">
        <FoodImage src={item.image} alt={item.name} seed={item.category} className={`aspect-[4/3] w-full md:h-full ${item.is_available ? "" : "grayscale"}`} />
        <div className="flex flex-col p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm text-ink-500"><span>{item.category_name}</span><VegMark veg={item.is_vegetarian} /></div>
          <h1 className="mt-1 text-2xl font-semibold">{item.name}</h1>
          <p className="mt-3 text-ink-500">{item.description || "Freshly prepared at the campus canteen."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone="neutral"><Clock className="h-3 w-3" />~{item.preparation_minutes} min</Badge>
            {item.is_available ? <Badge tone="teal">{item.available_quantity > 5 ? "In stock" : `Only ${item.available_quantity} left`}</Badge> : <Badge tone="red">Unavailable</Badge>}
          </div>
          <p className="mt-6 text-3xl font-semibold text-ink-900">{formatCurrency(item.price)}</p>
          <div className="mt-auto pt-6">
            {item.is_available ? (
              <div className="flex flex-wrap items-center gap-3">
                <QuantityStepper value={qty} min={1} max={max} onChange={setQty} label={item.name} />
                <Button onClick={() => add(false)}><ShoppingBag className="h-4 w-4" />Add to cart</Button>
                <Button variant="outline" onClick={() => add(true)}>Buy now</Button>
              </div>
            ) : <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">This item is currently unavailable and cannot be ordered.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
