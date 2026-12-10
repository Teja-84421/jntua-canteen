import { zodResolver } from "@hookform/resolvers/zod";
import { Megaphone, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button";
import { TextArea, TextInput } from "../../components/ui/Field";
import { EmptyState, ErrorState, PageLoader } from "../../components/ui/Feedback";
import { Badge, PageHeader } from "../../components/ui/Layout";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { announcementSchema, type AnnouncementFormInput } from "../../schemas/forms";
import { notificationService } from "../../services/notifications";
import { errorMessage } from "../../utils/errors";
import { timeAgo } from "../../utils/format";

export default function AdminAnnouncementsPage() {
  const toast = useToast();
  const list = useAsync(() => notificationService.announcements(), []);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AnnouncementFormInput>({ resolver: zodResolver(announcementSchema), defaultValues: { title: "", message: "" } });

  const create = handleSubmit(async (v) => {
    try { await notificationService.createAnnouncement(v); toast.success("Announcement published"); reset(); await list.reload(); } catch (e) { toast.error(errorMessage(e)); }
  });
  const deactivate = async (id: number) => {
    try { await notificationService.deactivateAnnouncement(id); await list.reload(); } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Announcements" subtitle="Messages shown to all students (e.g. holidays, special menu)." />
      <form onSubmit={create} noValidate className="card mb-6 space-y-4 p-5">
        <TextInput id="a-title" label="Title" error={errors.title?.message} {...register("title")} />
        <TextArea id="a-message" label="Message" error={errors.message?.message} {...register("message")} />
        <Button type="submit" loading={isSubmitting}>Publish</Button>
      </form>
      {list.loading ? <PageLoader /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.data?.results.length ? (
        <ul className="space-y-3">{list.data.results.map((a) => (
          <li key={a.id} className="card flex items-start gap-3 p-4"><Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
            <div className="min-w-0 flex-1"><p className="font-semibold text-ink-900">{a.title} {!a.is_active && <Badge>Hidden</Badge>}</p><p className="text-sm text-ink-700">{a.message}</p><p className="mt-1 text-xs text-ink-400">{timeAgo(a.created_at)}</p></div>
            {a.is_active && <Button size="sm" variant="ghost" aria-label="Hide announcement" className="text-red-600 hover:bg-red-50" onClick={() => void deactivate(a.id)}><Trash2 className="h-4 w-4" /></Button>}</li>))}</ul>
      ) : <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No announcements yet" />}
    </div>
  );
}
