import { Bell, Home, LogOut, ReceiptText, ShoppingBag, User as UserIcon, UtensilsCrossed } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { Brand } from "../components/Brand";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { useUnreadCount } from "../hooks/useUnreadCount";

const NAV = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed },
  { to: "/orders", label: "Orders", icon: ReceiptText },
];

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-primary-50 text-primary-700" : "text-ink-500 hover:bg-canvas hover:text-ink-900"}`;

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const { count } = useUnreadCount(true);
  const navigate = useNavigate();

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={link}>{n.label}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <NavLink to="/notifications" aria-label={`Notifications${count ? `, ${count} unread` : ""}`} className="relative rounded-lg p-2 text-ink-500 hover:bg-canvas hover:text-ink-900">
              <Bell className="h-5 w-5" />
              {count > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-ink-900">{count > 9 ? "9+" : count}</span>}
            </NavLink>
            <NavLink to="/cart" aria-label={`Cart, ${itemCount} items`} className="relative rounded-lg p-2 text-ink-500 hover:bg-canvas hover:text-ink-900">
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-500 px-1 text-[10px] font-bold text-white">{itemCount}</span>}
            </NavLink>
            <NavLink to="/profile" className="ml-1 hidden items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-canvas md:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-100 text-sm font-semibold text-secondary-700">{user?.first_name?.[0]?.toUpperCase() ?? "S"}</span>
              <span className="max-w-[8rem] truncate font-medium text-ink-700">{user?.first_name}</span>
            </NavLink>
            <button onClick={signOut} aria-label="Sign out" className="hidden rounded-lg p-2 text-ink-500 hover:bg-canvas hover:text-ink-900 md:block"><LogOut className="h-5 w-5" /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 md:py-8"><Outlet /></main>

      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white md:hidden">
        {[...NAV, { to: "/cart", label: "Cart", icon: ShoppingBag }, { to: "/profile", label: "Profile", icon: UserIcon }].map(({ to, label, icon: Icon, ...rest }) => (
          <NavLink key={to} to={to} end={"end" in rest} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? "text-primary-600" : "text-ink-400"}`}>
            <Icon className="h-5 w-5" />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
