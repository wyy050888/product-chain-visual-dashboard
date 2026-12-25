  function readPlanRiskLedger() {
    const saved = localStorage.getItem(planRiskStoreKey);
    const records = JSON.parse(saved ?? "[]");
    if (!Array.isArray(records)) throw Error("预警台账无法读取");
    return { saved, records };
  }

  function planProductThumbnail(image, size = 48) {
    return image
      ? `<img class="risk-thumb" ${XI(image)} alt="" width="${size}" height="${size}" loading="lazy" decoding="async">`
      : '<span class="risk-thumb risk-shop-icon" aria-label="产品暂无图片">品</span>';
  }

  function planRiskProductCell(product) {
    return `<div class="prodname ps-risk-product">${planProductThumbnail(product.image)}<div><strong>${h(product.name)}</strong>
      <small>SPU码 ${h(product.spuCode)}</small></div></div>`;
  }

  function planRiskInventorySnapshot(entries, ledger, range) {
    const spuIds = new Set(entries.map(({ product }) => product.spuId).filter(Boolean));
    if (!spuIds.size) return new Map();
    return ii(range, () => new Map(
      ledger.filter((row) => spuIds.has(row.spuId)).map((row) => {
        const { warehouse, transit, factoryAvailable, sellableUnits, purchaseOpen, factoryUnrefurbished } = Ps(row);
        const parts = [warehouse, transit, factoryAvailable, purchaseOpen, factoryUnrefurbished];
        const totalStock = parts.every(Number.isFinite) ? parts.reduce((sum, value) => sum + value, 0) : null;
        return [row.spuId, { totalStock, sellableUnits, warehouse, factoryAvailable }];
      })
    ));
  }

  function renderPlanRisk(page = 1) {
    const panel = board.querySelector(".ps-risk");
    if (!panel || state.department !== "management") return;
    const { mode, anchor, season } = planRiskFilters;
    const bounds = periodBounds(mode, anchor);
    let records = [];
    let emptyText = "当前筛选暂无预警记录。";
    try {
      const ledger = readPlanRiskLedger();
      records = ledger.saved === null ? planRiskExamples : ledger.records;
    } catch {
      emptyText = "无法读取预警台账，请检查浏览器本地存储。";
    }
    const today = Ma();
    const snapshotRange = { start: q(today, -29), end: today };
    const inventoryLedger = ii(snapshotRange, Vt);
    const warehouseStock = inventoryLedger.map(({ spuId, num: warehouse }) => ({ spuId, warehouse }));
    const stockout = KF(warehouseStock, bounds, GF, 1);
    const entries = summarizePlanRiskRows(records, bounds, stockout);
    const categoryEntries = entries.filter(({ product }) => planCategoryMatches("risk", product));
    const seasonEntries = entries.filter((entry) => season === "all" || entry.season === season);
    const filtered = filterPlanCategory("risk", seasonEntries).sort((left, right) =>
      right.warnings - left.warnings || left.product.name.localeCompare(right.product.name, "zh-CN"));
    const sortByStock = planRiskStockColumns.some(([key]) => key === planRiskSort.key);
    const allStock = sortByStock ? planRiskInventorySnapshot(filtered, inventoryLedger, snapshotRange) : null;
    const nameDirection = planRiskSort.direction === "asc" ? 1 : -1;
    const rows = planRiskSort.key === "name"
      ? filtered.sort((left, right) => nameDirection * left.product.name.localeCompare(right.product.name, "zh-CN"))
      : _r(filtered, planRiskSort, (row, key) => allStock ? allStock.get(row.product.spuId)?.[key] : row[key]);
    const pageSize = E("ps-risk-pages", 10);
    const current = Math.min(page, Math.ceil(rows.length / pageSize) || 1);
    const start = (current - 1) * pageSize;
    const visibleRows = rows.slice(start, start + pageSize);
    const inventory = allStock ?? planRiskInventorySnapshot(visibleRows, inventoryLedger, snapshotRange);
    const rowHtml = visibleRows.map(({ product, stockoutDays, warnings }, index) => {
      const stock = inventory.get(product.spuId) ?? {};
      return `<tr>
        <td class="ps-risk-rank">${start + index + 1}</td><td class="ps-identity">${planRiskProductCell(product)}</td>
        ${planRiskStockColumns.map(([key]) =>
          `<td class="ps-number">${planQuantity(stock[key], "件")}</td>`).join("")}
        <td class="ps-number">${planQuantity(stockoutDays, "天")}</td>
        <td class="ps-number">${planQuantity(warnings, "次")}</td>${planSpuActionCell(product, "stock")}</tr>`;
    });
    const header = `<thead><tr>${planRiskHeaders.map(([label, style, formula, key]) => {
      const title = key ? qd(key, label, planRiskSort, 4, defaultPlanRiskSort) : h(label);
      return `<th scope="col" class="${style}">${title}${tableMetricHelp(label, formula)}</th>`;
    }).join("")}</tr></thead>`;
    const result = panel.querySelector("[data-ps-risk-results]");
    const scrollLeft = result.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
    result.innerHTML = table(planRiskHeaders, rowHtml, "ps-risk-table", emptyText, header);
    result.querySelector(".ps-table-wrap").scrollLeft = scrollLeft;
    Gs(result, planRiskSort);
    const pager = panel.querySelector("[data-ps-risk-pages]");
    pager.innerHTML = rows.length ? tt(rows.length, current, pageSize) : "";
    vr(pager, (nextPage) => {
      const hadFocus = pager.contains(document.activeElement);
      renderPlanRisk(nextPage);
      const list = panel.querySelector("[data-ps-risk-results] .ps-table-wrap");
      const top = list.getBoundingClientRect().top - planningHeaderBottom() - 8;
      window.scrollBy({ top, behavior: "instant" });
      if (hadFocus) list.focus({ preventScroll: true });
    }, "ps-risk-pages");
    panel.querySelectorAll("[data-ps-risk-season]").forEach((button) => {
      const key = button.dataset.psRiskSeason;
      button.setAttribute("aria-pressed", String(key === season));
      button.querySelector("span").textContent = key === "all" ? categoryEntries.length : categoryEntries.filter((entry) => entry.season === key).length;
    });
    panel.querySelectorAll("[data-ps-risk-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psRiskMode === mode));
    });
    const oldestYear = records.reduce((year, row) => Math.min(year, Number(row.date.slice(0, 4))), Number(firstDate.slice(0, 4)));
    const field = panel.querySelector("[data-ps-risk-period]");
    const focused = field.contains(document.activeElement) ?
      (document.activeElement.hasAttribute("data-ps-year") ? "[data-ps-year]" : "[data-ps-period]") : "";
    field.innerHTML = periodDropdowns(mode, anchor, oldestYear);
    if (focused) field.querySelector(focused)?.focus({ preventScroll: true });
  }

  function parsePlanRiskImport(sheet) {
    const fields = planRiskImportFields.map(G5);
    const fieldLabel = (value) => {
      const label = G5(value);
      return ["SPU编码", "产品SPU码"].includes(label) ? "SPU码" : label;
    };
    const headerIndex = sheet.findIndex((row) => row.some((value) => fields.includes(fieldLabel(value))));
    const sourceTable = [planRiskImportFields];
    if (headerIndex < 0) {
      return { sourceTable, errors: [{ row: 1, message: `未找到${planRiskModuleLabel}模板的表头，请使用下载的模板` }] };
    }
    const header = sheet[headerIndex].map(fieldLabel);
    const headerRow = sheet[headerIndex].sourceRow || headerIndex + 1;
    const errors = [];
    const columns = fields.map((field) => {
      const position = header.indexOf(field);
      if (position < 0) errors.push({ row: headerRow, field, message: "缺少必填列" });
      else if (position !== header.lastIndexOf(field)) errors.push({ row: headerRow, field, message: "表头重复" });
      return position;
    });
    if (errors.length) return { errors, sourceTable: sheet.slice(headerIndex) };
    for (const [index, entry] of sheet.slice(headerIndex + 1).entries()) {
      const cells = columns.map((column) => String(entry[column] ?? "").trim());
      if (cells[0].startsWith("【示例】")) continue;
      if (!cells.some(Boolean) && entry.some((value) => String(value ?? "").trim())) continue;
      sourceTable.push(Object.assign(cells, { sourceRow: entry.sourceRow || headerRow + index + 1 }));
    }
    const rows = sourceTable.slice(1).filter((row) => row.some(Boolean));
    if (!rows.length) errors.push({ row: headerRow, message: "请在示例行下方填写实际数据" });
    if (rows.length > 3000) errors.push({ row: headerRow, message: "单次最多导入 3000 行，请拆分文件" });
    if (errors.length) return { errors, sourceTable };

    const records = new Map();
    for (const row of rows) {
      const [monthInput, spuCode, spuName, warningInput] = row;
      const before = errors.length;
      const error = (field, message) => errors.push({ row: row.sourceRow, field, message });
      let date;
      try {
        const match = /^(\d{4})[/-](\d{1,2})(?:[/-]0?1)?$/.exec(monthInput.normalize("NFKC"));
        if (!match) throw Error("请填写 YYYY/MM 格式的月份");
        const [, year, month] = match;
        date = W5(`${year}/${month.padStart(2, "0")}/01`, "发生日期");
        if (date > cutoff) throw Error("发生月份不能晚于当前月份");
      } catch (issue) {
        error("发生日期", issue.message);
      }
      if (!planRiskCatalog.has(spuCode)) error("SPU码", spuCode ? "找不到对应的 SPU 档案，请核对编码" : "请填写 SPU 码");
      if (!spuName) error("SPU名称", "请填写 SPU 名称");
      const normalized = warningInput.normalize("NFKC");
      const warning = Number(normalized);
      if (!/^\d+$/.test(normalized) || !Number.isSafeInteger(warning)) {
        error(planRiskWarningLabel, warningInput ? "请填写非负整数" : "无发生次数请填写 0");
      }
      if (errors.length !== before) continue;

      const key = planRiskMonthKey({ date, spuCode });
      const count = warning + (records.get(key)?.count ?? 0);
      if (!Number.isSafeInteger(count)) {
        error(planRiskWarningLabel, "同月同 SPU 合计超出可统计范围");
        continue;
      }
      records.set(key, { date, spuCode, count, type: planRiskWarningType });
    }
    return { errors, records, sourceTable };
  }

  function reviewPlanRiskImport(batch) {
    const { saved, records } = readPlanRiskLedger();
    const next = [];
    const previous = new Map();
    for (const record of records) {
      if (record.type !== planRiskWarningType) {
        next.push(record);
        continue;
      }
      const key = planRiskMonthKey(record);
      if (!batch.records.has(key)) next.push(record);
      else previous.set(key, (previous.get(key) ?? 0) + record.count);
    }
    let added = 0;
    let updated = 0;
    for (const [key, record] of batch.records) {
      if (!previous.has(key)) added++;
      else if (previous.get(key) !== record.count) updated++;
      next.push(record);
    }
    const unchanged = batch.records.size - added - updated;
    batch.saved = saved;
    batch.next = next;
    return new Promise((resolve) => {
      const review = document.createElement("dialog");
      review.className = "cec-dialog cec-import-dialog ui-import-modal";
      review.setAttribute("aria-labelledby", "ps-risk-review-title");
      review.innerHTML = `<header><h2 id="ps-risk-review-title">核对${h(planRiskModuleLabel)}导入</h2></header>
        <div class="cec-import-body"><p class="ui-import-coverage">新增 ${added} 组 · 更新 ${updated} 组 · 无变化 ${unchanged} 组</p>
        <p>同月同 SPU 的对外风险预警次数在文件内合计，台账采用本次导入结果。</p></div>
        <footer><div><button type="button" class="btn" data-ps-risk-review-cancel>取消</button>
          <button type="button" class="btn primary" data-ps-risk-review-confirm>确认保存</button></div></footer>`;
      review.querySelector("[data-ps-risk-review-cancel]").onclick = () => review.close();
      review.querySelector("[data-ps-risk-review-confirm]").onclick = () => review.close("confirm");
      review.addEventListener("close", () => { review.remove(); resolve(review.returnValue === "confirm"); }, { once: true });
      document.body.append(review);
      review.showModal();
    });
  }

  function savePlanRiskImport(batch) {
    const save = () => {
      if (localStorage.getItem(planRiskStoreKey) !== batch.saved) throw Error("预警台账已更新，请重新校验后导入");
      try {
        localStorage.setItem(planRiskStoreKey, JSON.stringify(batch.next));
      } catch {
        throw Error("无法保存预警台账，请检查浏览器本地存储空间");
      }
    };
    return navigator.locks ? navigator.locks.request(planRiskStoreKey, save) : save();
  }

  function openPlanRiskImport() {
    const dialog = document.createElement("dialog");
    dialog.id = "ps-risk-import";
    dialog.className = "cec-dialog cec-import-dialog";
    dialog.setAttribute("aria-labelledby", "ps-risk-import-title");
    dialog.innerHTML = `<header><h2 id="ps-risk-import-title">导入${h(planRiskModuleLabel)}数据</h2>
      <button type="button" class="cec-close" data-ui-import-close aria-label="关闭">×</button></header>
      <div class="cec-import-body">
        <div class="ps-import-template">
          <p>按月份（YYYY/MM）和 SPU 填写对外风险预警次数，无发生次数填 0。SPU 码需匹配看板档案。</p>
          <button type="button" class="link cec-text-button" data-ps-risk-template>下载模板</button>
        </div>
        <label class="cec-upload"><input type="file" id="ps-risk-file" accept=".xlsx,.csv" aria-label="选择${h(planRiskModuleLabel)}数据文件"
          data-upload-module="${h(planRiskImportModule)}" data-upload-hint="支持单表 .xlsx 或 .csv，最大 5MB，单次最多 3000 行">
          <strong>点击或拖拽文件到此处</strong></label>
      </div>
      <footer><div><button type="button" class="btn" data-ui-import-close>取消</button>
        <button type="button" class="btn primary" data-ps-risk-confirm disabled>确认导入</button></div></footer>`;
    dialog.querySelectorAll("[data-ui-import-close]").forEach((button) => { button.onclick = () => dialog.close(); });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    const exampleProduct = planRiskCatalog.values().next().value;
    const code = exampleProduct?.spuCode || "SPU001";
    const name = exampleProduct?.name || "产品名称";
    dialog.querySelector("[data-ps-risk-template]").onclick = () => {
      np(planRiskImportFields, [], "计划部风险预警导入模板", {
        required: planRiskImportFields,
        example: [cutoff.slice(0, 7).replace("-", "/"), code, name, 1],
        layout: { numericColumns: [3] }
      });
    };
    og({ dialog, input: dialog.querySelector("input"), button: dialog.querySelector("[data-ps-risk-confirm]"),
      parse: parsePlanRiskImport, review: reviewPlanRiskImport, commit: savePlanRiskImport,
      historyMeta: (batch) => batch.errors.length ? {} : {
        coverageMonths: [...new Set([...batch.records.values()].map(({ date }) => date.slice(0, 7)))].sort()
      },
      done: () => { dialog.close(); renderPlanRisk(); } });
  }

  function shippingMonthlyRecordKey(month, field) {
    return `${month}:${field}`;
  }

  function isShippingMonth(month) {
    return typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  }

  function isShippingCount(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function readShippingMonthlyMetrics() {
    const saved = localStorage.getItem(shippingMonthlyStoreKey);
    const rows = saved === null ? [] : JSON.parse(saved);
    if (!Array.isArray(rows)) throw Error("发货部月度台账格式无效");
    const records = new Map();
    for (const row of rows) {
      const metric = shippingImportMetrics.find(({ field }) => field === row?.field);
      const retired = Object.hasOwn(retiredShippingMetrics, row?.field);
      const numeratorValid = metric?.collection === "manual" || retired
        ? isShippingCount(row.numerator) && row.numerator <= row.denominator : row?.numerator === undefined;
      if ((!metric && !retired) || !isShippingMonth(row.month) || !isShippingCount(row.denominator) || !numeratorValid) {
        throw Error("发货部月度台账存在无效记录");
      }
      records.set(shippingMonthlyRecordKey(row.month, row.field), row);
    }
    return { saved, records };
  }

  function normalizeShippingDate(value) {
    const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(String(value ?? "").trim().normalize("NFKC"));
    if (!match) throw Error("请填写 YYYY/MM/DD 格式的日期");
    const [, year, month, day] = match;
    return W5(`${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")}`);
  }

  function parseShippingCount(value) {
    const text = String(value ?? "").trim().normalize("NFKC");
    return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text) ? Number(text.replaceAll(",", "")) : NaN;
  }

  function readShippingDailyMetrics() {
    const saved = localStorage.getItem(shippingDailyStoreKey);
    const rows = saved === null ? [] : JSON.parse(saved);
    if (!Array.isArray(rows)) throw Error("发货部日度台账格式无效");
    const records = new Map();
    for (const row of rows) {
      if (normalizeShippingDate(row?.date) !== row.date ||
          shippingDailyColumns.some(([, field]) => !isShippingCount(row[field])) ||
          shippingImportMetrics.some(({ field, denominator, collection }) =>
            collection === "manual" && row[field] > row[denominator])) {
        throw Error("发货部日度台账存在无效记录");
      }
      records.set(row.date, row);
    }
    return { saved, records };
  }

  function parseShippingDailyImport(sheet, headerIndex) {
    const errors = [];
    const records = new Map();
    const header = sheet[headerIndex];
    const headerRow = header.sourceRow || headerIndex + 1;
    const labels = header.map(G5);
    const columns = shippingDailyHeaders.map((field) => {
      const first = labels.indexOf(field);
      if (first < 0) errors.push({ row: headerRow, field, message: "缺少必填列" });
      else if (first !== labels.lastIndexOf(field)) errors.push({ row: headerRow, field, message: "表头重复" });
      return first;
    });
    const sourceTable = [shippingDailyHeaders];
    for (const [index, row] of sheet.slice(headerIndex + 1).entries()) {
      const values = columns.map((column) => String(row[column] ?? "").trim());
      if (values[0].startsWith("【示例】")) continue;
      if (!row.some((cell) => String(cell ?? "").trim())) continue;
      sourceTable.push(Object.assign(values, { sourceRow: row.sourceRow || headerRow + index + 1 }));
    }
    const rows = sourceTable.slice(1);
    if (rows.length > 3000) errors.push({ row: headerRow, message: "单次最多导入 3000 行，请拆分文件" });
    if (!errors.length && !rows.length) errors.push({ row: headerRow, message: "请在示例行下方填写实际数据" });
    if (errors.length) return { daily: true, errors, records, sourceTable };

    for (const row of rows) {
      const [dateInput, ...counts] = row;
      const before = errors.length;
      const error = (field, message) => errors.push({ row: row.sourceRow, field, message });
      let date;
      try {
        date = normalizeShippingDate(dateInput);
        if (date < firstDate || date > cutoff) throw Error("日期须在可统计范围内");
      } catch (issue) {
        error("日期", issue.message);
      }

      const record = { date };
      shippingDailyColumns.forEach(([label, field], index) => {
        const value = parseShippingCount(counts[index]);
        if (!isShippingCount(value)) error(label, counts[index] ? "请填写非负整数" : "无数量请填写 0");
        record[field] = value;
      });
      for (const metric of shippingImportMetrics) {
        if (metric.collection === "manual" && record[metric.field] > record[metric.denominator]) {
          const label = shippingDailyColumns.find(([, field]) => field === metric.field)[0];
          error(label, "不能大于对应的应计数量");
        }
      }
      if (records.has(date)) error("日期", "同一日期只能填写一行");
      if (errors.length === before) records.set(date, record);
    }
    const coverageMonths = [...new Set([...records.keys()].map((date) => date.slice(0, 7)))].sort();
    return { daily: true, errors, records, sourceTable, coverageMonths };
  }

  function parseShippingImport(sheet, month) {
    const headerIndex = sheet.findIndex((row) => row.some((cell) => shippingDailyHeaders.includes(G5(cell))));
    return headerIndex < 0 ? parseShippingMonthlyImport(sheet, month) : parseShippingDailyImport(sheet, headerIndex);
  }

  function parseShippingMonthlyImport(sheet, month) {
    const errors = [];
    const records = new Map();
    const header = sheet[0] ?? [];
    const columns = new Map();
    const headerRow = header.sourceRow || 1;
    if (!isShippingMonth(month) || month < firstDate.slice(0, 7) || month > cutoff.slice(0, 7)) {
      errors.push({ row: headerRow, field: "所属月份", message: "请选择可统计的月份" });
    }
    header.forEach((value, index) => {
      const field = G5(value);
      if (!shippingImportFields.includes(field)) return;
      if (columns.has(field)) errors.push({ row: headerRow, field, message: "表头重复" });
      columns.set(field, index);
    });
    for (const field of ["指标", "分母"]) {
      if (!columns.has(field)) errors.push({ row: headerRow, field, message: "缺少必填列" });
    }
    if (sheet.length > 3001) errors.push({ row: headerRow, message: "单次最多导入 3000 行，请拆分文件" });
    if (errors.length) return { month, records, errors };

    const sourceTable = [header];
    for (const [index, row] of sheet.slice(1).entries()) {
      const cell = (field) => String(row[columns.get(field)] ?? "").trim().normalize("NFKC");
      const name = cell("指标");
      if (Object.values(retiredShippingMetrics).includes(name)) continue;
      const left = cell("分子");
      const right = cell("分母");
      const metric = shippingImportMetrics.find(({ label }) => label.normalize("NFKC") === name);
      const extraValues = row.slice(header.length).some((value) => String(value ?? "").trim());
      if (!extraValues && !left && !right && (!name || metric)) continue;
      sourceTable.push(row);
      const rowNumber = row.sourceRow || index + 2;
      const error = (field, message) => errors.push({ row: rowNumber, field, message });
      if (extraValues) {
        error("数据列", "有数据超出表头范围，请检查文件列数和 CSV 分隔符");
        continue;
      }
      if (!metric) {
        error("指标", "请填写模板中的人工导入或混合取数指标");
        continue;
      }
      const before = errors.length;
      const denominator = parseShippingCount(right);
      if (!isShippingCount(denominator)) error("分母", "请填写非负整数");
      const record = { month, field: metric.field, denominator };
      if (metric.collection === "manual") {
        const numerator = parseShippingCount(left);
        if (!isShippingCount(numerator)) error("分子", "请填写非负整数");
        else if (isShippingCount(denominator) && numerator > denominator) error("分子", "不能大于分母");
        record.numerator = numerator;
      } else if (left) {
        error("分子", "混合取数指标由系统取得分子，请留空");
      }
      const key = shippingMonthlyRecordKey(month, metric.field);
      if (records.has(key)) error("指标", "同一月份同一指标只能填写一次");
      if (errors.length === before) records.set(key, record);
    }
    if (!records.size && !errors.length) {
      errors.push({ row: headerRow, field: "数据", message: "请至少填写一条月度指标记录" });
    }
    return { month, records, errors, sourceTable };
  }

  function reviewShippingImport(batch) {
    const { saved, records } = batch.daily ? readShippingDailyMetrics() : readShippingMonthlyMetrics();
    let added = 0;
    let updated = 0;
    for (const [key, next] of batch.records) {
      const previous = records.get(key);
      if (!previous) added++;
      else if (Object.keys(next).some((field) => previous[field] !== next[field])) updated++;
      records.set(key, next);
    }
    batch.saved = saved;
    batch.next = [...records.values()];
    const unchanged = batch.records.size - added - updated;
    const recordsToImport = [...batch.records.values()];
    const dates = batch.daily ? [...batch.records.keys()].sort() : [];
    const periodLabel = batch.daily
      ? rangeLabel({ start: dates[0], cutoff: dates.at(-1) })
      : `所属月份 ${batch.month.slice(0, 4)} 年 ${Number(batch.month.slice(5))} 月`;
    const headers = batch.daily ? shippingDailyHeaders : ["指标", "导入分子", "导入分母"];
    const numericFields = batch.daily ? shippingDailyColumns.map(([, field]) => field) : ["numerator", "denominator"];
    const formatRow = batch.daily ? (record) => [
      record.date.replaceAll("-", "/"), ...numericFields.map((field) => qty.format(record[field]))
    ] : (record) => [
      h(shippingImportMetrics.find(({ field }) => field === record.field).label),
      record.numerator === undefined ? "系统取数" : qty.format(record.numerator),
      qty.format(record.denominator)
    ];
    return new Promise((resolve) => {
      const review = document.createElement("dialog");
      review.id = "ps-shipping-import-review";
      review.className = "cec-dialog cec-import-dialog ui-import-modal";
      review.setAttribute("aria-labelledby", "ps-shipping-review-title");
      review.innerHTML = `<header><h2 id="ps-shipping-review-title">核对发货部数据</h2></header>
        <div class="cec-import-body"><p class="ui-import-coverage">${periodLabel} · 新增 ${added} 条 · 更新 ${updated} 条 · 无变化 ${unchanged} 条</p>
        <div data-ps-shipping-preview></div></div>
        <footer><div><button type="button" class="btn" data-ps-shipping-review-cancel>取消</button>
          <button type="button" class="btn primary" data-ps-shipping-review-confirm>确认保存</button></div></footer>`;
      const preview = review.querySelector("[data-ps-shipping-preview]");
      const sort = {};
      const numericColumns = numericFields.map((_, index) => index + 1);
      function paint() {
        const ordered = _r(recordsToImport, sort, (record, key) => record[numericFields[Number(key) - 1]]);
        preview.innerHTML = $I(headers, ordered.map(formatRow), supplyChainImportHeadings(numericColumns, sort));
        Gs(preview, sort);
      }
      preview.onclick = (event) => handleSupplyChainTableSort(event, preview, sort, paint);
      paint();
      review.querySelector("[data-ps-shipping-review-cancel]").onclick = () => review.close();
      review.querySelector("[data-ps-shipping-review-confirm]").onclick = () => review.close("confirm");
      review.addEventListener("close", () => { review.remove(); resolve(review.returnValue === "confirm"); }, { once: true });
      document.body.append(review);
      review.showModal();
    });
  }

  function saveShippingImport(batch) {
    const storageKey = batch.daily ? shippingDailyStoreKey : shippingMonthlyStoreKey;
    const save = () => {
      if (localStorage.getItem(storageKey) !== batch.saved) {
        throw Error("发货部台账已更新，请重新校验后导入");
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(batch.next));
      } catch {
        throw Error("无法保存发货部台账，请检查浏览器本地存储空间");
      }
    };
    return navigator.locks ? navigator.locks.request(storageKey, save) : save();
  }

  function openShippingImport() {
    const dialog = document.createElement("dialog");
    dialog.id = "ps-shipping-monthly-import";
    dialog.className = "cec-dialog cec-import-dialog";
    dialog.setAttribute("aria-labelledby", "ps-shipping-import-title");
    const batchMonth = personnelPeriods.shipping.anchor.slice(0, 7);
    dialog.innerHTML = `<header><h2 id="ps-shipping-import-title">导入发货部数据</h2>
      <button type="button" class="cec-close" data-ui-import-close aria-label="关闭">×</button></header>
      <div class="cec-import-body">
        <div class="ps-import-template">
          <p>按表内日期统计。填写示例行下方的数据，数量为空时填 0。同一日期以最近一次导入为准。</p>
          <a class="cec-text-button" data-ps-shipping-template download="发货部数据统计表.xlsx" href="data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${shippingImportTemplate}">下载模板</a>
        </div>
        <label class="cec-upload"><input type="file" id="ps-shipping-monthly-file" accept=".xlsx,.csv" aria-label="选择发货部数据文件"
           data-upload-module="${h(shippingMonthlyImportModule)}" data-upload-hint="支持单表 .xlsx 或 .csv，最大 5MB">
           <strong>点击或拖拽文件到此处</strong></label>
      </div>
      <footer><div><button type="button" class="btn" data-ui-import-close>取消</button>
        <button type="button" class="btn primary" data-ps-shipping-import-confirm disabled>确认导入</button></div></footer>`;
    dialog.querySelectorAll("[data-ui-import-close]").forEach((button) => { button.onclick = () => dialog.close(); });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    og({
      dialog, input: dialog.querySelector("input[type=file]"), button: dialog.querySelector("[data-ps-shipping-import-confirm]"),
      parse: (sheet) => parseShippingImport(sheet, batchMonth),
      review: reviewShippingImport, commit: saveShippingImport,
      historyMeta: (batch) => ({ coverageMonths: batch.daily ? batch.coverageMonths ?? [] : [batch.month] }),
      done: () => { dialog.close(); if (!board.hidden && state.department === "shipping") renderStats(); }
    });
  }

  const stagnantColumns = [
    ["staleUnits", "库存", "staleUnits"], ["staleValue", "货值", "staleValueCents"],
    ["age", "最高库龄区间", "bandMin"], ["responsibleChannel", "责任渠道"],
    ["warehouse", "我司可售库存", "warehouse"], ["coverage15", "我司可售天数", "coverage15"],
    ["dailyNet15", "近15日均净销量", "dailyNet15"]
  ];
  const stagnantSortFields = new Map(stagnantColumns.filter(([, , field]) => field).map(([key, , field]) => [key, field]));
  const defaultStagnantSort = { key: "staleValue", direction: "desc" };
  const stagnantSort = { ...defaultStagnantSort };
  let stagnantSeason = "all";
  let planStagnantRows = [];
  const stagnantSeasonRows = () => planStagnantRows.filter((row) => stagnantSeason === "all" || row.attribute === stagnantSeason);
  const sortStagnantRows = (rows, sort) => _r(rows, sort, (row, key) => row[stagnantSortFields.get(key)]);

  const stagnantAgeRule = "该 SKU 有库存的最高库龄区间，下方为该区间内所有批次的库存件数合计。";

  // 供应链看板独立运行。按同一批次口径计算列表余额及最高库龄区间。
  const planStagnantBands = [[361, "361天及以上"], [151, "151–360天"], [121, "121–150天"], [91, "91–120天"]];
  function planStagnantRow(row) {
    const { spuId, attribute, staleUnits, staleValueCents, snapshotDate } = row;
    const batches = row.staleBatches ?? y7({ spuId, season: attribute, staleUnits, staleValueCents }, snapshotDate, {
      date: row.staleOldestReceivedDate, units: row.staleOldestSellableUnits
    });
    const result = { ...row, staleUnits: 0, staleValueCents: 0, bandMin: 0, bandUnits: 0 };
    for (const batch of batches) {
      const age = qe(batch.receivedDate, snapshotDate);
      const band = planStagnantBands.find(([min]) => age >= min);
      if (!band || !(batch.units > 0)) continue;
      result.staleUnits += batch.units;
      result.staleValueCents += batch.valueCents ?? 0;
      if (band[0] > result.bandMin) {
        [result.bandMin, result.bandLabel] = band;
        result.bandUnits = 0;
      }
      if (band[0] === result.bandMin) result.bandUnits += batch.units;
    }
    return result;
  }

  function planStagnantMetrics(row) {
    const metrics = new Map(lU(row).map((metric) => [metric.key, metric]));
    const stockValue = (cents) => Number.isFinite(cents) ? $(cents / 1e6, 2) + "万元" : "—";
    metrics.get("staleValue").value = stockValue(row.staleValueCents);
    const age = metrics.get("age");
    age.value = row.bandLabel;
    age.target = "库存 " + aa(row.bandUnits);
    metrics.get("warehouse").target = "货值 " + stockValue(row.warehouseValueCents);
    metrics.get("coverage15").tone = Number.isFinite(row.coverage15) ? "rp-quality-normal" : "rp-quality-gray";
    metrics.set("responsibleChannel", $a("responsibleChannel", "责任渠道", RM(row) ?? "—", "rp-quality-normal"));
    return metrics;
  }

  function planStagnantMetricCell(metric) {
    return ym(metric).replace(/(\d)\s*(万元|元|件|天|%)(?=\s*<\/)/g, (_, digit, unit) => digit + planUnit(unit));
  }

  function planStagnantTable(rows, sort, offset = 0) {
    const headers = [["序号", "ps-stagnant-rank"], ["SKU信息", "ps-identity"],
      ...stagnantColumns.map(([key, label, field]) => [label, field ? "ps-number" : "", key]), ["操作", "ps-action"]];
    const header = `<thead><tr>${headers.map(([label, style, key]) => {
      const name = stagnantSortFields.has(key) ? qd(key, label, sort, 4, defaultStagnantSort) : h(label);
      const rule = ({ age: stagnantAgeRule, staleUnits: "该 SKU 库龄≥91天的库存件数。", staleValue: "该 SKU 库龄≥91天的库存货值。" })[key] ?? ch[key]?.[1];
      return `<th scope="col" class="${style}">${name}${tableMetricHelp(label, rule)}</th>`;
    }).join("")}</tr></thead>`;
    const entries = rows.map((row, index) => {
      const metrics = planStagnantMetrics(row);
      return `<tr><td class="ps-stagnant-rank">${offset + index + 1}</td><td class="ps-identity">${tc(4, row, true)}</td>
        ${stagnantColumns.map(([key, , field]) => `<td class="${field ? "ps-number" : ""}">${planStagnantMetricCell(metrics.get(key))}</td>`).join("")}
        <td class="ps-action"><button type="button" class="link" data-ps-stagnant-detail
          aria-label="${h("查看" + row.name + "库存详情")}">查看</button></td></tr>`;
    });
    return table(headers, entries, "ps-stagnant-list", "当前筛选暂无呆滞库存记录。", header);
  }

  function renderPlanStagnant() {
    const panel = board.querySelector(".ps-stagnant");
    const rows = filterPlanCategory("stagnant", stagnantSeasonRows(), (row) => row);
    const categoryRows = planStagnantRows.filter((row) => planCategoryMatches("stagnant", row));
    panel.querySelectorAll("[data-ps-stagnant-season]").forEach((button) => {
      const season = button.dataset.psStagnantSeason;
      button.setAttribute("aria-pressed", String(season === stagnantSeason));
      button.querySelector("span").textContent = season === "all" ? categoryRows.length : categoryRows.filter((row) => row.attribute === season).length;
    });
    panel.querySelector("#ps-stagnant-help").dataset.metricRule = "入榜条件\n• 存在库龄≥91天的库存\n\n排序规则\n1. 呆滞货值降序\n2. 最高库龄区间从老到新\n3. 呆滞库存占比降序";
    const viewAll = panel.querySelector("[data-ps-stagnant-all]");
    viewAll.textContent = `查看全部 ${rows.length} ›`;
    viewAll.disabled = !rows.length;
    const results = panel.querySelector("[data-ps-stagnant-table]");
    results.innerHTML = planStagnantTable(sortStagnantRows(rows.slice(0, 10), stagnantSort), stagnantSort);
    Gs(results, stagnantSort);
  }

  function refreshPlanStagnant() {
    if (board.hidden || state.department !== "management" || !board.querySelector(".ps-stagnant")) return;
    const date = Ma();
    planStagnantRows = ii({ start: q(date, -29), end: date }, () => g6().map(planStagnantRow).filter(row => row.staleUnits > 0).sort((a, b) => f6(a, b, [["staleValueCents", -1], ["bandMin", -1], [iU, -1]])));
    renderPlanStagnant();
  }

  function showPlanStagnantList() {
    const rows = stagnantSeasonRows().filter((row) => planCategoryMatches("stagnant", row));
    if (!rows.length) return;
    V("呆滞产品", '<div class="ps-drawer" data-drawer-no-tabs data-preserve-terms data-metric-help-disabled><div id="ps-stagnant-list" class="ps-drawer-list"></div></div>', true);
    const root = b("#ps-stagnant-list");
    const sort = { ...stagnantSort };
    const renderPage = (requestedPage) => {
      const size = E("ps-stagnant-list", 10);
      const page = Math.min(requestedPage, Math.ceil(rows.length / size));
      const start = (page - 1) * size;
      root.innerHTML = planStagnantTable(sortStagnantRows(rows, sort).slice(start, start + size), sort, start) + tt(rows.length, page, size);
      Gs(root, sort);
      vr(root, renderPage, "ps-stagnant-list");
    };
    root.onclick = (event) => {
      const button = event.target.closest("button");
      const key = button?.dataset.rpSort;
      if (stagnantSortFields.has(key)) {
        Mn(sort, key, defaultStagnantSort);
        renderPage(1);
        root.querySelector(`[data-rp-sort="${key}"]`)?.focus({ preventScroll: true });
      } else if (button?.hasAttribute("data-ps-stagnant-detail")) {
        K("跳转现有产品库存详情页");
      }
    };
    renderPage(1);
  }

