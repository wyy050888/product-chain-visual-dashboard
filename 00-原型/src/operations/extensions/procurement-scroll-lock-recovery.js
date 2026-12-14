
(() => {
  "use strict";
  const sharedOverlay = document.getElementById("overlay");
  const permissionLayer = document.querySelector(".rm-permission-layer");
  const syncScrollLock = () => {
    const sharedDialogOpen = sharedOverlay && !sharedOverlay.hidden;
    const permissionDrawerOpen = permissionLayer && !permissionLayer.hidden;
    if (!sharedDialogOpen && !permissionDrawerOpen && document.body.style.overflow === "hidden") {
      document.body.style.removeProperty("overflow");
    }
  };
  const observer = new MutationObserver(syncScrollLock);
  if (sharedOverlay) observer.observe(sharedOverlay, { attributes: true, attributeFilter: ["hidden"] });
  if (permissionLayer) observer.observe(permissionLayer, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("pageshow", syncScrollLock, { passive: true });
  syncScrollLock();
})();
