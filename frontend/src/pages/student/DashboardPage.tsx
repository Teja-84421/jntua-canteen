import { ArrowRight, Bell, Receipt, Search, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { FoodCard } from "../../components/FoodCard";
import { OrderCard } from "../../components/OrderParts";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { LinkButton } from "../../components/ui/Button";
import { Section } from "../../components/ui/Layout";
import { useAuth } from "../../contexts/AuthContext";
import { useCart } from "../../contexts/CartContext";
import { useAsync } from "../../hooks/useAsync";
import { usePolling } from "../../hooks/usePolling";
import { foodService } from "../../services/food";
import { notificationService } from "../../services/notifications";
import { orderService } from "../../services/orders";
import { ACTIVE_STATUSES, formatCurrency, timeAgo } from "../../utils/format";

export default function DashboardPage() {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const categories = useAsync(() => foodService.categories(), []);
  // "Featured" = the newest items that are in stock right now (the backend has no separate featured flag).
  const featured = useAsync(() => foodService.items({ available: true, ordering: "-created_at" }), []);
  const orders = useAsync(() => orderService.list(), []);
  const announcements = useAsync(() => notificationService.announcements(), []);
  usePolling(() => orders.reload(), 15000);

  const active = useMemo(() => (orders.data?.results ?? []).filter((o) => ACTIVE_STATUSES.includes(o.status)), [orders.data]);
  // "Recently ordered" is derived from the student's real order history.
  const recent = useMemo(() => {
    const seen = new Map<number, { id: number; name: string; price: string }>();
    for (const o of orders.data?.results ?? []) {
      if (o.status === "CANCELLED") continue;
      for (const i of o.items) if (!seen.has(i.food_item)) seen.set(i.food_item, { id: i.food_item, name: i.item_name, price: i.unit_price });
    }
    return [...seen.values()].slice(0, 6);
  }, [orders.data]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/menu${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`);
  };

  return (
    <div>
      <section className="mb-8 overflow-hidden rounded-2xl bg-gradient-to-r from-primary-50 to-secondary-50 p-6 sm:p-8">
        <p className="text-sm font-medium text-primary-600">Good to see you</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Hi {user?.first_name}, what are you having today?</h1>
        <form onSubmit={submit} role="search" className="mt-5 flex max-w-xl gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search food" placeholder="Search dosa, meals, snacks…" className="input h-11 pl-9" />
          </div>
          <button className="h-11 rounded-lg bg-primary-500 px-5 text-sm font-medium text-white transition hover:bg-primary-600">Search</button>
        </form>
        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton to="/menu" variant="outline" size="sm"><UtensilsCrossed className="h-4 w-4" />Menu</LinkButton>
          <LinkButton to="/cart" variant="outline" size="sm"><ShoppingBag className="h-4 w-4" />Cart{itemCount > 0 && ` (${itemCount})`}</LinkButton>
          <LinkButton to="/orders" variant="outline" size="sm"><Receipt className="h-4 w-4" />Order history</LinkButton>
        </div>
      </section>

      {announcements.data?.results.slice(0, 2).map((a) => (
        <div key={a.id} className="mb-4 flex items-start gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4">
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
          <div><p className="text-sm font-semibold text-ink-900">{a.title}</p><p className="text-sm text-ink-700">{a.message}</p></div>
        </div>
      ))}

      {(orders.loading || active.length > 0) && (
        <Section title="Your current orders" action={<Link to="/orders" className="text-sm font-medium text-primary-600 hover:underline">All orders</Link>}>
          {orders.loading ? <Skeleton className="h-24" /> : <div className="space-y-3">{active.map((o) => <OrderCard key={o.id} order={o} />)}</div>}
        </Section>
      )}

      <Section title="Categories">
        {categories.loading ? <Skeleton className="h-10" /> : categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : (
          <div className="flex flex-wrap gap-2">
            {categories.data?.map((c) => (
              <Link key={c.id} to={`/menu?category=${c.id}`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:border-primary-300 hover:bg-primary-50">
                {c.name} <span className="text-ink-400">· {c.item_count}</span>
              </Link>
            ))}
            {categories.data?.length === 0 && <p className="text-sm text-ink-500">No categories yet.</p>}
          </div>
        )}
      </Section>

      <Section title="Fresh on the menu" action={<Link to="/menu" className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline">See all <ArrowRight className="h-4 w-4" /></Link>}>
        {featured.loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}</div>
        ) : featured.error ? <ErrorState message={featured.error} onRetry={featured.reload} /> : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{featured.data?.results.slice(0, 4).map((f) => <FoodCard key={f.id} item={f} />)}</div>
        )}
        {featured.data?.results.length === 0 && <p className="text-sm text-ink-500">Nothing is in stock right now. Please check back soon.</p>}
      </Section>

      {recent.length > 0 && (
        <Section title="Order again">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((r) => (
              <Link key={r.id} to={`/menu/${r.id}`} className="card flex items-center justify-between p-4 transition hover:border-primary-200">
                <span className="font-medium text-ink-900">{r.name}</span><span className="text-sm text-ink-500">{formatCurrency(r.price)}</span>
              </Link>
            ))}
          </div>
        </Section>
      )}
      {orders.data?.results[0] && <p className="text-xs text-ink-400">Last order {timeAgo(orders.data.results[0].created_at)}.</p>}
    </div>
  );
}
