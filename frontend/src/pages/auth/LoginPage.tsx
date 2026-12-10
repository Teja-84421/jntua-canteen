import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { InlineError } from "../../components/ui/Feedback";
import { homeFor, useAuth } from "../../contexts/AuthContext";
import { loginSchema, type LoginInput } from "../../schemas/auth";
import { errorMessage } from "../../utils/errors";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await login(values);
      const from = (location.state as { from?: string } | null)?.from;
      // only follow "from" if this role may actually use it (students never land in /admin)
      const target = user.role === "STUDENT" ? from ?? homeFor(user.role) : homeFor(user.role);
      navigate(target, { replace: true });
    } catch (e) {
      setServerError(errorMessage(e));
    }
  });

  return (
    <div className="card p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Welcome back</h1>
      <p className="mt-1 text-sm text-ink-500">Sign in to order from the canteen.</p>
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <InlineError message={serverError} />
        <TextInput id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextInput id="password" label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">New here? <Link to="/register" className="font-medium text-primary-600 hover:underline">Create a student account</Link></p>
    </div>
  );
}
