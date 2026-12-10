import { ReceiptText, Search } from "lucide-react";
import { useState } from "react";

import { useAsync } from "../hooks/useAsync";
import { useDebounce } from "../hooks/useDebounce";
import { usePolling } from "../hooks/usePolling";
import { orderService } from "../services/orders";
import type { Order, OrderStatus } from "../types/api";
import { ORDER_STATUS, formatCurrency, formatDate, formatTime } from "../utils/format";
import { itemsSummary } from "./OrderParts";
import { AdminOrderModal } from "./AdminOrderModal";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { EmptyState, ErrorState, PageLoader } from "./ui/Feedback";
import { Table, Td, Th } from "./ui/Layout";
import { Pagination } from "./ui/Pagination";

/** Filterable, auto-refreshing order table used by the canteen admin (with actions) and super admin (read only). */
export function OrdersBoard({ readOnly = false, initialStatus = "" }: { readOnly?: boolean; initialStatus?: OrderStatus | "" }) {
  const [status, setStatus] = useState<OrderStatus | "">(initialStatus);
  const [date, setDate] = useState("");
  const [searchText, setSearchText] = useState("");
  const search = useDebounce(searchText);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Order | null>(null);
  const orders = useAsync(() => orderService.list({ status, date, search, page }), [status, date, search, page]);
  usePolling(() => orders.reload(), 15000);

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input aria-label="Search orders" value={searchText} onChange={(e) => { setSearchText(e.target.value); setPage(1); }} placeholder="Order number or student email" className="input pl-9" />
        </div>
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as OrderStatus | ""); setPage(1); }} className="input">
          <option value="">All statuses</option>
          {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <option key={s} value={s}>{ORDER_STATUS[s].label}</option>)}
        </select>
        <input aria-label="Pickup date" type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} className="input" />
      </div>

      {orders.loading ? <PageLoader /> : orders.error ? <ErrorState message={orders.error} onRetry={orders.reload} />
        : orders.data && orders.data.results.length > 0 ? (
          <>
            <Table>
              <thead><tr><Th>Order</Th><Th>Student</Th><Th>Items</Th><Th>Pickup</Th><Th>Total</Th><Th>Status</Th><Th>Payment</Th></tr></thead>
              <tbody>
                {orders.data.results.map((o) => (
                  <tr key={o.id} onClick={() => setSelected(o)} className="cursor-pointer transition hover:bg-primary-50/40">
                    <Td><button className="font-semibold text-primary-700 hover:underline" onClick={(e) => { e.stopPropagation(); setSelected(o); }}>{o.order_number}</button></Td>
                    <Td><span className="block">{o.customer_name}</span><span className="text-xs text-ink-400">{o.customer_email}</span></Td>
                    <Td className="max-w-[220px] truncate text-ink-500">{itemsSummary(o)}</Td>
                    <Td className="whitespace-nowrap">{formatDate(o.pickup_date)}<span className="block text-xs text-ink-400">{formatTime(o.pickup_start)}</span></Td>
                    <Td className="font-medium">{formatCurrency(o.total_amount)}</Td>
                    <Td><OrderStatusBadge status={o.status} /></Td>
                    <Td><PaymentStatusBadge status={o.payment_status} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} count={orders.data.count} onChange={setPage} />
          </>
        ) : <EmptyState icon={<ReceiptText className="h-6 w-6" />} title="No orders found" message="Try changing the filters." />}

      <AdminOrderModal order={selected} readOnly={readOnly} onClose={() => setSelected(null)} onChanged={() => void orders.reload()} />
    </div>
  );
}
