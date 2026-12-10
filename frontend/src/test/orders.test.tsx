import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OrdersPage from "../pages/student/OrdersPage";
import { authService } from "../services/auth";
import { orderService } from "../services/orders";
import { order, page, student } from "./fixtures";
import { renderApp } from "./render";

vi.mock("../services/auth", () => ({ authService: { me: vi.fn() } }));
vi.mock("../services/orders", () => ({ orderService: { list: vi.fn() } }));

const view = () => renderApp(<Routes><Route path="/orders" element={<OrdersPage />} /></Routes>, { route: "/orders", signedIn: true });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authService.me).mockResolvedValue(student);
});

describe("order history", () => {
  it("lists orders with readable statuses, items and totals", async () => {
    vi.mocked(orderService.list).mockResolvedValue(page([
      order({ id: 1, order_number: "JC-AAA", status: "PENDING_PAYMENT" }),
      order({ id: 2, order_number: "JC-BBB", status: "READY", total_amount: "105.50" }),
      order({ id: 3, order_number: "JC-CCC", status: "CANCELLED" }),
    ]));
    view();
    expect(await screen.findByText("JC-AAA")).toBeInTheDocument();
    expect(screen.getAllByText("Pending payment").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ready for pickup").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Cancelled").length).toBeGreaterThan(0);
    expect(screen.getByText("₹105.50")).toBeInTheDocument();
    expect(screen.getAllByText(/2× Masala Dosa/).length).toBe(3);
    expect(screen.getByRole("link", { name: /JC-BBB/ })).toHaveAttribute("href", "/orders/2");
  });

  it("filters by status through the API", async () => {
    vi.mocked(orderService.list).mockResolvedValue(page([order()]));
    view();
    await screen.findByText("JC2612041A2B");
    await userEvent.click(screen.getByRole("button", { name: "Completed" }));
    await waitFor(() => expect(orderService.list).toHaveBeenLastCalledWith({ status: "COMPLETED", page: 1 }));
  });

  it("shows an empty state", async () => {
    vi.mocked(orderService.list).mockResolvedValue(page([]));
    view();
    expect(await screen.findByText("No orders here yet")).toBeInTheDocument();
  });

  it("shows a server error and recovers on retry", async () => {
    vi.mocked(orderService.list).mockRejectedValueOnce(Object.assign(new Error("x"), { isAxiosError: true, response: { status: 500, data: "boom" } }));
    vi.mocked(orderService.list).mockResolvedValue(page([order()]));
    view();
    expect(await screen.findByText(/something went wrong on our side/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("JC2612041A2B")).toBeInTheDocument();
  });
});
