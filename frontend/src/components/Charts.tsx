import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { SalesPeriod, SalesReport, TopItem } from "../types/api";
import { formatCurrency } from "../utils/format";

const COLORS = { primary: "#527DA8", teal: "#78A995", orange: "#E8B66D", grid: "#E5EAF0", axis: "#8A93A0" };

export function bucketLabel(period: SalesPeriod, bucket: string): string {
  const [y, m, d] = bucket.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (period === "monthly") return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function SalesChart({ report, metric = "revenue", height = 260 }: { report: SalesReport; metric?: "revenue" | "orders"; height?: number }) {
  const data = report.series.map((s) => ({ label: bucketLabel(report.period, s.bucket), revenue: Number(s.revenue), orders: s.orders }));
  const Chart = report.period === "daily" && metric === "revenue" ? LineChart : BarChart;
  return (
    <div style={{ height }} role="img" aria-label={`${metric} chart, ${report.period}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <Chart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip formatter={(v) => (metric === "revenue" ? formatCurrency(Number(v)) : String(v))} cursor={{ fill: "#EEF3F8" }} />
          {Chart === LineChart
            ? <Line type="monotone" dataKey={metric} stroke={COLORS.primary} strokeWidth={2.5} dot={{ r: 3 }} name={metric === "revenue" ? "Sales" : "Orders"} />
            : <Bar dataKey={metric} fill={metric === "revenue" ? COLORS.primary : COLORS.teal} radius={[6, 6, 0, 0]} name={metric === "revenue" ? "Sales" : "Orders"} />}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}

export function TopItemsChart({ items, height = 260 }: { items: TopItem[]; height?: number }) {
  const data = items.slice(0, 6).map((i) => ({ name: i.name.length > 16 ? `${i.name.slice(0, 15)}…` : i.name, sold: i.quantity_sold }));
  return (
    <div style={{ height }} role="img" aria-label="Most popular items chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} horizontal={false} />
          <XAxis type="number" tick={{ fill: COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={112} tick={{ fill: "#394454", fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "#F0F6F3" }} />
          <Bar dataKey="sold" name="Sold" fill={COLORS.teal} radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountBars({ data, color = "primary", height = 220 }: { data: { name: string; value: number }[]; color?: "primary" | "orange"; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label="Distribution chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis dataKey="name" tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={{ fill: COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: "#EEF3F8" }} />
          <Bar dataKey="value" name="Count" fill={color === "primary" ? COLORS.primary : COLORS.orange} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
