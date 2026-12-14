async function saveInventoryTurnoverTargetValues(values) {
  const database = await openInventoryTurnoverTargetDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("settings", "readwrite");
    const store = transaction.objectStore("settings");
    const request = store.get("quarters");
    let next;
    let failure;
    request.onsuccess = () => {
      try {
        const record = request.result ?? readLegacyInventoryTurnoverTargetStore();
        const targets = loadInventoryTurnoverTargets(record);
        const changes = values.map(({ scope, after }) => {
          const before = targets[scope] ?? null;
          if (after === null) delete targets[scope];
          else targets[scope] = after;
          return { scope, field: "目标周转率", before, after };
        });
        next = buildProcurementTargetStore(targets, inventoryTurnoverTargetHistory(record), changes);
        store.put(next, "quarters");
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onabort = () => reject(failure || transaction.error || Error("库存周转率目标保存失败"));
  });
}

(() => {
  const route = "#system-turnover-targets";
  const title = "库存周转率目标";
  const quarters = [1, 2, 3, 4];
  let year = Number(dashboardToday().slice(0, 4));

  const pane = smRegisterPage({
    route,
    id: "turnover-target-page",
    markup: `<header class="lt-page-head sm-target-head">
      <h2 class="sm-page-title">${title}</h2>
      <label class="lt-year-field"><select id="turnover-target-year" aria-label="目标年度"></select></label>
    </header>
    <form class="lt-panel" aria-label="库存周转率目标配置" novalidate>
      <div class="turnover-target-table-wrap">
        <table class="cec-table turnover-target-table" aria-label="库存周转率季度及年度目标">
          <thead><tr><th scope="col">周期</th><th scope="col" id="turnover-target-unit">目标周转率（次）</th>
            <th scope="col" class="procurement-target-action">操作</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="lt-target-autosave">
        <p role="status"></p>
        <p role="alert" hidden></p>
      </div>
    </form>`,
    onShow: readSavedTargets
  });

  const form = pane.querySelector("form");
  const yearSelect = pane.querySelector("#turnover-target-year");
  const body = form.querySelector("tbody");
  const autosave = bindProcurementTargetAutosave(form, {
    isValid: input => input.validity.valid && (input.value === "" || Number.isFinite(input.valueAsNumber)),
    valueRule: "须填写大于或等于 0 的数值。",
    persist(edits) {
      return saveInventoryTurnoverTargetValues(edits.map(input => ({
        scope: input.name,
        after: input.value === "" ? null : input.valueAsNumber
      })));
    },
    onSaved: setInventoryTurnoverTargetSnapshot,
    formatSaveError(error) {
      if (error?.name === "QuotaExceededError") return "浏览器存储空间不足，库存周转率目标未保存。";
      if (error?.name === "SecurityError") return "浏览器未开放本地数据存储，库存周转率目标未保存。";
      return "库存周转率目标保存失败，请重试。";
    }
  });

  bindProcurementTargetHistory(form, autosave, {
    title: `${title}变更记录`,
    formatValue: value => `${value} 次`,
    readHistory: async () => inventoryTurnoverTargetHistory(await readInventoryTurnoverTargetStore())
  });

  function syncTurnoverTargetInputs(targets) {
    autosave.syncValues(input => targets[input.name]);
  }

  function readSavedTargets() {
    try {
      const targets = loadInventoryTurnoverTargets();
      const storedYears = Object.keys(targets).map(key => Number(key.slice(0, 4)));
      const years = [...new Set([...dashboardYears(1), ...storedYears, year])].sort((a, b) => b - a);
      if (years.join(",") !== [...yearSelect.options].map(option => option.value).join(",")) {
        yearSelect.innerHTML = years.map(value => `<option value="${value}">${value} 年</option>`).join("");
      }
      yearSelect.value = String(year);
      syncTurnoverTargetInputs(targets);
      if (!autosave.hasChanges()) autosave.resetFeedback();
    } catch {
      if (!autosave.hasChanges()) autosave.resetFeedback("", "读取库存周转率目标失败，请刷新后重试。");
    }
  }

  function renderTargetInputs() {
    const periods = quarters.map(quarter => {
      const label = `Q${quarter}`;
      return { scope: `${year}-${label}`, period: `${year} 年 ${label}`, label };
    });
    periods.push({ scope: String(year), period: `${year} 年全年`, label: "年度目标" });
    body.innerHTML = periods.map(({ scope, period, label }) => `<tr><th scope="row">${label}</th>
        <td><input class="lt-target-input" type="number" name="${scope}" min="0" step="any"
          inputmode="decimal" placeholder="未配置" aria-label="${period}目标周转率" aria-describedby="turnover-target-unit"></td>
        ${procurementTargetHistoryAction(scope, period)}
      </tr>`).join("");
    readSavedTargets();
  }

  let yearSelectionVersion = 0;
  yearSelect.addEventListener("change", async () => {
    const requested = Number(yearSelect.value);
    const version = ++yearSelectionVersion;
    const saved = await autosave.flush();
    if (version !== yearSelectionVersion) return;
    if (!saved || autosave.hasChanges()) {
      yearSelect.value = String(year);
      form.querySelector('input[aria-invalid="true"]')?.focus();
      return;
    }
    year = requested;
    renderTargetInputs();
  });

  document.addEventListener("pb:turnover-targets-updated", () => syncTurnoverTargetInputs(loadInventoryTurnoverTargets()));
  window.addEventListener("storage", event => {
    if (event.key === inventoryTurnoverTargetStorageKey || event.key === null) refreshInventoryTurnoverTargetStore();
  });
  window.addEventListener("focus", refreshInventoryTurnoverTargetStore);
  refreshInventoryTurnoverTargetStore();

  renderTargetInputs();
})();
