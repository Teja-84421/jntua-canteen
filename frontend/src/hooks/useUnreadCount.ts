import { useCallback, useEffect, useState } from "react";

import { notificationService } from "../services/notifications";
import { usePolling } from "./usePolling";

/** Bell badge: polled every 30 s (no WebSocket support in the backend). */
export function useUnreadCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(async () => {
    try {
      setCount(await notificationService.unreadCount());
    } catch {
      /* the badge is non-critical; ignore transient errors */
    }
  }, []);
  useEffect(() => { if (enabled) void refresh(); }, [enabled, refresh]);
  usePolling(refresh, 30000, enabled);
  return { count, refresh };
}
