import { Bell, CheckCheck, CreditCard, Megaphone, Package } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { PageHeader } from "../../components/ui/Layout";
import { Pagination } from "../../components/ui/Pagination";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { usePolling } from "../../hooks/usePolling";
import { notificationService } from "../../services/notifications";
import type { Notification } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { timeAgo } from "../../utils/format";

const ICON: Record<Notification["kind"], typeof Bell> = { ORDER: Package, PAYMENT: CreditCard, STOCK: Package, SYSTEM: Bell };

export default function NotificationsPage() {
  const [tab, setTab] = useState<"notifications" | "announcements">("notifications");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const toast = useToast();
  const list = useAsync(() => notificationService.list({ page }), [page]);
  const announcements = useAsync(() => notificationService.announcements(), []);
  usePolling(() => list.reload(), 20000, tab === "notifications");

  const open = async (n: Notification) => {
    try {
      if (!n.is_read) await notificationService.markRead(n.id);
    } catch (e) { toast.error(errorMessage(e)); }
    if (n.order) navigate(`/orders/${n.order}`);
    else await list.reload();
  };
  const readAll = async () => {
    try { await notificationService.markAllRead(); await list.reload(); toast.success("All caught up"); } catch (e) { toast.error(errorMessage(e)); }
  };
  const tabClass = (a: boolean) => `border-b-2 px-4 py-2 text-sm font-medium ${a ? "border-primary-500 text-primary-700" : "border-transparent text-ink-500 hover:text-ink-900"}`;
  const unread = list.data?.results.some((n) => !n.is_read);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" actions={tab === "notifications" && unread ? <Button variant="outline" size="sm" onClick={() => void readAll()}><CheckCheck className="h-4 w-4" />Mark all read</Button> : undefined} />
      <div className="mb-4 flex border-b border-line" role="tablist">
        <button role="tab" aria-selected={tab === "notifications"} className={tabClass(tab === "notifications")} onClick={() => setTab("notifications")}>Updates</button>
        <button role="tab" aria-selected={tab === "announcements"} className={tabClass(tab === "announcements")} onClick={() => setTab("announcements")}>Announcements</button>
      </div>

      {tab === "notifications" ? (
        list.loading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
        : list.error ? <ErrorState message={list.error} onRetry={list.reload} />
        : list.data && list.data.results.length > 0 ? (
          <>
            <ul className="space-y-2">
              {list.data.results.map((n) => {
                const Icon = ICON[n.kind];
                return (
                  <li key={n.id}>
                    <button onClick={() => void open(n)} className={`card flex w-full items-start gap-3 p-4 text-left transition hover:border-primary-200 ${n.is_read ? "" : "border-primary-200 bg-primary-50/40"}`}>
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600"><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="font-medium text-ink-900">{n.title}</span>{!n.is_read && <span className="h-2 w-2 rounded-full bg-accent-500" aria-label="Unread" />}</span><span className="block text-sm text-ink-500">{n.message}</span></span>
                      <span className="shrink-0 text-xs text-ink-400">{timeAgo(n.created_at)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pagination page={page} count={list.data.count} onChange={setPage} />
          </>
        ) : <EmptyState icon={<Bell className="h-6 w-6" />} title="No notifications yet" message="Order and payment updates will appear here." />
      ) : announcements.loading ? <Skeleton className="h-24" />
        : announcements.error ? <ErrorState message={announcements.error} onRetry={announcements.reload} />
        : announcements.data && announcements.data.results.length > 0 ? (
          <ul className="space-y-3">{announcements.data.results.map((a) => (
            <li key={a.id} className="card flex gap-3 p-4"><Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" /><div><p className="font-semibold text-ink-900">{a.title}</p><p className="text-sm text-ink-700">{a.message}</p><p className="mt-1 text-xs text-ink-400">{timeAgo(a.created_at)}</p></div></li>
          ))}</ul>
        ) : <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No announcements" message="Canteen announcements will show up here." />}
    </div>
  );
}
