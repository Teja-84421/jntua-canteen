import { zodResolver } from "@hookform/resolvers/zod";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { SelectInput, TextInput } from "../../components/ui/Field";
import { InlineError } from "../../components/ui/Feedback";
import { PageHeader } from "../../components/ui/Layout";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { changePasswordSchema, profileSchema, type ChangePasswordInput, type ProfileInput } from "../../schemas/auth";
import { authService } from "../../services/auth";
import { parseError } from "../../utils/errors";

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { first_name: user?.first_name ?? "", last_name: user?.last_name ?? "", phone: user?.phone ?? "", department: user?.profile?.department ?? "", year_of_study: user?.profile?.year_of_study ? String(user.profile.year_of_study) : "" },
  });
  const pwForm = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema), defaultValues: { old_password: "", new_password: "", confirm: "" } });

  if (!user) return null;

  const saveProfile = profileForm.handleSubmit(async (values) => {
    setProfileError(null);
    try {
      setUser(await authService.updateProfile(values));
      toast.success("Profile updated");
    } catch (e) {
      const p = parseError(e);
      const field = (["first_name", "last_name", "phone", "department", "year_of_study"] as const).find((f) => p.fields[f]);
      if (field) profileForm.setError(field, { message: p.fields[field] });
      else setProfileError(p.message);
    }
  });

  const savePassword = pwForm.handleSubmit(async (values) => {
    setPwError(null);
    try {
      await authService.changePassword(values.old_password, values.new_password);
      toast.success("Password changed");
      pwForm.reset();
    } catch (e) {
      const p = parseError(e);
      if (p.fields.old_password) pwForm.setError("old_password", { message: p.fields.old_password });
      else if (p.fields.new_password) pwForm.setError("new_password", { message: p.fields.new_password });
      else setPwError(p.message);
    }
  });

  const pe = profileForm.formState.errors;
  const we = pwForm.formState.errors;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="My profile" subtitle={user.email} actions={<Button variant="outline" size="sm" onClick={async () => { await logout(); navigate("/login", { replace: true }); }}><LogOut className="h-4 w-4" />Sign out</Button>} />
      <form onSubmit={saveProfile} noValidate className="card mb-6 space-y-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Personal details</h2>
        <InlineError message={profileError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="first_name" label="First name" error={pe.first_name?.message} {...profileForm.register("first_name")} />
          <TextInput id="last_name" label="Last name" error={pe.last_name?.message} {...profileForm.register("last_name")} />
          <TextInput id="phone" label="Mobile" inputMode="numeric" maxLength={10} error={pe.phone?.message} {...profileForm.register("phone")} />
          <TextInput id="roll" label="Roll number" value={user.roll_number ?? "—"} disabled readOnly hint="Roll numbers can’t be changed." />
          <TextInput id="department" label="Department" error={pe.department?.message} {...profileForm.register("department")} />
          <SelectInput id="year_of_study" label="Year" error={pe.year_of_study?.message} {...profileForm.register("year_of_study")}>
            <option value="">Select</option>{[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </SelectInput>
        </div>
        <Button type="submit" loading={profileForm.formState.isSubmitting}>Save changes</Button>
      </form>

      <form onSubmit={savePassword} noValidate className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Change password</h2>
        <InlineError message={pwError} />
        <TextInput id="old_password" label="Current password" type="password" autoComplete="current-password" error={we.old_password?.message} {...pwForm.register("old_password")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="new_password" label="New password" type="password" autoComplete="new-password" error={we.new_password?.message} {...pwForm.register("new_password")} />
          <TextInput id="confirm" label="Confirm new password" type="password" autoComplete="new-password" error={we.confirm?.message} {...pwForm.register("confirm")} />
        </div>
        <Button type="submit" variant="outline" loading={pwForm.formState.isSubmitting}>Update password</Button>
      </form>
    </div>
  );
}
