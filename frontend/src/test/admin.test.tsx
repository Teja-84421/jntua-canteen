import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminOrderModal } from "../components/AdminOrderModal";
import { ToastProvider } from "../contexts/ToastContext";
import { AuthProvider } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";
import AdminDashboardPage from "../pages/admin/AdminDashboardPage";
import { analyticsService } from "../services/admin";
import { orderService } from "../services/orders";
import { order, page } from "./fixtures";
import { apiError } from "./render";

vi.mock("../services/admin", () => ({ analyticsService: { dashboard: vi.fn(), sales: vi.fn(), topItems: vi.fn() } }));
vi.mock("../services/orders", () => ({ orderService: { list: vi.fn(), setStatus: vi.fn(), cancel: vi.fn() } }));

const wrap = (ui: React.ReactElement) => render(<MemoryRouter><ToastProvider><AuthProvider><CartProvider>{ui}</CartProvider></AuthProvider></ToastProvider></MemoryRouter>);

const dashboard = { date: "2026-12-04", orders_today: 12, revenue_today: "1250.00", pending_payment: 2, to_prepare: 4, ready_for_pickup: 1, completed_today: 5 };
const sales = { period: "daily" as const, start: "2026-11-27", end: "2026-12-04", totals: { orders: 3, revenue: "300.00" }, series: [{ bucket: "2026-12-03", orders: 1, revenue: "100.00" }, { bucket: "2026-12-04", orders: 2, revenue: "200.00" }] };

beforeEach(() => vi.resetAllMocks());

describe("admin dashboard", () => {
  beforeEach(() => {
    vi.mocked(analyticsService.dashboard).mockResolvedValue(dashboard);
    vi.mocked(analyticsService.sales).mockResolvedValue(sales);
    vi.mocked(analyticsService.topItems).mockResolvedValue([{ food_item_id: 10, name: "Masala Dosa", quantity_sold: 9, revenue: "360.00" }]);
    vi.mocked(orderService.list).mockResolvedValue(page([order({ id: 5, order_number: "JC-NEW1", status: "CONFIRMED", customer_name: "Ravi" })]));
  });

  it("shows today's statistics from the API", async () => {
    wrap(<AdminDashboardPage />);
    expect(await screen.findByText("₹1,250.00")).toBeInTheDocument();
    expect(screen.getByText("Orders today").nextSibling).toHaveTextContent("12");
    expect(screen.getByText("Pending payment").nextSibling).toHaveTextContent("2");
    expect(screen.getByText("Completed today").nextSibling).toHaveTextContent("5");
  });

  it("lists incoming paid orders and renders the sales and popular-items charts", async () => {
    wrap(<AdminDashboardPage />);
    expect(await screen.findByText(/JC-NEW1/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /revenue chart, daily/i })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /most popular items/i })).toBeInTheDocument();
    expect(orderService.list).toHaveBeenCalledWith({ status: "CONFIRMED" });
  });

  it("opens an order and starts preparing it", async () => {
    vi.mocked(orderService.setStatus).mockResolvedValue(order({ status: "PREPARING" }));
    wrap(<AdminDashboardPage />);
    await userEvent.click(await screen.findByText(/JC-NEW1/));
    await userEvent.click(await screen.findByRole("button", { name: /start preparing/i }));
    await waitFor(() => expect(orderService.setStatus).toHaveBeenCalledWith(5, "PREPARING"));
  });

  it("shows an error state when the dashboard API fails", async () => {
    vi.mocked(analyticsService.dashboard).mockRejectedValue(apiError(403, { error: { code: "permission_denied", message: "You do not have permission to perform this action.", details: null } }));
    wrap(<AdminDashboardPage />);
    expect(await screen.findByText(/do not have permission/i)).toBeInTheDocument();
  });
});

describe("admin order actions", () => {
  const open = (o = order(), readOnly = false) => wrap(<AdminOrderModal order={o} onClose={() => {}} onChanged={() => {}} readOnly={readOnly} />);

  it("offers the next status only (CONFIRMED -> PREPARING)", () => {
    open(order({ status: "CONFIRMED" }));
    expect(screen.getByRole("button", { name: /start preparing/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ready for pickup/i })).not.toBeInTheDocument();
  });

  it("does not let staff complete a READY order by hand — it points to QR verification", () => {
    open(order({ status: "READY" }));
    expect(screen.queryByRole("button", { name: /complete|collected/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /verify pickup/i })).toHaveAttribute("href", "/admin/scan");
  });

  it("will not prepare an unpaid order", () => {
    open(order({ status: "PENDING_PAYMENT", payment_status: "NOT_STARTED" }));
    expect(screen.queryByRole("button", { name: /start preparing/i })).not.toBeInTheDocument();
    expect(screen.getByText(/waiting for the student to pay/i)).toBeInTheDocument();
  });

  it("hides every action for completed orders and in read-only (super admin) mode", () => {
    open(order({ status: "COMPLETED" }));
    expect(screen.queryByRole("button", { name: /cancel order|start|mark/i })).not.toBeInTheDocument();
  });

  it("read-only mode shows details but no actions", () => {
    open(order({ status: "CONFIRMED" }), true);
    expect(screen.getByText("JC2612041A2B", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /start preparing|cancel order/i })).not.toBeInTheDocument();
  });

  it("cancels with a reason", async () => {
    vi.mocked(orderService.cancel).mockResolvedValue(order({ status: "CANCELLED" }));
    open(order({ status: "PREPARING" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    await userEvent.type(screen.getByLabelText(/cancellation reason/i), "Out of gas");
    await userEvent.click(screen.getByRole("button", { name: /confirm cancel/i }));
    await waitFor(() => expect(orderService.cancel).toHaveBeenCalledWith(100, "Out of gas"));
  });

  it("shows the backend's message when an action is rejected", async () => {
    vi.mocked(orderService.setStatus).mockRejectedValue(apiError(400, { error: { code: "business_rule_violation", message: "Cannot change status from CONFIRMED to READY.", details: null } }));
    open(order({ status: "CONFIRMED" }));
    await userEvent.click(screen.getByRole("button", { name: /start preparing/i }));
    expect(await screen.findByText("Cannot change status from CONFIRMED to READY.")).toBeInTheDocument();
  });
});
