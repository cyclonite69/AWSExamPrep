import { useEffect } from "react";

export function OfflineRegister() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignore registration failures in restricted browser contexts.
    });
  }, []);
  return null;
}
