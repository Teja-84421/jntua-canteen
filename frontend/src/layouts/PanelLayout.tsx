import { LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { Brand } from "../components/Brand";
import { Badge } from "../components/ui/Layout";
import { useAuth } from "../contexts/AuthContext";

export interface PanelNavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Shared shell for the Canteen Admin and Super Admin areas (sidebar on desktop, drawer on mobile). */
export default function PanelLayout({ title, items, home }: { title: string; items: PanelNavItem[]; home: string }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3" aria-label={title}>
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-primary-50 text-primary-700" : "text-ink-500 hover:bg-canvas hover:text-ink-900"}`}>
          <Icon className="h-[18px] w-[18px]" />{label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5"><Brand to={home} /></div>
        <div className="px-5 pt-4"><Badge tone="teal">{title}</Badge></div>
        {nav}
        <div className="border-t border-line p-4">
          <p className="truncate text-sm font-medium text-ink-900">{user?.first_name} {user?.last_name}</p>
          <p className="truncate text-xs text-ink-400">{user?.email}</p>
          <button onClick={signOut} className="mt-3 flex items-center gap-2 text-sm font-medium text-ink-500 hover:text-red-600"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-canvas"><Menu className="h-5 w-5" /></button>
          <Brand to={home} compact /><span className="text-sm font-semibold">{title}</span>
        </header>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-pop">
              <div className="flex h-14 items-center justify-between border-b border-line px-4"><Brand to={home} /><button onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
              {nav}
              <button onClick={signOut} className="m-4 flex items-center gap-2 text-sm font-medium text-ink-500 hover:text-red-600"><LogOut className="h-4 w-4" />Sign out</button>
            </div>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  );
}
