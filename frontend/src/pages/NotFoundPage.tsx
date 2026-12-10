import { LinkButton } from "../components/ui/Button";
import { homeFor, useAuth } from "../contexts/AuthContext";

export default function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-bold text-primary-200">404</p>
      <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
      <p className="mt-1 text-sm text-ink-500">The page you are looking for does not exist.</p>
      <LinkButton to={user ? homeFor(user.role) : "/login"} className="mt-5">{user ? "Go to my home" : "Go to sign in"}</LinkButton>
    </div>
  );
}
