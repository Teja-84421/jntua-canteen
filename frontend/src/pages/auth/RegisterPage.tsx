import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { TextInput, SelectInput } from "../../components/ui/Field";
import { InlineError } from "../../components/ui/Feedback";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { registerSchema, type RegisterInput } from "../../schemas/auth";
import { authService } from "../../services/auth";
import { parseError } from "../../utils/errors";

const FIELDS: (keyof RegisterInput)[] = ["first_name", "last_name", "email", "roll_number", "phone", "department", "year_of_study", "password", "password_confirm"];

export default function RegisterPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { first_name: "", last_name: "", email: "", roll_number: "", phone: "", department: "", year_of_study: "", password: "", password_confirm: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await authService.register(values);
    } catch (e) {
      const parsed = parseError(e);
      let mapped = false;
      for (const [name, message] of Object.entries(parsed.fields)) {
        if ((FIELDS as string[]).includes(name)) { setError(name as keyof RegisterInput, { message }); mapped = true; }
      }
      if (!mapped) setServerError(parsed.message);
      return;
    }
    try {
      await login({ email: values.email, password: values.password });
      toast.success("Account created. Welcome!");
      navigate("/", { replace: true });
    } catch {
      toast.success("Account created. Please sign in.");
      navigate("/login", { replace: true });
    }
  });

  return (
    <div className="card p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="mt-1 text-sm text-ink-500">Student registration. It takes less than a minute.</p>
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <InlineError message={serverError} />
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="first_name" label="First name" required autoComplete="given-name" error={errors.first_name?.message} {...register("first_name")} />
          <TextInput id="last_name" label="Last name" autoComplete="family-name" error={errors.last_name?.message} {...register("last_name")} />
        </div>
        <TextInput id="email" label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register("email")} />
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="roll_number" label="Roll number" placeholder="21001A0501" error={errors.roll_number?.message} {...register("roll_number")} />
          <TextInput id="phone" label="Mobile" inputMode="numeric" maxLength={10} placeholder="9876543210" error={errors.phone?.message} {...register("phone")} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextInput id="department" label="Department" placeholder="CSE" error={errors.department?.message} {...register("department")} />
          <SelectInput id="year_of_study" label="Year" error={errors.year_of_study?.message} {...register("year_of_study")}>
            <option value="">Select</option>
            {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
          </SelectInput>
        </div>
        <TextInput id="password" label="Password" type="password" required autoComplete="new-password" hint="At least 8 characters, not only numbers." error={errors.password?.message} {...register("password")} />
        <TextInput id="password_confirm" label="Confirm password" type="password" required autoComplete="new-password" error={errors.password_confirm?.message} {...register("password_confirm")} />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">Already registered? <Link to="/login" className="font-medium text-primary-600 hover:underline">Sign in</Link></p>
    </div>
  );
}
