import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

import { AuthProvider } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";
import { ToastProvider } from "../contexts/ToastContext";
import { tokenStorage } from "../utils/tokenStorage";

/** Renders with the real providers. Pass `signedIn` to simulate a saved session (the mocked authService.me decides the user). */
export function renderApp(ui: ReactElement, { route = "/", signedIn = false }: { route?: string; signedIn?: boolean } = {}) {
  if (signedIn) tokenStorage.set("access-token", "refresh-token");
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>{ui}</CartProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

/** Builds an Axios-shaped error like the one the backend produces. */
export function apiError(status: number, body: unknown) {
  return Object.assign(new Error("Request failed"), { isAxiosError: true, response: { status, data: body } });
}
