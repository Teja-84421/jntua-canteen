import { Link } from "react-router-dom";

export function Brand({ to = "/", compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="JNTUA Canteen home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-500 text-white shadow-card">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 11h16a1 1 0 0 1 1 1c0 4-3.6 7-9 7s-9-3-9-7a1 1 0 0 1 1-1Z" /><path d="M8 7c0 2 2 2 2 4M13 5c0 2 2 2 2 4" stroke="#E8B66D" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-base font-semibold text-ink-900">JNTUA Canteen</span>
          <span className="block text-[11px] font-medium uppercase tracking-wider text-ink-400">Order · Pay · Pickup</span>
        </span>
      )}
    </Link>
  );
}
