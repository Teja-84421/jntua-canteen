import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import { authService } from "../services/auth";
import { apiError, renderApp } from "./render";
import { canteenAdmin, student } from "./fixtures";

vi.mock("../services/auth", () => ({
  authService: { login: vi.fn(), register: vi.fn(), logout: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() },
}));
const mocked = vi.mocked(authService);

const tree = (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/" element={<p>STUDENT HOME</p>} />
    <Route path="/admin" element={<p>ADMIN HOME</p>} />
  </Routes>
);

beforeEach(() => vi.resetAllMocks());

describe("login", () => {
  it("shows validation errors without calling the API", async () => {
    renderApp(tree, { route: "/login" });
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("signs a student in and lands on the student home", async () => {
    mocked.login.mockResolvedValue(student);
    renderApp(tree, { route: "/login" });
    await userEvent.type(screen.getByLabelText("Email"), "stu@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText("STUDENT HOME")).toBeInTheDocument();
    expect(mocked.login).toHaveBeenCalledWith({ email: "stu@example.com", password: "secret123" });
  });

  it("sends a canteen admin to the admin area", async () => {
    mocked.login.mockResolvedValue(canteenAdmin);
    renderApp(tree, { route: "/login" });
    await userEvent.type(screen.getByLabelText("Email"), "canteen@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText("ADMIN HOME")).toBeInTheDocument();
  });

  it("shows the server's message for wrong credentials", async () => {
    mocked.login.mockRejectedValue(apiError(401, { error: { code: "authentication_failed", message: "No active account found with the given credentials", details: null } }));
    renderApp(tree, { route: "/login" });
    await userEvent.type(screen.getByLabelText("Email"), "stu@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No active account found");
    expect(screen.queryByText("STUDENT HOME")).not.toBeInTheDocument();
  });
});

describe("registration", () => {
  const fill = async (over: Partial<Record<"First name" | "Email" | "Password" | "Confirm password", string>> = {}) => {
    const v = { "First name": "Asha", Email: "asha@example.com", Password: "Str0ng!Pass", "Confirm password": "Str0ng!Pass", ...over };
    for (const [label, value] of Object.entries(v)) await userEvent.type(screen.getByLabelText(new RegExp(`^${label}`)), value);
  };

  it("validates passwords match", async () => {
    renderApp(tree, { route: "/register" });
    await fill({ "Confirm password": "different" });
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(mocked.register).not.toHaveBeenCalled();
  });

  it("registers, signs in and goes home", async () => {
    mocked.register.mockResolvedValue(student);
    mocked.login.mockResolvedValue(student);
    renderApp(tree, { route: "/register" });
    await fill();
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText("STUDENT HOME")).toBeInTheDocument();
    expect(mocked.register).toHaveBeenCalledTimes(1);
    // the form has no role field, so a student can never pick a role
    expect(mocked.register.mock.calls[0][0]).not.toHaveProperty("role");
  });

  it("maps server field errors onto the form", async () => {
    mocked.register.mockRejectedValue(apiError(400, { error: { code: "validation_error", message: "Validation failed.", details: { email: ["A user with this email already exists."] } } }));
    renderApp(tree, { route: "/register" });
    await fill();
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText("A user with this email already exists.")).toBeInTheDocument();
    expect(mocked.login).not.toHaveBeenCalled();
  });
});
