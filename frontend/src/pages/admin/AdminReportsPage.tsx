import { useState } from "react";

import { SalesChart, TopItemsChart, bucketLabel } from "../../components/Charts";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { PageHeader, StatCard, Table, Td, Th } from "../../components/ui/Layout";
import { IndianRupee, Receipt, TrendingUp } from "lucide-react";
import { useAsync } from "../../hooks/useAsync";
import { analyticsService } from "../../services/admin";
import type { SalesPeriod } from "../../types/api";
import { formatCurrency, toISODate } from "../../utils/format";

const DAYS: Record<SalesPeriod, number> = { daily: 7, weekly: 56, monthly: 365 };
const LABEL: Record<SalesPeriod, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

const rangeFor = (period: SalesPeriod) => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - DAYS[period]);
  return { start: toISODate(start), end: toISODate(end) };
};

export default function AdminReportsPage() {
  const [period, setPeriod] = useState<SalesPeriod>("daily");
  const [range, setRange] = useState(rangeFor("daily"));
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const report = useAsync(() => analyticsService.sales(period, range.start, range.end), [period, range.start, range.end]);
  const top = useAsync(() => analyticsService.topItems(range.start, range.end), [range.start, range.end]);

  const changePeriod = (p: SalesPeriod) => { setPeriod(p); setRange(rangeFor(p)); };
  const tab = (a: boolean) => `rounded-lg px-4 py-2 text-sm font-medium transition ${a ? "bg-primary-500 text-white" : "bg-white text-ink-700 border border-line hover:border-primary-300"}`;
  const totals = report.data?.totals;
  const avg = totals && totals.orders > 0 ? Number(totals.revenue) / totals.orders : 0;

  return (
    <div>
      <PageHeader title="Reports" subtitle="Sales from paid, non-cancelled orders." />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Report period">{(Object.keys(LABEL) as SalesPeriod[]).map((p) => <button key={p} role="tab" aria-selected={period === p} className={tab(period === p)} onClick={() => changePeriod(p)}>{LABEL[p]}</button>)}</div>
        <label className="text-sm text-ink-500">From<input type="date" value={range.start} max={range.end} onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))} className="input ml-2 inline-block w-auto" /></label>
        <label className="text-sm text-ink-500">To<input type="date" value={range.end} min={range.start} onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))} className="input ml-2 inline-block w-auto" /></label>
      </div>

      {report.error ? <ErrorState message={report.error} onRetry={report.reload} /> : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            {report.loading || !totals ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />) : (
              <>
                <StatCard label="Total sales" value={formatCurrency(totals.revenue)} icon={<IndianRupee className="h-5 w-5" />} tone="teal" />
                <StatCard label="Orders" value={totals.orders} icon={<Receipt className="h-5 w-5" />} />
                <StatCard label="Average order value" value={formatCurrency(avg)} icon={<TrendingUp className="h-5 w-5" />} tone="orange" />
              </>
            )}
          </div>
          <section className="card mb-6 p-5">
            <div className="mb-2 flex items-center justify-between"><h2 className="text-base font-semibold">{LABEL[period]} {metric === "revenue" ? "sales" : "orders"}</h2>
              <div className="flex gap-1">{(["revenue", "orders"] as const).map((m) => <button key={m} onClick={() => setMetric(m)} aria-pressed={metric === m} className={`rounded-md px-3 py-1 text-xs font-medium ${metric === m ? "bg-primary-50 text-primary-700" : "text-ink-500 hover:bg-canvas"}`}>{m === "revenue" ? "Sales" : "Orders"}</button>)}</div></div>
            {report.loading ? <Skeleton className="h-64" /> : report.data && report.data.series.length ? <SalesChart report={report.data} metric={metric} height={280} /> : <p className="py-12 text-center text-sm text-ink-500">No paid orders in this date range.</p>}
          </section>
          {report.data && report.data.series.length > 0 && (
            <div className="mb-6"><Table><thead><tr><Th>Period</Th><Th>Orders</Th><Th>Sales</Th></tr></thead>
              <tbody>{report.data.series.map((s) => <tr key={s.bucket}><Td>{period === "weekly" ? `Week of ${bucketLabel(period, s.bucket)}` : bucketLabel(period, s.bucket)}</Td><Td>{s.orders}</Td><Td className="font-medium">{formatCurrency(s.revenue)}</Td></tr>)}</tbody></Table></div>
          )}
        </>
      )}

      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold">Popular food items</h2>
        {top.loading ? <Skeleton className="h-64" /> : top.error ? <ErrorState message={top.error} onRetry={top.reload} /> : top.data && top.data.length ? (
          <div className="grid gap-6 lg:grid-cols-2"><TopItemsChart items={top.data} />
            <Table><thead><tr><Th>Item</Th><Th>Sold</Th><Th>Sales</Th></tr></thead><tbody>{top.data.map((t) => <tr key={t.food_item_id}><Td className="font-medium text-ink-900">{t.name}</Td><Td>{t.quantity_sold}</Td><Td>{formatCurrency(t.revenue)}</Td></tr>)}</tbody></Table></div>
        ) : <p className="py-10 text-center text-sm text-ink-500">No items sold in this date range.</p>}
      </section>
    </div>
  );
}
