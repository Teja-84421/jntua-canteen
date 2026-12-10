import { CheckCircle2, ChefHat, Clock, IndianRupee, PackageCheck, ShoppingBag } from "lucide-react";
import { useState } from "react";

import { AdminOrderModal } from "../../components/AdminOrderModal";
import { SalesChart, TopItemsChart } from "../../components/Charts";
import { itemsSummary } from "../../components/OrderParts";
import { OrderStatusBadge } from "../../components/StatusBadge";
import { LinkButton } from "../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { PageHeader, Section, StatCard } from "../../components/ui/Layout";
import { useAsync } from "../../hooks/useAsync";
import { usePolling } from "../../hooks/usePolling";
import { analyticsService } from "../../services/admin";
import { orderService } from "../../services/orders";
import type { Order } from "../../types/api";
import { formatCurrency, formatTime } from "../../utils/format";

export default function AdminDashboardPage() {
  const stats = useAsync(() => analyticsService.dashboard(), []);
  const sales = useAsync(() => analyticsService.sales("daily"), []);
  const top = useAsync(() => analyticsService.topItems(), []);
  const incoming = useAsync(() => orderService.list({ status: "CONFIRMED" }), []);
  const [selected, setSelected] = useState<Order | null>(null);
  usePolling(() => { void stats.reload(); void incoming.reload(); }, 15000);

  const refreshAll = () => { void stats.reload(); void incoming.reload(); };

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Today at the canteen" actions={<LinkButton to="/admin/scan" variant="outline" size="sm">Verify pickup</LinkButton>} />

      {stats.error ? <ErrorState message={stats.error} onRetry={stats.reload} /> : (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stats.loading || !stats.data ? [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />) : (
            <>
              <StatCard label="Orders today" value={stats.data.orders_today} icon={<ShoppingBag className="h-5 w-5" />} />
              <StatCard label="Today’s sales" value={formatCurrency(stats.data.revenue_today)} icon={<IndianRupee className="h-5 w-5" />} tone="teal" hint="Paid orders, not cancelled" />
              <StatCard label="Pending payment" value={stats.data.pending_payment} icon={<Clock className="h-5 w-5" />} tone="orange" />
              <StatCard label="To prepare" value={stats.data.to_prepare} icon={<ChefHat className="h-5 w-5" />} />
              <StatCard label="Ready for pickup" value={stats.data.ready_for_pickup} icon={<PackageCheck className="h-5 w-5" />} tone="teal" />
              <StatCard label="Completed today" value={stats.data.completed_today} icon={<CheckCircle2 className="h-5 w-5" />} tone="teal" />
            </>
          )}
        </div>
      )}

      <Section title="Incoming orders" action={<LinkButton to="/admin/orders" variant="ghost" size="sm">All orders</LinkButton>}>
        {incoming.loading ? <Skeleton className="h-24" /> : incoming.error ? <ErrorState message={incoming.error} onRetry={incoming.reload} />
          : incoming.data && incoming.data.results.length > 0 ? (
            <div className="space-y-2">
              {incoming.data.results.slice(0, 6).map((o) => (
                <button key={o.id} onClick={() => setSelected(o)} className="card flex w-full items-center gap-4 p-4 text-left transition hover:border-primary-200">
                  <div className="min-w-0 flex-1"><p className="font-semibold text-ink-900">{o.order_number} <span className="font-normal text-ink-500">· {o.customer_name}</span></p><p className="truncate text-sm text-ink-500">{itemsSummary(o)}</p></div>
                  <span className="hidden text-sm text-ink-500 sm:block">Pickup {formatTime(o.pickup_start)}</span><OrderStatusBadge status={o.status} />
                </button>
              ))}
            </div>
          ) : <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="No new paid orders" message="Confirmed orders waiting to be prepared will appear here." />}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-1 text-base font-semibold">Sales – last 7 days</h2>
          {sales.loading ? <Skeleton className="h-64" /> : sales.error ? <ErrorState message={sales.error} onRetry={sales.reload} /> : sales.data && sales.data.series.length ? <SalesChart report={sales.data} /> : <p className="py-10 text-center text-sm text-ink-500">No paid orders in this period yet.</p>}
        </section>
        <section className="card p-5">
          <h2 className="mb-1 text-base font-semibold">Popular items – last 30 days</h2>
          {top.loading ? <Skeleton className="h-64" /> : top.error ? <ErrorState message={top.error} onRetry={top.reload} /> : top.data && top.data.length ? <TopItemsChart items={top.data} /> : <p className="py-10 text-center text-sm text-ink-500">No sales yet.</p>}
        </section>
      </div>

      <AdminOrderModal order={selected} onClose={() => setSelected(null)} onChanged={refreshAll} />
    </div>
  );
}
