import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Power, Search, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { SelectInput, TextInput } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineError, PageLoader } from "../../components/ui/Feedback";
import { Badge, PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { useDebounce } from "../../hooks/useDebounce";
import { staffSchema, type StaffFormInput } from "../../schemas/forms";
import { userAdminService } from "../../services/admin";
import type { Role, User } from "../../types/api";
import { errorMessage, parseError } from "../../utils/errors";
import { formatDateTime } from "../../utils/format";

const TABS: { role: Role; label: string }[] = [{ role: "STUDENT", label: "Students" }, { role: "CANTEEN_ADMIN", label: "Canteen admins" }, { role: "SUPER_ADMIN", label: "Super admins" }];

function StaffForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<StaffFormInput>({ resolver: zodResolver(staffSchema), defaultValues: { first_name: "", last_name: "", email: "", role: "CANTEEN_ADMIN", password: "", password_confirm: "" } });
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      await userAdminService.createStaff(v);
      toast.success("Account created");
      onSaved();
      onClose();
    } catch (e) {
      const p = parseError(e);
      const f = (["email", "password", "first_name", "role"] as const).find((k) => p.fields[k]);
      if (f) setError(f, { message: p.fields[f] });
      else setServerError(p.message);
    }
  });
  return (
    <Modal open title="New staff account" onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button form="staff-form" type="submit" loading={isSubmitting}>Create account</Button></>}>
      <form id="staff-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={serverError} />
        <div className="grid grid-cols-2 gap-3"><TextInput id="st-first" label="First name" error={errors.first_name?.message} {...register("first_name")} /><TextInput id="st-last" label="Last name" {...register("last_name")} /></div>
        <TextInput id="st-email" label="Email" type="email" error={errors.email?.message} {...register("email")} />
        <SelectInput id="st-role" label="Role" {...register("role")}><option value="CANTEEN_ADMIN">Canteen admin</option><option value="SUPER_ADMIN">Super admin</option></SelectInput>
        <TextInput id="st-pass" label="Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register("password")} />
        <TextInput id="st-pass2" label="Confirm password" type="password" autoComplete="new-password" error={errors.password_confirm?.message} {...register("password_confirm")} />
      </form>
    </Modal>
  );
}

export default function SuperUsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [role, setRole] = useState<Role>("STUDENT");
  const [searchText, setSearchText] = useState("");
  const search = useDebounce(searchText);
  const [active, setActive] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const users = useAsync(() => userAdminService.list({ role, search, is_active: active, page }), [role, search, active, page]);

  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    try { await userAdminService.setActive(target.id, !target.is_active); toast.success(target.is_active ? "Account deactivated" : "Account activated"); await users.reload(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); setTarget(null); }
  };
  const tab = (a: boolean) => `border-b-2 px-4 py-2 text-sm font-medium ${a ? "border-primary-500 text-primary-700" : "border-transparent text-ink-500 hover:text-ink-900"}`;

  return (
    <div>
      <PageHeader title="Users" subtitle="Activate or deactivate accounts. Deactivated users cannot sign in." actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New staff account</Button>} />
      <div className="mb-4 flex border-b border-line" role="tablist">{TABS.map((t) => <button key={t.role} role="tab" aria-selected={role === t.role} className={tab(role === t.role)} onClick={() => { setRole(t.role); setPage(1); }}>{t.label}</button>)}</div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" /><input aria-label="Search users" value={searchText} onChange={(e) => { setSearchText(e.target.value); setPage(1); }} placeholder="Search name, email or roll number" className="input pl-9" /></div>
        <select aria-label="Account status" value={active} onChange={(e) => { setActive(e.target.value as "" | "true" | "false"); setPage(1); }} className="input sm:w-44"><option value="">All accounts</option><option value="true">Active</option><option value="false">Deactivated</option></select>
      </div>
      {users.loading ? <PageLoader /> : users.error ? <ErrorState message={users.error} onRetry={users.reload} /> : users.data?.results.length ? (
        <>
          <Table>
            <thead><tr><Th>Name</Th><Th>Email</Th>{role === "STUDENT" && <Th>Roll no.</Th>}<Th>Joined</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>{users.data.results.map((u) => (
              <tr key={u.id}><Td className="font-medium text-ink-900">{u.first_name} {u.last_name}</Td><Td className="text-ink-500">{u.email}</Td>{role === "STUDENT" && <Td>{u.roll_number ?? "—"}</Td>}<Td className="whitespace-nowrap text-ink-500">{formatDateTime(u.date_joined)}</Td>
                <Td>{u.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}</Td>
                <Td><div className="flex justify-end"><Button size="sm" variant="ghost" disabled={u.id === me?.id} onClick={() => setTarget(u)} aria-label={`${u.is_active ? "Deactivate" : "Activate"} ${u.email}`}><Power className="h-4 w-4" />{u.is_active ? "Deactivate" : "Activate"}</Button></div></Td></tr>))}</tbody>
          </Table>
          <Pagination page={page} count={users.data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={<Users className="h-6 w-6" />} title="No users found" message="Try a different search or filter." />}
      {creating && <StaffForm onClose={() => setCreating(false)} onSaved={() => void users.reload()} />}
      <ConfirmDialog open={!!target} danger={!!target?.is_active} loading={busy} title={target?.is_active ? "Deactivate account?" : "Activate account?"} confirmLabel={target?.is_active ? "Deactivate" : "Activate"}
        message={target?.is_active ? `${target.email} will no longer be able to sign in.` : `${target?.email} will be able to sign in again.`} onClose={() => setTarget(null)} onConfirm={() => void confirm()} />
    </div>
  );
}
