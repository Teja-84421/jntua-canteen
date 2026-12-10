import { BarChart3, Boxes, CalendarClock, LayoutDashboard, Megaphone, QrCode, ReceiptText, ShieldCheck, Utensils } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import PanelLayout, { type PanelNavItem } from "./PanelLayout";

const ITEMS: PanelNavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Orders", icon: ReceiptText },
  { to: "/admin/scan", label: "Verify pickup", icon: QrCode },
  { to: "/admin/food", label: "Food & categories", icon: Utensils },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/slots", label: "Pickup slots", icon: CalendarClock },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/reports", label: "Reports", icon: BarChart3 },
];

export default function AdminLayout() {
  const { user } = useAuth();
  const items = user?.role === "SUPER_ADMIN" ? [{ to: "/super", label: "Super admin area", icon: ShieldCheck }, ...ITEMS] : ITEMS;
  return <PanelLayout title="Canteen Admin" items={items} home="/admin" />;
}
