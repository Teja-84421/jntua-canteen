import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AdminLayout from "../layouts/AdminLayout";
import StudentLayout from "../layouts/StudentLayout";
import SuperAdminLayout from "../layouts/SuperAdminLayout";
import ProtectedRoute, { GuestRoute } from "../routes/ProtectedRoute";
import { authService } from "../services/auth";
import { notificationService } from "../services/notifications";
import type { User } from "../types/api";
import { canteenAdmin, student, superAdmin } from "./fixtures";
import { renderApp } from "./render";

vi.mock("../services/auth", () => ({ authService: { me: vi.fn(), login: vi.fn(), logout: vi.fn() } }));
vi.mock("../services/notifications", () => ({ notificationService: { unreadCount: vi.fn() } }));

const routes = (
  <Routes>
    <Route element={<GuestRoute />}><Route path="/login" element={<p>LOGIN PAGE</p>} /></Route>
    <Route element={<ProtectedRoute roles={["STUDENT"]} />}><Route path="/" element={<p>STUDENT HOME</p>} /></Route>
    <Route element={<ProtectedRoute roles={["CANTEEN_ADMIN", "SUPER_ADMIN"]} />}><Route path="/admin" element={<p>ADMIN AREA</p>} /></Route>
    <Route element={<ProtectedRoute roles={["SUPER_ADMIN"]} />}><Route path="/super" element={<p>SUPER AREA</p>} /></Route>
  </Routes>
);

const as = (user: User | null) => {
  vi.mocked(authService.me).mockImplementation(() => (user ? Promise.resolve(user) : Promise.reject(new Error("401"))));
};

beforeEach(() => { vi.resetAllMocks(); vi.mocked(notificationService.unreadCount).mockResolvedValue(0); });

describe("protected routes", () => {
  it("sends signed-out visitors to the login page", async () => {
    renderApp(routes, { route: "/admin" });
    expect(await screen.findByText("LOGIN PAGE")).toBeInTheDocument();
  });

  it("drops an invalid saved session and shows login", async () => {
    as(null);
    renderApp(routes, { route: "/", signedIn: true });
    expect(await screen.findByText("LOGIN PAGE")).toBeInTheDocument();
  });

  it("keeps students out of admin and super-admin pages", async () => {
    as(student);
    renderApp(routes, { route: "/admin", signedIn: true });
    expect(await screen.findByText("STUDENT HOME")).toBeInTheDocument();
    expect(screen.queryByText("ADMIN AREA")).not.toBeInTheDocument();
  });

  it("keeps students out of /super", async () => {
    as(student);
    renderApp(routes, { route: "/super", signedIn: true });
    expect(await screen.findByText("STUDENT HOME")).toBeInTheDocument();
  });

  it("keeps canteen admins out of /super and the student pages", async () => {
    as(canteenAdmin);
    renderApp(routes, { route: "/super", signedIn: true });
    expect(await screen.findByText("ADMIN AREA")).toBeInTheDocument();
  });

  it("redirects a canteen admin away from student pages", async () => {
    as(canteenAdmin);
    renderApp(routes, { route: "/", signedIn: true });
    expect(await screen.findByText("ADMIN AREA")).toBeInTheDocument();
  });

  it("lets a super admin into /super (and the canteen tools)", async () => {
    as(superAdmin);
    renderApp(routes, { route: "/super", signedIn: true });
    expect(await screen.findByText("SUPER AREA")).toBeInTheDocument();
  });

  it("sends a signed-in user away from the login page", async () => {
    as(student);
    renderApp(routes, { route: "/login", signedIn: true });
    expect(await screen.findByText("STUDENT HOME")).toBeInTheDocument();
  });
});

describe("role-based navigation", () => {
  const withLayout = (layout: React.ReactElement) => (
    <Routes><Route element={<ProtectedRoute roles={["STUDENT", "CANTEEN_ADMIN", "SUPER_ADMIN"]} />}><Route path="/*" element={layout}><Route path="*" element={<p>content</p>} /></Route></Route></Routes>
  );

  it("student layout shows shopping links and no admin links", async () => {
    as(student);
    renderApp(withLayout(<StudentLayout />), { route: "/", signedIn: true });
    expect(await screen.findAllByRole("link", { name: /menu/i })).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: /inventory|users|payments/i })).not.toBeInTheDocument();
  });

  it("canteen admin layout has operations links but no super-admin links", async () => {
    as(canteenAdmin);
    renderApp(withLayout(<AdminLayout />), { route: "/admin", signedIn: true });
    expect(await screen.findByRole("link", { name: /inventory/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /verify pickup/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /super admin area/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^users$/i })).not.toBeInTheDocument();
  });

  it("super admin layout shows users, payments and the activity log", async () => {
    as(superAdmin);
    renderApp(withLayout(<SuperAdminLayout />), { route: "/super", signedIn: true });
    expect(await screen.findByRole("link", { name: /users/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /payments/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /activity log/i })).toBeInTheDocument();
  });
});
