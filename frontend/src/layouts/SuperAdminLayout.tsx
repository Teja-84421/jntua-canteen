import { CreditCard, LayoutDashboard, ReceiptText, ScrollText, Store, Users } from "lucide-react";

import PanelLayout, { type PanelNavItem } from "./PanelLayout";

const ITEMS: PanelNavItem[] = [
  { to: "/super", label: "Platform overview", icon: LayoutDashboard, end: true },
  { to: "/super/users", label: "Users", icon: Users },
  { to: "/super/orders", label: "Orders", icon: ReceiptText },
  { to: "/super/payments", label: "Payments", icon: CreditCard },
  { to: "/super/logs", label: "Activity log", icon: ScrollText },
  { to: "/admin", label: "Canteen tools", icon: Store },
];

export default function SuperAdminLayout() {
  return <PanelLayout title="Super Admin" items={ITEMS} home="/super" />;
}
