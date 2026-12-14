

(() => {
  const detailKeyByStage = { "0": "arrived", "2": "intended", "3": "confirmed", "4": "project", "5": "launched" };

  function syncNodeTargetDetailActions(selection) {
    const table = selection?.querySelector(".pm-node-target-analysis table");
    if (!table) return;
    for (const row of table.tBodies[0]?.rows || []) {
      const actions = [...row.querySelectorAll('[data-pb-action="selection-stage"][data-key]')];
      const key = detailKeyByStage[actions[0]?.dataset.key];
      if (!key) continue;
      const count = Number(row.cells[2]?.textContent.replace(/[^\d]/g, "") || 0);
      const name = row.cells[0]?.textContent.trim();
      for (const action of actions) {
        action.dataset.pmDetailKey = key;
        action.dataset.pmDetailCount = String(count);
        action.setAttribute("aria-haspopup", "dialog");
        action.setAttribute("aria-label", `查看${name}产品明细`);
      }
    }
  }

  document.addEventListener("pb:section-rendered", (event) => {
    if (event.detail?.section === "selection") syncNodeTargetDetailActions(event.target);
  });
  syncNodeTargetDetailActions(document.getElementById("pb-selection"));
})();
