import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MenuPage from "../pages/student/MenuPage";
import { foodService } from "../services/food";
import { food, page, student } from "./fixtures";
import { authService } from "../services/auth";
import { renderApp } from "./render";

vi.mock("../services/food", () => ({ foodService: { categories: vi.fn(), items: vi.fn(), item: vi.fn() } }));
vi.mock("../services/auth", () => ({ authService: { me: vi.fn() } }));

const dosa = food({ id: 10, name: "Masala Dosa", price: "40.00" });
const idli = food({ id: 11, name: "Idli", price: "25.50", category: 2, category_name: "Snacks", available_quantity: 3 });
const soldOut = food({ id: 12, name: "Vada", is_available: false, available_quantity: 0 });
const cats = [{ id: 1, name: "Breakfast", description: "", is_active: true, item_count: 2 }, { id: 2, name: "Snacks", description: "", is_active: true, item_count: 1 }];

const view = () => renderApp(<Routes><Route path="/menu" element={<MenuPage />} /></Routes>, { route: "/menu", signedIn: true });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(authService.me).mockResolvedValue(student);
  vi.mocked(foodService.categories).mockResolvedValue(cats);
  vi.mocked(foodService.items).mockResolvedValue(page([dosa, idli, soldOut]));
});

describe("menu page", () => {
  it("lists food from the API with prices", async () => {
    view();
    expect(await screen.findByText("Masala Dosa")).toBeInTheDocument();
    expect(screen.getByText("Idli")).toBeInTheDocument();
    expect(screen.getAllByText("₹40.00").length).toBeGreaterThan(0);
    expect(screen.getByText("₹25.50")).toBeInTheDocument();
    expect(screen.getByText("3 items")).toBeInTheDocument();
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
  });

  it("shows unavailable items clearly and blocks ordering them", async () => {
    view();
    await screen.findByText("Vada");
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /add vada to cart/i })).not.toBeInTheDocument();
  });

  it("filters by category through the API", async () => {
    view();
    await screen.findByText("Masala Dosa");
    await userEvent.click(screen.getByRole("button", { name: "Snacks" }));
    await waitFor(() => expect(foodService.items).toHaveBeenLastCalledWith(expect.objectContaining({ category: 2 })));
  });

  it("searches by name (debounced) and sorts via the API", async () => {
    view();
    await screen.findByText("Masala Dosa");
    await userEvent.type(screen.getByLabelText("Search food"), "dosa");
    await waitFor(() => expect(foodService.items).toHaveBeenLastCalledWith(expect.objectContaining({ search: "dosa" })), { timeout: 2000 });
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "-price");
    await waitFor(() => expect(foodService.items).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: "-price" })));
  });

  it("applies the veg-only and in-stock toggles", async () => {
    view();
    await screen.findByText("Masala Dosa");
    await userEvent.click(screen.getByRole("button", { name: "Veg only" }));
    await waitFor(() => expect(foodService.items).toHaveBeenLastCalledWith(expect.objectContaining({ is_vegetarian: true })));
    await userEvent.click(screen.getByRole("button", { name: "In stock" }));
    await waitFor(() => expect(foodService.items).toHaveBeenLastCalledWith(expect.objectContaining({ available: true })));
  });

  it("adds to the cart and lets the quantity change (capped by stock)", async () => {
    view();
    await screen.findByText("Idli");
    await userEvent.click(screen.getByRole("button", { name: /add idli to cart/i }));
    const group = await screen.findByRole("group", { name: /quantity of idli/i });
    expect(within(group).getByText("1")).toBeInTheDocument();
    await userEvent.click(within(group).getByRole("button", { name: /increase idli/i }));
    await userEvent.click(within(group).getByRole("button", { name: /increase idli/i }));
    expect(within(group).getByText("3")).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: /increase idli/i })).toBeDisabled(); // only 3 in stock
    expect(JSON.parse(localStorage.getItem("jntua_cart") ?? "[]")[0]).toMatchObject({ foodId: 11, quantity: 3 });
  });

  it("shows an empty state with a way to clear filters", async () => {
    vi.mocked(foodService.items).mockResolvedValue(page([]));
    view();
    expect(await screen.findByText("No food found")).toBeInTheDocument();
  });

  it("shows the API error with a retry button", async () => {
    vi.mocked(foodService.items).mockRejectedValueOnce(Object.assign(new Error("x"), { isAxiosError: true, response: undefined }));
    view();
    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Masala Dosa")).toBeInTheDocument();
  });
});
