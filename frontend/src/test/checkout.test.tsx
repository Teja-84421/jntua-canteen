import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CheckoutPage from "../pages/student/CheckoutPage";
import { authService } from "../services/auth";
import { foodService } from "../services/food";
import { orderService } from "../services/orders";
import { pickupService } from "../services/pickups";
import { apiError, renderApp } from "./render";
import { food, order, slot, student } from "./fixtures";

vi.mock("../services/auth", () => ({ authService: { me: vi.fn() } }));
vi.mock("../services/food", () => ({ foodService: { item: vi.fn() } }));
vi.mock("../services/orders", () => ({ orderService: { place: vi.fn() } }));
vi.mock("../services/pickups", () => ({ pickupService: { slots: vi.fn() } }));

const cartLine = { foodId: 10, name: "Masala Dosa", price: 40, image: null, isVegetarian: true, quantity: 2, maxQuantity: 8 };
const view = () => renderApp(
  <Routes>
    <Route path="/checkout" element={<CheckoutPage />} />
    <Route path="/cart" element={<p>CART PAGE</p>} />
    <Route path="/orders/:id" element={<p>ORDER PAGE</p>} />
  </Routes>, { route: "/checkout", signedIn: true });

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("jntua_cart", JSON.stringify([cartLine]));
  vi.mocked(authService.me).mockResolvedValue(student);
  vi.mocked(foodService.item).mockResolvedValue(food());
  vi.mocked(pickupService.slots).mockResolvedValue([slot(), slot({ id: 6, start_time: "11:00:00", end_time: "11:30:00", available_capacity: 0, booked_count: 10 })]);
});

describe("checkout", () => {
  it("redirects to the cart when it is empty", async () => {
    localStorage.setItem("jntua_cart", "[]");
    view();
    expect(await screen.findByText("CART PAGE")).toBeInTheDocument();
  });

  it("requires a pickup slot before placing the order", async () => {
    view();
    await userEvent.click(await screen.findByRole("button", { name: /place order/i }));
    expect(await screen.findByText("Please choose a pickup slot")).toBeInTheDocument();
    expect(orderService.place).not.toHaveBeenCalled();
  });

  it("disables full slots", async () => {
    view();
    await screen.findByText(/10:00 AM/i);
    expect(screen.getByLabelText(/11:00 AM/i)).toBeDisabled();
    expect(screen.getByText("Full")).toBeInTheDocument();
  });

  it("sends only item ids and quantities — never prices or totals — then opens the order", async () => {
    vi.mocked(orderService.place).mockResolvedValue(order({ id: 77, status: "PENDING_PAYMENT" }));
    view();
    await userEvent.click(await screen.findByLabelText(/10:00 AM/i));
    await userEvent.type(screen.getByLabelText(/notes/i), "less spicy");
    await userEvent.click(screen.getByRole("button", { name: /place order/i }));
    expect(await screen.findByText("ORDER PAGE")).toBeInTheDocument();
    expect(orderService.place).toHaveBeenCalledWith({ pickup_slot: 5, notes: "less spicy", items: [{ food_item: 10, quantity: 2 }] });
    expect(JSON.parse(localStorage.getItem("jntua_cart") ?? "[]")).toHaveLength(0); // cart cleared after success
  });

  it("warns about price changes and updates the cart total from the server's price", async () => {
    vi.mocked(foodService.item).mockResolvedValue(food({ price: "50.00" }));
    view();
    expect(await screen.findByText(/price of masala dosa changed/i)).toBeInTheDocument();
    expect(screen.getAllByText("₹100.00").length).toBeGreaterThan(0);
  });

  it("removes items that became unavailable", async () => {
    vi.mocked(foodService.item).mockResolvedValue(food({ is_available: false, available_quantity: 0 }));
    view();
    expect(await screen.findByText("CART PAGE")).toBeInTheDocument();
  });

  it("shows the server's reason when the order is rejected (e.g. stock gone) and keeps the cart", async () => {
    vi.mocked(orderService.place).mockRejectedValue(apiError(409, { error: { code: "conflict", message: "Only 1 of 'Masala Dosa' left.", details: null } }));
    view();
    await userEvent.click(await screen.findByLabelText(/10:00 AM/i));
    await userEvent.click(screen.getByRole("button", { name: /place order/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 of 'Masala Dosa' left.");
    await waitFor(() => expect(JSON.parse(localStorage.getItem("jntua_cart") ?? "[]")).toHaveLength(1));
  });

  it("explains when no slots exist", async () => {
    vi.mocked(pickupService.slots).mockResolvedValue([]);
    view();
    expect(await screen.findByText("No pickup slots available")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /place order/i })).toBeDisabled();
  });
});
