import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Boxes, History, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineError, PageLoader } from "../../components/ui/Feedback";
import { Badge, PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { stockAdjustSchema, type StockAdjustInput } from "../../schemas/forms";
import { inventoryService } from "../../services/admin";
import type { InventoryRow } from "../../types/api";
import { parseError } from "../../utils/errors";
import { formatDateTime } from "../../utils/format";

function AdjustModal({ row, onClose, onSaved }: { row: InventoryRow; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState(String(row.low_stock_threshold));
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<StockAdjustInput>({ resolver: zodResolver(stockAdjustSchema), defaultValues: { change: "", reason: "restock" } });
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      const t = Number(threshold);
      await inventoryService.adjust(row.food_item_id, { change: Number(v.change), reason: v.reason, low_stock_threshold: Number.isInteger(t) && t >= 0 ? t : undefined });
      toast.success(`Stock updated for ${row.food_item_name}`);
      onSaved();
      onClose();
    } catch (e) { setServerError(parseError(e).message); }
  });
  return (
    <Modal open title={`Adjust stock · ${row.food_item_name}`} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button form="stock-form" type="submit" loading={isSubmitting}>Update stock</Button></>}>
      <form id="stock-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-ink-500">Current stock: <strong className="text-ink-900">{row.quantity}</strong>. Use a positive number to add stock and a negative number to remove it.</p>
        <InlineError message={serverError} />
        <TextInput id="s-change" label="Change" inputMode="numeric" placeholder="+20 or -3" error={errors.change?.message} {...register("change")} />
        <TextInput id="s-reason" label="Reason" error={errors.reason?.message} {...register("reason")} />
        <TextInput id="s-threshold" label="Low-stock warning at" inputMode="numeric" value={threshold} onChange={(e) => setThreshold(e.target.value)} hint="Items at or below this level are flagged." />
      </form>
    </Modal>
  );
}

export default function AdminInventoryPage() {
  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null);
  const stock = useAsync(() => inventoryService.list(lowOnly, page), [lowOnly, page]);
  const lowCount = useAsync(() => inventoryService.list(true, 1), []);
  const history = useAsync(() => inventoryService.movements(undefined, page), [page, tab]);
  const tabClass = (a: boolean) => `border-b-2 px-4 py-2 text-sm font-medium ${a ? "border-primary-500 text-primary-700" : "border-transparent text-ink-500 hover:text-ink-900"}`;
  const refresh = () => { void stock.reload(); void lowCount.reload(); };

  return (
    <div>
      <PageHeader title="Inventory" subtitle="Current stock and the full history of changes." />
      {lowCount.data && lowCount.data.count > 0 && (
        <div role="alert" className="mb-4 flex items-center gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-accent-600" /><span><strong>{lowCount.data.count}</strong> item{lowCount.data.count > 1 ? "s are" : " is"} low on stock: {lowCount.data.results.slice(0, 4).map((r) => r.food_item_name).join(", ")}{lowCount.data.count > 4 ? "…" : ""}</span>
        </div>
      )}
      <div className="mb-4 flex items-center justify-between border-b border-line">
        <div role="tablist" className="flex">
          <button role="tab" aria-selected={tab === "stock"} className={tabClass(tab === "stock")} onClick={() => { setTab("stock"); setPage(1); }}>Current stock</button>
          <button role="tab" aria-selected={tab === "history"} className={tabClass(tab === "history")} onClick={() => { setTab("history"); setPage(1); }}><History className="mr-1 inline h-4 w-4" />History</button>
        </div>
        {tab === "stock" && <label className="mb-1 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 rounded border-line" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1); }} />Low stock only</label>}
      </div>

      {tab === "stock" ? (stock.loading ? <PageLoader /> : stock.error ? <ErrorState message={stock.error} onRetry={stock.reload} /> : stock.data && stock.data.results.length ? (
        <>
          <Table>
            <thead><tr><Th>Item</Th><Th>Category</Th><Th>In stock</Th><Th>Warning at</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>{stock.data.results.map((r) => (
              <tr key={r.food_item_id}><Td className="font-medium text-ink-900">{r.food_item_name}</Td><Td className="text-ink-500">{r.category_name}</Td><Td className="text-base font-semibold">{r.quantity}</Td><Td className="text-ink-500">{r.low_stock_threshold}</Td>
                <Td>{r.quantity === 0 ? <Badge tone="red">Out of stock</Badge> : r.is_low ? <Badge tone="orange">Low stock</Badge> : <Badge tone="green">OK</Badge>}</Td>
                <Td><div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => setAdjusting(r)}><SlidersHorizontal className="h-4 w-4" />Adjust</Button></div></Td></tr>))}</tbody>
          </Table>
          <Pagination page={page} count={stock.data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={<Boxes className="h-6 w-6" />} title={lowOnly ? "Nothing is low on stock" : "No inventory yet"} message={lowOnly ? undefined : "Add food items first; each gets a stock record."} />)
      : history.loading ? <PageLoader /> : history.error ? <ErrorState message={history.error} onRetry={history.reload} /> : history.data && history.data.results.length ? (
        <>
          <Table>
            <thead><tr><Th>When</Th><Th>Item</Th><Th>Change</Th><Th>Stock after</Th><Th>Reason</Th></tr></thead>
            <tbody>{history.data.results.map((m) => (
              <tr key={m.id}><Td className="whitespace-nowrap text-ink-500">{formatDateTime(m.created_at)}</Td><Td className="font-medium text-ink-900">{m.food_item_name}</Td>
                <Td className={m.change > 0 ? "font-semibold text-emerald-700" : "font-semibold text-red-600"}>{m.change > 0 ? `+${m.change}` : m.change}</Td><Td>{m.quantity_after}</Td><Td className="text-ink-500">{m.reason}</Td></tr>))}</tbody>
          </Table>
          <Pagination page={page} count={history.data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={<History className="h-6 w-6" />} title="No stock changes yet" />}

      {adjusting && <AdjustModal row={adjusting} onClose={() => setAdjusting(null)} onSaved={refresh} />}
    </div>
  );
}
