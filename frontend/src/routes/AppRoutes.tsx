import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import { PageLoader } from "../components/ui/Feedback";
import AdminLayout from "../layouts/AdminLayout";
import AuthLayout from "../layouts/AuthLayout";
import StudentLayout from "../layouts/StudentLayout";
import SuperAdminLayout from "../layouts/SuperAdminLayout";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import NotFoundPage from "../pages/NotFoundPage";
import ProtectedRoute, { GuestRoute } from "./ProtectedRoute";

// Student pages load with the app; admin/super-admin pages (and the Recharts bundle) load only when needed.
const Dashboard = lazy(() => import("../pages/student/DashboardPage"));
const Menu = lazy(() => import("../pages/student/MenuPage"));
const FoodDetail = lazy(() => import("../pages/student/FoodDetailPage"));
const Cart = lazy(() => import("../pages/student/CartPage"));
const Checkout = lazy(() => import("../pages/student/CheckoutPage"));
const Orders = lazy(() => import("../pages/student/OrdersPage"));
const OrderDetail = lazy(() => import("../pages/student/OrderDetailPage"));
const Notifications = lazy(() => import("../pages/student/NotificationsPage"));
const Profile = lazy(() => import("../pages/student/ProfilePage"));

const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboardPage"));
const AdminOrders = lazy(() => import("../pages/admin/AdminOrdersPage"));
const AdminScan = lazy(() => import("../pages/admin/AdminScanPage"));
const AdminFood = lazy(() => import("../pages/admin/AdminFoodPage"));
const AdminInventory = lazy(() => import("../pages/admin/AdminInventoryPage"));
const AdminSlots = lazy(() => import("../pages/admin/AdminSlotsPage"));
const AdminAnnouncements = lazy(() => import("../pages/admin/AdminAnnouncementsPage"));
const AdminReports = lazy(() => import("../pages/admin/AdminReportsPage"));

const SuperDashboard = lazy(() => import("../pages/super/SuperDashboardPage"));
const SuperUsers = lazy(() => import("../pages/super/SuperUsersPage"));
const SuperOrders = lazy(() => import("../pages/super/SuperOrdersPage"));
const SuperPayments = lazy(() => import("../pages/super/SuperPaymentsPage"));
const SuperLogs = lazy(() => import("../pages/super/SuperLogsPage"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>

        {/* Students only */}
        <Route element={<ProtectedRoute roles={["STUDENT"]} />}>
          <Route element={<StudentLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/menu" element={<Menu />} />
            <Route path="/menu/:id" element={<FoodDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>

        {/* Canteen admin (super admins may also use these tools; the backend allows it) */}
        <Route element={<ProtectedRoute roles={["CANTEEN_ADMIN", "SUPER_ADMIN"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="scan" element={<AdminScan />} />
            <Route path="food" element={<AdminFood />} />
            <Route path="inventory" element={<AdminInventory />} />
            <Route path="slots" element={<AdminSlots />} />
            <Route path="announcements" element={<AdminAnnouncements />} />
            <Route path="reports" element={<AdminReports />} />
          </Route>
        </Route>

        {/* Super admin only */}
        <Route element={<ProtectedRoute roles={["SUPER_ADMIN"]} />}>
          <Route path="/super" element={<SuperAdminLayout />}>
            <Route index element={<SuperDashboard />} />
            <Route path="users" element={<SuperUsers />} />
            <Route path="orders" element={<SuperOrders />} />
            <Route path="payments" element={<SuperPayments />} />
            <Route path="logs" element={<SuperLogs />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
