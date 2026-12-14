function setSelectionMonthlyTarget(targets, period, chain, stage, value) {
  const monthKey = periodKey(period);
  const monthly = targets[monthKey] ||= {};
  const byChain = monthly[stage] ||= {};
  const saved = byChain[chain];
  const before = Number.isSafeInteger(saved) && saved >= 0 ? saved : selectionBaseTarget(stage, period, chain);
  byChain[chain] = value;
  return { scope: `${monthKey}:${chain}`, field: selectionTargetMetrics.get(stage), before, after: value };
}

function saveSelectionMonthlyTargets(targets, stored, changes) {
  saveProcurementTargetStore(selectionTargetStorageKey, targets, stored, changes);
  selectionMonthlyTargets = targets;
}

function selectionBaseTarget(stage, period = periodFor(), chain = pbState.chain) {
  const scopeWeight = chain === "all" ? 1 : .25;
  const periodWeight = period.mode === "year" ? 4 : period.mode === "month" ? 1 / 3 : 1;
  return pbStore.targets[`${periodKey(period)}:selection:${stage}:${chain}`]
    ?? Math.round(scopeWeight * [100, 90, 76, 60, 48, 36, 18][stage] * periodWeight);
}

function selectionMonthlyTargetValue(period, stage, chain) {
  const saved = selectionMonthlyTargets[periodKey(period)]?.[stage]?.[chain];
  return Number.isSafeInteger(saved) && saved >= 0 ? saved : selectionBaseTarget(stage, period, chain);
}
(() => {
  const route = "#system-selection-targets";
  const [year, month] = dashboardToday().split("-").map(Number);
  let period = { mode: "month", year, value: month };
  let displayedYearOptions = "";
  const importHeaders = ["年月", "链群", ...Array.from(selectionTargetMetrics.values(), label => "目标" + label)];

  const pane = smRegisterPage({
    route,
    id: "selection-target-page",
    markup: `<header class="lt-page-head sm-target-head">
      <h2 class="sm-page-title">自选品目标</h2>
      <div class="selection-target-period lt-year-field" role="group" aria-label="目标年月">
        <select id="selection-target-year" aria-label="目标年度"></select>
        <select id="selection-target-month" aria-label="目标月份">
          ${Array.from({ length: 12 }, (_, index) =>
            `<option value="${index + 1}">${index + 1} 月</option>`).join("")}
        </select>
      </div>
    </header>
    <form class="lt-panel" id="selection-target-form" novalidate>
      <div class="cec-actions selection-target-actions" role="group" aria-label="自选品目标数据操作">
        ${smDataAction("import", "导入", 'id="selection-target-import" aria-haspopup="dialog"')}
        ${smDataAction("download", "下载模板", 'id="selection-target-template"')}
        <button type="button" class="link" data-ui-import-history="${selectionTargetImportModule}" aria-haspopup="dialog">导入记录</button>
      </div>
      <div class="selection-target-table-wrap" tabindex="0" aria-label="链群月度目标表，可横向滚动">
        <table class="cec-table selection-target-table" aria-label="链群月度目标">
          <thead><tr><th scope="col">链群</th>
            ${[...selectionTargetMetrics.values()].map(label => `<th scope="col">${label}</th>`).join("")}
            <th scope="col" class="procurement-target-action">操作</th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="lt-target-autosave">
        <p role="status"></p>
        <p role="alert" hidden></p>
      </div>
    </form>`,
    onShow: syncSelectionForm
  });

  const form = pane.querySelector("form");
  const yearSelect = pane.querySelector("#selection-target-year");
  const monthSelect = pane.querySelector("#selection-target-month");
  const body = form.querySelector("tbody");
  const autosave = bindProcurementTargetAutosave(form, {
    isValid: input => input.validity.valid && Number.isSafeInteger(input.valueAsNumber),
    valueRule: "须填写 0 或正整数。",
    persist(edits) {
      const stored = localStorage.getItem(selectionTargetStorageKey);
      const targets = loadSelectionMonthlyTargets(stored);
      const changes = edits.map(input => setSelectionMonthlyTarget(
        targets, period, Number(input.dataset.chain), Number(input.dataset.stage), input.valueAsNumber
      ));
      saveSelectionMonthlyTargets(targets, stored, changes);
    },
    onSaved() {
      syncSelectionInputs();
    }
  });

  bindProcurementTargetHistory(form, autosave, {
    title: "自选品目标变更记录",
    storageKey: selectionTargetStorageKey,
    formatValue: value => fmt(value)
  });

  function syncSelectionInputs() {
    autosave.syncValues(input => selectionMonthlyTargetValue(period, Number(input.dataset.stage), Number(input.dataset.chain)));
  }

  function syncSelectionForm() {
    if (autosave.hasChanges()) syncSelectionInputs();
    else renderForm();
  }

  function renderForm(message = "") {
    const storedYears = Object.keys(selectionMonthlyTargets).flatMap(key => {
      const match = /^([1-9]\d{3})-month-(?:[1-9]|1[0-2])$/.exec(key);
      return match ? [Number(match[1])] : [];
    });
    const years = [...new Set([...dashboardYears(1), ...storedYears, period.year])].sort((a, b) => b - a);
    if (displayedYearOptions !== years.join(",")) {
      displayedYearOptions = years.join(",");
      yearSelect.innerHTML = years.map(value => `<option value="${value}">${value} 年</option>`).join("");
    }
    yearSelect.value = String(period.year);
    monthSelect.value = String(period.value);
    body.innerHTML = selectionTargetChainOrder.map(chain => {
      const name = chains[chain];
      const cells = [...selectionTargetMetrics].map(([stage, label]) => {
        const value = selectionMonthlyTargetValue(period, stage, chain);
        return `<td><input class="lt-target-input" type="number" min="0" step="1" required inputmode="numeric"
          value="${value}" data-stage="${stage}" data-chain="${chain}" aria-label="${esc(name + label)}"></td>`;
      }).join("");
      const scope = `${period.year} 年 ${period.value} 月 · ${name}`;
      return `<tr><th scope="row">${esc(name)}</th>${cells}${procurementTargetHistoryAction(`${periodKey(period)}:${chain}`, scope)}</tr>`;
    }).join("");
    autosave.resetFeedback(message);
  }

  function changeMonth() {
    if (!autosave.flush()) {
      yearSelect.value = String(period.year);
      monthSelect.value = String(period.value);
      return;
    }
    period = { mode: "month", year: Number(yearSelect.value), value: Number(monthSelect.value) };
    renderForm();
  }



  function downloadSelectionTargetTemplate() {
    const download = document.createElement("a");
    download.download = "自选品指标目标导入模板.xlsx";
    download.href = "assets/templates/自选品指标目标导入模板.xlsx";
    document.body.append(download);
    download.click();
    download.remove();
  }

  function parseSelectionTargetSheet(sheet) {
    const header = (sheet.find(row => row.sourceRow === 3) || []).map(uiImportHeaderName);
    const errors = [];
    const columns = importHeaders.map(field => {
      const column = header.indexOf(field);
      if (column < 0) errors.push({ row: 3, field, message: "缺少必填列" });
      else if (column !== header.lastIndexOf(field)) errors.push({ row: 3, field, message: "表头重复" });
      return column;
    });
    const sourceTable = [importHeaders];
    for (const row of sheet) {
      if (row.sourceRow < 5) continue;
      const values = columns.map(column => String(row[column] ?? "").trim());
      if (values[0].startsWith("【示例】") || !values.some(Boolean)) continue;
      sourceTable.push(Object.assign(values, { sourceRow: row.sourceRow }));
    }
    const rows = [];
    if (!errors.length && sourceTable.length === 1) errors.push({ row: 5, message: "请从第 5 行填写实际数据" });
    if (sourceTable.length > 3001) errors.push({ row: 3, message: "单次最多导入 3000 行，请拆分文件" });
    if (errors.length) return { errors, sourceTable, rows };

    const chainIndexes = new Map(selectionTargetChainOrder.map(chain => [chains[chain].normalize("NFKC"), chain]));
    const seen = new Map();
    for (const values of sourceTable.slice(1)) {
      const [monthText, chainText, ...metrics] = values;
      const row = values.sourceRow;
      const errorsBefore = errors.length;
      const report = (field, message) => errors.push({ row, field, message });
      const dateParts = /^([1-9]\d{3})[/-](0?[1-9]|1[0-2])(?:[/-](\d{1,2}))?$/.exec(monthText.normalize("NFKC"));
      let targetPeriod;
      if (dateParts) {
        const [, yearText, monthValue, day = "1"] = dateParts;
        try {
          uiImportDate(`${yearText}/${monthValue.padStart(2, "0")}/${day.padStart(2, "0")}`, "年月");
          targetPeriod = { mode: "month", year: Number(yearText), value: Number(monthValue) };
        } catch {}
      }
      if (!targetPeriod) report("年月", "请填写有效年月，格式为 YYYY/MM");
      const chain = chainIndexes.get(chainText.normalize("NFKC"));
      if (chain === undefined) report("链群", chainText ? "请填写目标配置页中的链群名称" : "请填写链群");

      const amounts = metrics.map((value, index) => {
        const normalized = value.normalize("NFKC");
        const count = Number(normalized);
        if (!/^\d+$/.test(normalized) || !Number.isSafeInteger(count)) {
          report(importHeaders[index + 2], value ? "请填写 0 或正整数" : "请填写目标数量，没有数量时填 0");
        }
        return count;
      });
      if (targetPeriod && chain !== undefined) {
        const key = `${periodKey(targetPeriod)}:${chain}`;
        const previous = seen.get(key);
        if (previous) report("链群", `与第 ${previous} 行的年月和链群重复，每个组合只填写一行`);
        else seen.set(key, row);
      }
      if (errors.length === errorsBefore) rows.push({ period: targetPeriod, chain, amounts });
    }
    return { errors, sourceTable, rows };
  }

  function reviewSelectionTargetImport(batch) {
    batch.saved = localStorage.getItem(selectionTargetStorageKey);
    const targets = loadSelectionMonthlyTargets(batch.saved);
    const stages = [...selectionTargetMetrics.keys()];
    let added = 0;
    let updated = 0;
    const preview = [];
    const changes = [];
    const months = new Set();
    for (const { period: targetPeriod, chain, amounts } of batch.rows) {
      const month = `${targetPeriod.year}/${String(targetPeriod.value).padStart(2, "0")}`;
      months.add(month);
      const monthly = targets[periodKey(targetPeriod)] ||= {};
      const previous = stages.map(stage => monthly[stage]?.[chain]);
      if (previous.every(value => value === undefined)) added++;
      else if (previous.some((value, index) => value !== amounts[index])) updated++;
      stages.forEach((stage, index) => {
        changes.push(setSelectionMonthlyTarget(targets, targetPeriod, chain, stage, amounts[index]));
      });
      if (preview.length < 10) preview.push([month, esc(chains[chain]), ...amounts.map(amount => fmt(amount))]);
    }
    batch.next = targets;
    batch.changes = changes;
    batch.coverageMonths = [...months].sort();
    const unchanged = batch.rows.length - added - updated;

    return new Promise(resolve => {
      const review = document.createElement("dialog");
      review.id = "selection-target-import-review";
      review.className = "cec-dialog cec-import-dialog ui-import-modal";
      review.setAttribute("aria-labelledby", "selection-target-review-title");
      review.innerHTML = `<header><h2 id="selection-target-review-title">核对自选品目标</h2>
        <button type="button" class="cec-close" data-selection-review-close aria-label="关闭">×</button></header>
        <div class="cec-import-body">
          <p class="ui-import-coverage">新增 ${added} 条 · 更新 ${updated} 条 · 无变化 ${unchanged} 条</p>
          ${batch.rows.length > preview.length ? `<p>预览前 ${preview.length} 条，共 ${batch.rows.length} 条</p>` : ""}
          ${uiHistoryTable(importHeaders, preview)}
        </div>
        <footer><div><button type="button" class="btn" data-selection-review-close>取消</button>
          <button type="button" class="btn primary" data-selection-review-confirm>确认保存</button></div></footer>`;
      review.querySelectorAll("[data-selection-review-close]").forEach(button => {
        button.onclick = () => review.close();
      });
      review.querySelector("[data-selection-review-confirm]").onclick = () => review.close("confirm");
      review.addEventListener("close", () => {
        review.remove();
        resolve(review.returnValue === "confirm");
      }, { once: true });
      document.body.append(review);
      review.showModal();
    });
  }

  function commitSelectionTargetImport(batch) {
    const save = () => {
      if (localStorage.getItem(selectionTargetStorageKey) !== batch.saved) {
        throw Error("目标配置已更新，请重新校验后导入");
      }
      try {
        saveSelectionMonthlyTargets(batch.next, batch.saved, batch.changes);
      } catch {
        throw Error("无法保存目标，请检查浏览器本地存储空间");
      }
    };
    return navigator.locks ? navigator.locks.request(selectionTargetStorageKey, save) : save();
  }

  function openSelectionTargetImport() {
    autosave.flush();
    const dialog = document.createElement("dialog");
    dialog.id = "selection-target-import-dialog";
    dialog.className = "cec-dialog cec-import-dialog";
    dialog.setAttribute("aria-labelledby", "selection-target-import-title");
    dialog.innerHTML = `<header><h2 id="selection-target-import-title">导入自选品目标</h2>
      <button type="button" class="cec-close" data-ui-import-close aria-label="关闭">×</button></header>
      <div class="cec-import-body">
        <div class="cec-import-tools"><button type="button" class="link" data-selection-import-template>下载模板</button></div>
        <p class="ui-import-coverage">从第 5 行填写，年月格式为 YYYY/MM。所有目标数量必填，没有数量时填 0。<br>同一年月和链群只填写一行。确认后更新文件中列出的目标。</p>
        <label class="cec-upload"><input id="selection-target-import-file" type="file" accept=".xlsx"
          aria-label="选择自选品目标文件" data-upload-module="${selectionTargetImportModule}"
          data-upload-hint="支持单表 .xlsx，最大 5 MB，单次最多 3000 行"></label>
      </div>
      <footer><div><button type="button" class="btn" data-ui-import-close>取消</button>
        <button type="button" class="btn primary" data-selection-import-confirm disabled>确认导入</button></div></footer>`;
    dialog.querySelector("[data-selection-import-template]").onclick = downloadSelectionTargetTemplate;
    dialog.querySelectorAll("[data-ui-import-close]").forEach(button => { button.onclick = () => dialog.close(); });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    uiBindImportFlow({
      dialog,
      input: dialog.querySelector("input"),
      button: dialog.querySelector("[data-selection-import-confirm]"),
      read: async file => cwReadXlsx(await file.arrayBuffer()),
      parse: parseSelectionTargetSheet,
      review: reviewSelectionTargetImport,
      commit: commitSelectionTargetImport,
      historyMeta: batch => ({ coverageMonths: batch.coverageMonths }),
      done: batch => {
        dialog.close();
        if (!batch.rows.some(row => periodKey(row.period) === periodKey(period))) {
          const [year, value] = batch.coverageMonths.at(-1).split("/").map(Number);
          period = { mode: "month", year, value };
        }
        renderForm(`已导入 ${batch.rows.length} 条月度目标`);
      }
    });
  }

  pane.querySelector("#selection-target-import").onclick = openSelectionTargetImport;
  pane.querySelector("#selection-target-template").onclick = downloadSelectionTargetTemplate;
  yearSelect.addEventListener("change", changeMonth);
  monthSelect.addEventListener("change", changeMonth);

  window.addEventListener("storage", event => {
    if (event.key !== selectionTargetStorageKey && event.key !== null) return;
    try {
      selectionMonthlyTargets = loadSelectionMonthlyTargets();
    } catch {
      return;
    }
    if (smActiveRoute === route) syncSelectionForm();
  });
})();
