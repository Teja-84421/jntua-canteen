import { CreditCard } from "lucide-react";
import { useState } from "react";

import { PaymentStatusBadge } from "../../components/StatusBadge";
import { EmptyState, ErrorState, PageLoader } from "../../components/ui/Feedback";
import { PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Pagination } from "../../components/ui/Pagination";
import { useAsync } from "../../hooks/useAsync";
import { paymentService } from "../../services/payments";
import { PAYMENT_STATUS, formatCurrency, formatDateTime } from "../../utils/format";

export default function SuperPaymentsPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const payments = useAsync(() => paymentService.list({ status: status || undefined, page }), [status, page]);
  return (
    <div>
      <PageHeader title="Payments" subtitle="Payment records and their server-verified status." />
      <select aria-label="Filter by payment status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input mb-4 w-52">
        <option value="">All statuses</option>{(["CREATED", "SUCCESS", "FAILED", "REFUND_PENDING"] as const).map((s) => <option key={s} value={s}>{PAYMENT_STATUS[s].label}</option>)}
      </select>
      {payments.loading ? <PageLoader /> : payments.error ? <ErrorState message={payments.error} onRetry={payments.reload} /> : payments.data?.results.length ? (
        <>
          <Table><thead><tr><Th>Order</Th><Th>Gateway order</Th><Th>Transaction</Th><Th>Amount</Th><Th>Status</Th><Th>Created</Th></tr></thead>
            <tbody>{payments.data.results.map((p) => (
              <tr key={p.id}><Td className="font-semibold text-ink-900">{p.order_number}</Td><Td className="font-mono text-xs text-ink-500">{p.gateway_order_id}</Td><Td className="font-mono text-xs text-ink-500">{p.gateway_payment_id || "—"}</Td><Td className="font-medium">{formatCurrency(p.amount)}</Td><Td><PaymentStatusBadge status={p.status} /></Td><Td className="whitespace-nowrap text-ink-500">{formatDateTime(p.created_at)}</Td></tr>))}</tbody></Table>
          <Pagination page={page} count={payments.data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No payments found" />}
    </div>
  );
}
