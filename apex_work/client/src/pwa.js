export function registerPwaServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", async () => {
    let applyUpdateRequested = false;
    try {
      const registration = await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
      const announceWaitingUpdate = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new Event("apex:pwa-update-ready"));
        }
      };

      announceWaitingUpdate();
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", () => {
          if (installing.state === "installed") announceWaitingUpdate();
        });
      });

      window.addEventListener("apex:pwa-apply-update", () => {
        if (!registration.waiting) return;
        applyUpdateRequested = true;
        registration.waiting.postMessage({ type: "APEX_APPLY_UPDATE" });
      });

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (applyUpdateRequested) window.location.reload();
      });
    } catch {
      // A service-worker failure must not prevent the regular web app from loading.
    }
  });
}
