import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import { AUTH_LOGOUT_EVENT, tokenStorage } from "../utils/tokenStorage";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";

/** The one Axios instance every service uses. */
export const api = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---- automatic token refresh -------------------------------------------------
// The backend rotates refresh tokens (old one is blacklisted), so concurrent 401s must share ONE refresh call.
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) throw new Error("No refresh token");
  // plain axios (not `api`) so this call never triggers the interceptor below
  const { data } = await axios.post<{ access: string; refresh?: string }>(`${API_BASE_URL}/auth/refresh/`, { refresh });
  tokenStorage.set(data.access, data.refresh);
  return data.access;
}

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as Retryable | undefined;
    const isAuthCall = original?.url?.includes("/auth/login/") || original?.url?.includes("/auth/refresh/");
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall && tokenStorage.getRefresh()) {
      original._retried = true;
      try {
        refreshing ??= refreshAccessToken().finally(() => {
          refreshing = null;
        });
        const access = await refreshing;
        original.headers.Authorization = `Bearer ${access}`;
        return api(original);
      } catch {
        tokenStorage.clear();
        window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
      }
    }
    return Promise.reject(error);
  },
);
