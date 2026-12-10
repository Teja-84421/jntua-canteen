import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../services/api";
import { AUTH_LOGOUT_EVENT, tokenStorage } from "../utils/tokenStorage";

const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { data, status, statusText: String(status), headers: {}, config };
  return status < 400 ? Promise.resolve(response) : Promise.reject(new AxiosError("fail", String(status), config, null, response));
};

let refreshCalls = 0;
let refreshStatus = 200;
const original = { api: api.defaults.adapter, axios: axios.defaults.adapter };

beforeEach(() => {
  refreshCalls = 0;
  refreshStatus = 200;
  const adapter: AxiosAdapter = (config) => {
    if (config.url?.endsWith("/auth/refresh/")) {
      refreshCalls += 1;
      return respond(config, refreshStatus, { access: "new-access", refresh: "new-refresh" });
    }
    const auth = String(config.headers.Authorization ?? "");
    return auth === "Bearer new-access" ? respond(config, 200, { ok: true, auth }) : respond(config, 401, { error: { message: "expired" } });
  };
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  tokenStorage.set("old-access", "old-refresh");
});
afterEach(() => { api.defaults.adapter = original.api; axios.defaults.adapter = original.axios; });

describe("axios JWT handling", () => {
  it("attaches the access token", async () => {
    tokenStorage.set("new-access", "r");
    const res = await api.get("/orders/");
    expect(res.data.auth).toBe("Bearer new-access");
  });

  it("refreshes an expired token once, retries, and stores the rotated refresh token", async () => {
    const res = await api.get("/orders/");
    expect(res.data.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(tokenStorage.getAccess()).toBe("new-access");
    expect(tokenStorage.getRefresh()).toBe("new-refresh");
  });

  it("shares one refresh between concurrent requests (the backend blacklists rotated tokens)", async () => {
    const results = await Promise.all([api.get("/orders/"), api.get("/notifications/"), api.get("/food/items/")]);
    expect(results.every((r) => r.data.ok)).toBe(true);
    expect(refreshCalls).toBe(1);
  });

  it("clears the session and announces logout when refresh fails", async () => {
    refreshStatus = 401;
    const onLogout = vi.fn();
    window.addEventListener(AUTH_LOGOUT_EVENT, onLogout);
    await expect(api.get("/orders/")).rejects.toBeTruthy();
    expect(tokenStorage.getAccess()).toBeNull();
    expect(onLogout).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout);
  });

  it("does not try to refresh a failed login", async () => {
    await expect(api.post("/auth/login/", {})).rejects.toBeTruthy();
    expect(refreshCalls).toBe(0);
  });
});
