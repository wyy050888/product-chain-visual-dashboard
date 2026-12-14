(() => {
  const route = "#system-fee-targets";

  const pane = smRegisterPage({
    route,
    id: "fee-target-page",
    markup: `<header class="lt-page-head sm-target-head">
      <h2 class="sm-page-title">费率目标</h2>
    </header>
    <form class="lt-panel" aria-label="费率目标配置" novalidate>
      <div class="fee-target-table-wrap">
        <table class="cec-table fee-target-table" aria-label="费率目标">
          <thead><tr><th scope="col">费率指标</th><th scope="col">适用范围</th>
            <th scope="col" id="fee-target-unit">目标费率（%）</th>
            <th scope="col" class="procurement-target-action">操作</th></tr></thead>
          ${procurementFeeTargetGroups.map(([label, targets]) => `<tbody>${targets.map(([key, scope], index) => `
            <tr>
              ${index === 0 ? `<th scope="${targets.length > 1 ? "rowgroup" : "row"}" rowspan="${targets.length}">${label}</th>` : ""}
              <td>${scope}</td>
              <td><input class="lt-target-input" type="number" name="${key}" min="0" max="100" step="any"
                inputmode="decimal" placeholder="未配置" aria-label="${scope === allFeeTargetProducts ? label : scope + label}"
                aria-describedby="fee-target-unit"></td>
              ${procurementTargetHistoryAction(key, scope === allFeeTargetProducts ? label : `${label}（${scope}）`)}
            </tr>`).join("")}</tbody>`).join("")}
        </table>
      </div>
      <div class="lt-target-autosave">
        <p role="status"></p>
        <p id="fee-target-error" role="alert" hidden></p>
      </div>
    </form>`,
    onShow: readSavedTargets
  });

  const form = pane.querySelector("form");
  const autosave = bindProcurementTargetAutosave(form, {
    isValid: input => input.validity.valid,
    valueRule: "须填写 0 至 100 之间的百分比数值。",
    persist(edits) {
      const stored = localStorage.getItem(procurementFeeTargetStorageKey);
      const targets = loadProcurementFeeTargets(stored);
      const changes = edits.map(input => {
        const key = input.name;
        const before = targets[key] ?? null;
        const after = input.value === "" ? null : input.valueAsNumber;
        if (after === null) delete targets[key];
        else targets[key] = after;
        return { scope: key, field: input.getAttribute("aria-label"), before, after };
      });
      saveProcurementTargetStore(procurementFeeTargetStorageKey, targets, stored, changes);
      return targets;
    },
    onSaved(targets) {
      syncFeeInputs(targets);
    }
  });

  bindProcurementTargetHistory(form, autosave, {
    title: "费率目标变更记录",
    storageKey: procurementFeeTargetStorageKey,
    formatValue: value => `${value}%`
  });

  function syncFeeInputs(targets) {
    autosave.syncValues(input => targets[input.name]);
  }

  function readSavedTargets() {
    try {
      syncFeeInputs(loadProcurementFeeTargets());
      if (!autosave.hasChanges()) autosave.resetFeedback();
    } catch {
      if (!autosave.hasChanges()) autosave.resetFeedback("", "读取费率目标失败，请刷新后重试。");
    }
  }

  window.addEventListener("storage", event => {
    if (event.key !== procurementFeeTargetStorageKey && event.key !== null) return;
    if (smActiveRoute === route) readSavedTargets();
  });
})();
