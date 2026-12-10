import { ScrollText } from "lucide-react";
import { useState } from "react";

import { EmptyState, ErrorState, PageLoader } from "../../components/ui/Feedback";
import { PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Pagination } from "../../components/ui/Pagination";
import { useAsync } from "../../hooks/useAsync";
import { useDebounce } from "../../hooks/useDebounce";
import { userAdminService } from "../../services/admin";
import { formatDateTime } from "../../utils/format";

export default function SuperLogsPage() {
  const [actionText, setActionText] = useState("");
  const action = useDebounce(actionText);
  const [page, setPage] = useState(1);
  const logs = useAsync(() => userAdminService.activityLogs({ action, page }), [action, page]);
  return (
    <div>
      <PageHeader title="Activity log" subtitle="Administrative actions across the platform." />
      <input aria-label="Filter by action" value={actionText} onChange={(e) => { setActionText(e.target.value); setPage(1); }} placeholder="Exact action, e.g. order.status" className="input mb-4 max-w-xs" />
      {logs.loading ? <PageLoader /> : logs.error ? <ErrorState message={logs.error} onRetry={logs.reload} /> : logs.data?.results.length ? (
        <>
          <Table><thead><tr><Th>When</Th><Th>Who</Th><Th>Action</Th><Th>Target</Th><Th>Details</Th></tr></thead>
            <tbody>{logs.data.results.map((l) => (
              <tr key={l.id}><Td className="whitespace-nowrap text-ink-500">{formatDateTime(l.created_at)}</Td><Td>{l.actor_email ?? "—"}</Td><Td className="font-mono text-xs">{l.action}</Td><Td>{l.target_type} {l.target_id && `#${l.target_id}`}</Td><Td className="max-w-[260px] truncate font-mono text-xs text-ink-400">{Object.keys(l.details).length ? JSON.stringify(l.details) : "—"}</Td></tr>))}</tbody></Table>
          <Pagination page={page} count={logs.data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={<ScrollText className="h-6 w-6" />} title="No activity found" />}
    </div>
  );
}
