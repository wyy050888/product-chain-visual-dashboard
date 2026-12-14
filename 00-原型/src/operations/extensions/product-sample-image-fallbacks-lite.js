
(() => {
  "use strict";
  const placeholder = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="12" fill="#f3f6fb"/><path d="M28 61l13-14 10 10 8-8 10 12" fill="none" stroke="#b8c4d8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="36" cy="34" r="6" fill="#c9d3e3"/></svg>');
  const applyFallback = (img) => {
    if (!(img instanceof HTMLImageElement) || img.dataset.productFallbackApplied === "true") return;
    img.dataset.productFallbackApplied = "true";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = placeholder;
  };
  document.addEventListener("error", (event) => applyFallback(event.target), true);
  const scanOnce = () => document.querySelectorAll("img").forEach((img) => {
    img.loading ||= "lazy";
    img.decoding ||= "async";
    if (img.complete && img.naturalWidth === 0) applyFallback(img);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scanOnce, { once: true });
  else requestAnimationFrame(scanOnce);
})();
