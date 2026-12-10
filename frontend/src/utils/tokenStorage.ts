// Tokens live in localStorage so a refresh keeps the user signed in.
// Trade-off: localStorage is readable by any script on the page (XSS). Short access-token
// lifetime (30 min) and refresh-token rotation + blacklisting on the backend limit the damage.
const ACCESS = "jntua_access";
const REFRESH = "jntua_refresh";

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS),
  getRefresh: () => localStorage.getItem(REFRESH),
  set(access: string, refresh?: string) {
    localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

export const AUTH_LOGOUT_EVENT = "auth:logout";
