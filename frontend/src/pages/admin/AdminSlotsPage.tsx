import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, Plus, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { TextInput } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineError, PageLoader } from "../../components/ui/Feedback";
import { Badge, PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { slotSchema, type SlotFormInput } from "../../schemas/forms";
import { pickupService } from "../../services/pickups";
import type { PickupSlot } from "../../types/api";
import { errorMessage, parseError } from "../../utils/errors";
import { formatDate, formatTime, toISODate } from "../../utils/format";

function SlotForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SlotFormInput>({ resolver: zodResolver(slotSchema), defaultValues: { date: toISODate(tomorrow), start_time: "12:00", end_time: "12:30", capacity: "10" } });
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      await pickupService.createSlot({ date: v.date, start_time: v.start_time, end_time: v.end_time, capacity: Number(v.capacity) });
      toast.success("Pickup slot created");
      onSaved();
      onClose();
    } catch (e) { const p = parseError(e); setServerError(p.fields.non_field_errors ?? p.fields.date ?? Object.values(p.fields)[0] ?? p.message); }
  });
  return (
    <Modal open title="New pickup slot" onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button form="slot-form" type="submit" loading={isSubmitting}>Create slot</Button></>}>
      <form id="slot-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={serverError} />
        <TextInput id="sl-date" label="Date" type="date" error={errors.date?.message} {...register("date")} />
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="sl-start" label="Start" type="time" error={errors.start_time?.message} {...register("start_time")} />
          <TextInput id="sl-end" label="End" type="time" error={errors.end_time?.message} {...register("end_time")} />
        </div>
        <TextInput id="sl-cap" label="Capacity (orders)" inputMode="numeric" hint="Maximum number of orders for this slot." error={errors.capacity?.message} {...register("capacity")} />
      </form>
    </Modal>
  );
}

export default function AdminSlotsPage() {
  const toast = useToast();
  const [date, setDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<PickupSlot | null>(null);
  const slots = useAsync(() => pickupService.slots(date || undefined), [date]);
  // the API returns every slot ever created; unless a date is chosen, show today onwards
  const today = toISODate(new Date());
  const visible = (slots.data ?? []).filter((s) => !!date || s.date >= today);

  const toggle = async (s: PickupSlot) => {
    try { await pickupService.updateSlot(s.id, { is_active: !s.is_active }); await slots.reload(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async () => {
    if (!deleting) return;
    try { await pickupService.deleteSlot(deleting.id); toast.success("Slot deleted"); await slots.reload(); } catch (e) { toast.error(errorMessage(e)); }
    setDeleting(null);
  };

  return (
    <div>
      <PageHeader title="Pickup slots" subtitle="Students can only book active, upcoming slots that are not full." actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New slot</Button>} />
      <div className="mb-4 flex items-center gap-2"><label htmlFor="slot-date" className="text-sm text-ink-500">Show date</label><input id="slot-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input w-auto" />{date && <Button variant="ghost" size="sm" onClick={() => setDate("")}>Clear</Button>}</div>
      {slots.loading ? <PageLoader /> : slots.error ? <ErrorState message={slots.error} onRetry={slots.reload} /> : visible.length ? (
        <Table>
          <thead><tr><Th>Date</Th><Th>Time</Th><Th>Booked</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{visible.map((s) => (
            <tr key={s.id}><Td className="font-medium text-ink-900">{formatDate(s.date)}</Td><Td>{formatTime(s.start_time)} – {formatTime(s.end_time)}</Td>
              <Td><div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-line"><div className={`h-full ${s.booked_count >= s.capacity ? "bg-accent-500" : "bg-secondary-500"}`} style={{ width: `${Math.min(100, (s.booked_count / s.capacity) * 100)}%` }} /></div><span className="text-sm">{s.booked_count}/{s.capacity}</span></div></Td>
              <Td>{!s.is_active ? <Badge>Inactive</Badge> : s.booked_count >= s.capacity ? <Badge tone="orange">Full</Badge> : <Badge tone="green">Open</Badge>}</Td>
              <Td><div className="flex justify-end gap-1"><Button size="sm" variant="ghost" onClick={() => void toggle(s)}><Power className="h-4 w-4" />{s.is_active ? "Deactivate" : "Activate"}</Button><Button size="sm" variant="ghost" aria-label="Delete slot" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(s)}><Trash2 className="h-4 w-4" /></Button></div></Td></tr>))}</tbody>
        </Table>
      ) : <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="No pickup slots" message="Create slots so students can choose a pickup time." />}
      {creating && <SlotForm onClose={() => setCreating(false)} onSaved={() => void slots.reload()} />}
      <ConfirmDialog open={!!deleting} danger title="Delete this slot?" message="Slots that already have orders cannot be deleted; deactivate them instead." confirmLabel="Delete" onClose={() => setDeleting(null)} onConfirm={() => void remove()} />
    </div>
  );
}
