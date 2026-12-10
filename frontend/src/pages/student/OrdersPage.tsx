import { ReceiptText } from "lucide-react";
import { useState } from "react";

import { OrderCard } from "../../components/OrderParts";
import { LinkButton } from "../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { PageHeader } from "../../components/ui/Layout";
import { Pagination } from "../../components/ui/Pagination";
import { useAsync } from "../../hooks/useAsync";
import { usePolling } from "../../hooks/usePolling";
import { orderService } from "../../services/orders";
import type { OrderStatus } from "../../types/api";
import { ORDER_STATUS } from "../../utils/format";

export default function OrdersPage() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [page, setPage] = useState(1);
  const orders = useAsync(() => orderService.list({ status, page }), [status, page]);
  usePolling(() => orders.reload(), 20000);

  const chip = (active: boolean) => `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${active ? "border-primary-500 bg-primary-500 text-white" : "border-line bg-white text-ink-700 hover:border-primary-300"}`;

  return (
    <div>
      <PageHeader title="My orders" subtitle="Track current orders and revisit past ones." />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="toolbar" aria-label="Filter by status">
        <button className={chip(status === "")} onClick={() => { setStatus(""); setPage(1); }}>All</button>
        {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => <button key={s} className={chip(status === s)} onClick={() => { setStatus(s); setPage(1); }}>{ORDER_STATUS[s].label}</button>)}
      </div>
      {orders.loading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        : orders.error ? <ErrorState message={orders.error} onRetry={orders.reload} />
        : orders.data && orders.data.results.length > 0 ? (
          <>
            <div className="space-y-3">{orders.data.results.map((o) => <OrderCard key={o.id} order={o} />)}</div>
            <Pagination page={page} count={orders.data.count} onChange={setPage} />
          </>
        ) : <EmptyState icon={<ReceiptText className="h-6 w-6" />} title="No orders here yet" message={status ? "No orders with this status." : "When you place an order it will show up here."} action={<LinkButton to="/menu">Browse menu</LinkButton>} />}
    </div>
  );
}
