import { CreditCard, IndianRupee, ShoppingBag, UserCheck, UserX, Users } from "lucide-react";

import { CountBars } from "../../components/Charts";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { PageHeader, StatCard } from "../../components/ui/Layout";
import { useAsync } from "../../hooks/useAsync";
import { analyticsService } from "../../services/admin";
import { ORDER_STATUS, PAYMENT_STATUS, formatCurrency } from "../../utils/format";
import type { OrderStatus, PaymentStatus } from "../../types/api";

export default function SuperDashboardPage() {
  const stats = useAsync(() => analyticsService.platform(), []);
  const s = stats.data;
  const orderBars = s ? (Object.keys(ORDER_STATUS) as OrderStatus[]).map((k) => ({ name: ORDER_STATUS[k].label, value: s.orders_by_status[k] ?? 0 })) : [];
  const payBars = s ? (Object.keys(s.payments_by_status) as PaymentStatus[]).map((k) => ({ name: PAYMENT_STATUS[k]?.label ?? k, value: s.payments_by_status[k] })) : [];

  return (
    <div>
      <PageHeader title="Platform overview" subtitle="Everything across the whole platform." />
      {stats.error ? <ErrorState message={stats.error} onRetry={stats.reload} /> : (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {!s ? [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />) : (
              <>
                <StatCard label="Students" value={s.students} icon={<Users className="h-5 w-5" />} />
                <StatCard label="Canteen admins" value={s.canteen_admins} icon={<UserCheck className="h-5 w-5" />} tone="teal" />
                <StatCard label="Inactive accounts" value={s.inactive_users} icon={<UserX className="h-5 w-5" />} tone="orange" />
                <StatCard label="Total orders" value={s.total_orders} icon={<ShoppingBag className="h-5 w-5" />} hint={`${s.last_7_days_orders} in the last 7 days`} />
                <StatCard label="Total sales" value={formatCurrency(s.total_revenue)} icon={<IndianRupee className="h-5 w-5" />} tone="teal" hint="Paid, not cancelled" />
                <StatCard label="Payments recorded" value={Object.values(s.payments_by_status).reduce((a, b) => a + b, 0)} icon={<CreditCard className="h-5 w-5" />} />
              </>
            )}
          </div>
          {s && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card p-5"><h2 className="mb-2 text-base font-semibold">Orders by status</h2><CountBars data={orderBars} /></section>
              <section className="card p-5"><h2 className="mb-2 text-base font-semibold">Payments by status</h2>{payBars.length ? <CountBars data={payBars} color="orange" /> : <p className="py-10 text-center text-sm text-ink-500">No payments yet.</p>}</section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
