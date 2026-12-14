// 返回看板及跨页修改时重读目标，日历另通过 BroadcastChannel 接收调整。
function syncBoardSettings() {
  readWorkCalendar().catch(() => {});
  refreshInventoryTurnoverTargetStore();
  try {
    const next = loadSelectionMonthlyTargets();
    if (JSON.stringify(next) !== JSON.stringify(selectionMonthlyTargets)) {
      selectionMonthlyTargets = next;
      if (document.querySelector("#pb-management #pb-selection")?.checkVisibility()) {
        window.__PB_RENDER_SECTION__?.("selection");
      }
    }
    updateProcurementFeeTargets(loadProcurementFeeTargets());
  } catch {}
}
syncBoardSettings();
window.addEventListener("pageshow", event => {
  if (event.persisted) syncBoardSettings();
});
window.addEventListener("focus", refreshInventoryTurnoverTargetStore);
window.addEventListener("storage", event => {
  if ([null, selectionTargetStorageKey, procurementFeeTargetStorageKey].includes(event.key)) syncBoardSettings();
});
