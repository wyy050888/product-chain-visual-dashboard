
(() => {
  "use strict";
  if (window.__PROCUREMENT_COST_EFFICIENCY_MODULE_20261118__) return;
  function initializeCostEfficiencyModule() {
  if (window.__PROCUREMENT_COST_EFFICIENCY_MODULE_20261118__) return;
  const purchasingView = document.getElementById("purchasing-view");
  if (!purchasingView) {
    requestAnimationFrame(initializeCostEfficiencyModule);
    return;
  }
  window.__PROCUREMENT_COST_EFFICIENCY_MODULE_20261118__ = true;

  const currentYear = 2026;
  const currentMonth = 11;
  const dataCutoff = 18;
  const {
    refurbishmentPricingLabel, refurbishmentFactoryReturnLabel, refurbishmentQuoteRateFields,
    refurbishmentQuoteRateKeys, quoteRateText, moldWarningColumns, renderMoldLight: renderFeeLight
  } = window.__PROCUREMENT_COST_FEE_LEDGER__;
  const costTabs = [["savings", "降本增效"], ["mold", "模具费"], ["refurbishment", refurbishmentPricingLabel]];
  const feeViews = {
    mold: {
      type: 2,
      label: "模具费",
      columns: [
        ["name", moldWarningColumns.textHeaders[0], "product-image"],
        ["moldLight", moldWarningColumns.textHeaders[1], "fee-light"],
        ["owner", moldWarningColumns.textHeaders[2], "text"],
        ["supplier", moldWarningColumns.textHeaders[3], "text"],
        ...moldWarningColumns.numericColumns.map(([label, field, digits, unit]) =>
          [field, label, unit === "%" ? "percent" : digits === 0 ? "quantity" : "money", unit, moldWarningColumns.fieldHelp[field]]),
        ["moldCostSavings", "模具费降本额", "money", " 元"]
      ]
    },
    refurbishment: { type: 3, label: refurbishmentPricingLabel }
  };
  const refurbishmentProductView = {
    label: "产品翻新费统计",
    columns: [
      ["name", "产品名称", "product-image"],
      ["quoteStage", "报价阶段", "quote-stage"],
      ["owner", "责任采购", "text"],
      ["projectType", "项目类型", "text"],
      ...refurbishmentQuoteRateFields.map(({ key, label }) => [key, label, "percent"]),
      ["estimated", "预估单台翻新费", "money", " 元"],
      ["price", "工厂报价", "money", " 元"],
      ["confirmed", "联检确认单台翻新费", "money", " 元"],
      ["factoryReturn", refurbishmentFactoryReturnLabel, "percent"],
      ["allocated", "实际单台分摊翻新费", "money", " 元"],
      ["actualRefurbRate", "实际翻新费率", "percent"],
      ["refurbCategoryAverage", "平均实际翻新费率", "percent", "", "该产品三级类目的平均实际翻新费率值"],
      ["refurbRateLight", "翻新费率红黄绿灯", "fee-light"],
      ["refurbCostReductionRate", "单品翻新降本率", "percent"],
      ["productRefurbRate", "产品翻新费率", "percent"],
      ["refurbPriceChange", "翻新费降价/涨价", "price-change"],
      ["auditDate", "审核日期", "text"]
    ]
  };
  const state = {
    tab: "savings",
    feeChain: { mold: "all", refurbishment: "all" },
    moldSort: { key: "", direction: "desc" },
    moldFilters: { query: "", buyer: "", light: "" },
    refurbishmentSort: { key: "", direction: "desc" },
    refurbishmentPeriod: { mode: "all" },
    refurbishmentFilters: { query: "", stage: "", buyer: "", priceChange: "", light: "" },
    granularity: "month",
    year: currentYear,
    month: currentMonth,
    quarter: 4,
    view: "category",
    drawerOpen: false,
    drawerDepartment: "研发中心",
    drawerCategory: "",
    lastTrigger: null
  };

  const categoryNames = ["产品降本", "包装降本", "物流降本", "罚款收入", "风控收入"];
  const categoryAnnual = [3309.32, 22.97, 254.42, 652.59, 425.70];
  const categoryQuarter4 = [410.72, 2.85, 10.23, 60.58, 21.30];
  const categoryMonth11 = [67.21, null, null, null, null];
  const monthActual2026 = [360, 380, 400, 430, 450, 470, 490, 560, 619.31, 438.47, 67.21, 0];
  const monthTarget2026 = [470, 480, 490, 495, 500, 505, 510, 515, 510, 509.80, 656.10, 0];
  const quarterTargets2026 = [1380, 1400, 1233.50, 1627.40];

  const departments = [
    { name: "研发中心", actual: 641.23, target: 750.00 },
    { name: "采购部", actual: 2310.00, target: 3080.90 },
    { name: "仓储部", actual: 137.80, target: 153.00 },
    { name: "风控中心", actual: 425.70, target: 300.00 },
    { name: "发货部", actual: 167.50, target: 217.00 },
    { name: "计划部", actual: 29.50, target: 40.00 },
    { name: "品质中心", actual: 184.60, target: 300.00 },
    { name: "用户中心", actual: 459.80, target: 460.00 },
    { name: "产品中心", actual: 308.86, target: 340.00 }
  ];

  const annualDetails = [
    { department: "研发中心", metric: "工艺降本", category: "产品降本", amount: 284.99 },
    { department: "研发中心", metric: "设计优化降本", category: "产品降本", amount: 356.24 },
    { department: "采购部", metric: "供应商议价降本", category: "产品降本", amount: 1850.00 },
    { department: "采购部", metric: "产品标准化降本", category: "产品降本", amount: 460.00 },
    { department: "仓储部", metric: "仓储方案优化", category: "产品降本", amount: 57.41 },
    { department: "仓储部", metric: "包装规格优化", category: "包装降本", amount: 22.97 },
    { department: "仓储部", metric: "仓储周转优化", category: "物流降本", amount: 57.42 },
    { department: "风控中心", metric: "风险处置收益", category: "风控收入", amount: 425.70 },
    { department: "发货部", metric: "运输线路优化", category: "物流降本", amount: 167.50 },
    { department: "计划部", metric: "拼单计划优化", category: "物流降本", amount: 29.50 },
    { department: "品质中心", metric: "质量责任罚款", category: "罚款收入", amount: 184.60 },
    { department: "用户中心", metric: "售后责任罚款", category: "罚款收入", amount: 459.80 },
    { department: "产品中心", metric: "产品方案降本", category: "产品降本", amount: 300.67 },
    { department: "产品中心", metric: "专项罚款收入", category: "罚款收入", amount: 8.19 }
  ];

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

  const money = (value) => Number(value).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const percent = (value) => `${Number(value).toFixed(1)}%`;
  const two = (value) => String(value).padStart(2, "0");
  const shortYear = (year) => String(year).slice(-2);
  const yearFactor = () => state.year === 2026 ? 1 : .88;
  const targetFactor = () => state.year === 2026 ? 1 : .92;
  const scaled = (value, factor = yearFactor()) => Number((value * factor).toFixed(2));
  const sum = (values) => Number(values.reduce((total, value) => total + Number(value || 0), 0).toFixed(2));

  function distribute(total, bases) {
    const baseTotal = sum(bases);
    if (!baseTotal) return bases.map(() => 0);
    let used = 0;
    return bases.map((base, index) => {
      if (index === bases.length - 1) return Number((total - used).toFixed(2));
      const value = Number((total * base / baseTotal).toFixed(2));
      used = Number((used + value).toFixed(2));
      return value;
    });
  }

  function availableMonthCount() {
    return state.year === currentYear ? currentMonth : 12;
  }

  function monthActuals() {
    return monthActual2026.map((value, index) => scaled(index === 11 && state.year !== currentYear ? 320 : value));
  }

  function monthTargets() {
    return monthTarget2026.map((value, index) => scaled(index === 11 && state.year !== currentYear ? 520 : value, targetFactor()));
  }

  function rangeFor(type, value) {
    const year = state.year;
    const yy = shortYear(year);
    if (type === "month") {
      const month = value || state.month;
      const last = year === currentYear && month === currentMonth
        ? dataCutoff
        : new Date(year, month, 0).getDate();
      return `${yy}/${two(month)}/01 — ${yy}/${two(month)}/${two(last)}`;
    }
    if (type === "quarter") {
      const quarter = value || state.quarter;
      const startMonth = (quarter - 1) * 3 + 1;
      const endMonth = quarter * 3;
      const currentQuarter = Math.ceil(currentMonth / 3);
      if (year === currentYear && quarter === currentQuarter) {
        return `${yy}/${two(startMonth)}/01 — ${yy}/${two(currentMonth)}/${two(dataCutoff)}`;
      }
      const last = new Date(year, endMonth, 0).getDate();
      return `${yy}/${two(startMonth)}/01 — ${yy}/${two(endMonth)}/${two(last)}`;
    }
    return `${yy}/01/01 — ${yy}/${year === currentYear ? two(currentMonth) : "12"}/${year === currentYear ? two(dataCutoff) : "31"}`;
  }

  function periodTotal(type, value) {
    const actuals = monthActuals();
    const targets = monthTargets();
    if (type === "month") {
      const month = value || state.month;
      return { type, value: month, label: `${month}月降本`, shortLabel: `${month}月`, actual: actuals[month - 1], target: targets[month - 1] };
    }
    if (type === "quarter") {
      const quarter = value || state.quarter;
      const start = (quarter - 1) * 3;
      const maxMonth = state.year === currentYear ? currentMonth : 12;
      const quarterActual = sum(actuals.slice(start, Math.min(start + 3, maxMonth)));
      return {
        type,
        value: quarter,
        label: `Q${quarter}降本`,
        shortLabel: `Q${quarter}`,
        actual: quarterActual,
        target: scaled(quarterTargets2026[quarter - 1], targetFactor())
      };
    }
    const maxMonth = availableMonthCount();
    return {
      type: "year",
      value: state.year,
      label: `${shortYear(state.year)}年降本`,
      shortLabel: `${shortYear(state.year)}年`,
      actual: sum(actuals.slice(0, maxMonth)),
      target: scaled(5640.90, targetFactor())
    };
  }

  function summaryCards() {
    const year = periodTotal("year", state.year);
    if (state.granularity === "year") return [year];
    const quarter = periodTotal("quarter", state.granularity === "month" ? Math.ceil(state.month / 3) : state.quarter);
    if (state.granularity === "quarter") return [quarter, year];
    return [periodTotal("month", state.month), quarter, year];
  }

  function primaryTotal() {
    if (state.granularity === "month") return periodTotal("month", state.month);
    if (state.granularity === "quarter") return periodTotal("quarter", state.quarter);
    return periodTotal("year", state.year);
  }

  function categoryValues(total) {
    if (state.year === 2026 && total.type === "month" && total.value === 11) return categoryMonth11;
    if (state.year === 2026 && total.type === "quarter" && total.value === 4) return categoryQuarter4;
    if (state.year === 2026 && total.type === "year") return categoryAnnual;
    return distribute(total.actual, categoryAnnual);
  }

  function departmentRows() {
    const total = primaryTotal();
    const actualValues = distribute(total.actual, departments.map((row) => row.actual));
    const targetValues = distribute(total.target, departments.map((row) => row.target));
    return departments.map((row, index) => ({
      ...row,
      actual: actualValues[index],
      target: targetValues[index],
      rate: targetValues[index] ? actualValues[index] / targetValues[index] * 100 : 0,
      difference: Number((actualValues[index] - targetValues[index]).toFixed(2))
    }));
  }

  function rateTone(rate) {
    if (rate >= 100) return "is-success";
    if (rate >= 80) return "is-warning";
    return "is-danger";
  }

  function rateColor(rate) {
    if (rate >= 100) return "#009a29";
    if (rate >= 80) return "#fbbd23";
    return "#c62543";
  }

  function granularityButtons() {
    return [["month", "月"], ["quarter", "季"], ["year", "年"]].map(([value, label]) => (
      `<button type="button" data-ce-granularity="${value}" aria-pressed="${state.granularity === value}">${label}</button>`
    )).join("");
  }

  function periodOptions() {
    if (state.granularity === "year") return "";
    if (state.granularity === "quarter") {
      return `<select class="ce-select ce-period-value" data-ce-period aria-label="选择季度">${[1, 2, 3, 4].map((quarter) => `<option value="${quarter}" ${state.quarter === quarter ? "selected" : ""}>Q${quarter}</option>`).join("")}</select>`;
    }
    return `<select class="ce-select ce-period-value" data-ce-period aria-label="选择月份">${Array.from({ length: availableMonthCount() }, (_, index) => index + 1).map((month) => `<option value="${month}" ${state.month === month ? "selected" : ""}>${month} 月</option>`).join("")}</select>`;
  }

  function timeControls(range = "") {
    return `<div class="ce-segmented" role="group" aria-label="统计粒度">${granularityButtons()}</div>
      <select class="ce-select" data-ce-year aria-label="选择年份">
        <option value="2026" ${state.year === 2026 ? "selected" : ""}>2026 年</option>
        <option value="2025" ${state.year === 2025 ? "selected" : ""}>2025 年</option>
      </select>
      ${periodOptions()}${range ? `<span class="ce-range">${range}</span>` : ""}`;
  }

  function renderCard(card) {
    const difference = Number((card.actual - card.target).toFixed(2));
    const rate = card.target ? card.actual / card.target * 100 : 0;
    return `<article class="ce-kpi-card">
      <h3>${escapeHTML(card.label)}</h3>
      <div class="ce-kpi-values">
        <div class="ce-kpi-item"><small>实际</small><strong>${money(card.actual)}<span class="ce-unit">万元</span></strong></div>
        <div class="ce-kpi-item"><small>目标</small><strong>${money(card.target)}<span class="ce-unit">万元</span></strong></div>
        <div class="ce-kpi-item"><small>差额</small><strong class="${difference < 0 ? "ce-negative" : "ce-positive"}">${difference > 0 ? "+" : ""}${money(difference)}<span class="ce-unit">万元</span></strong></div>
      </div>
      <div class="ce-progress-meta">达成率 <b class="${rate < 80 ? "ce-negative" : rate >= 100 ? "ce-positive" : ""}" style="color:${rateColor(rate)}">${percent(rate)}</b></div>
      <div class="ce-progress-track" style="--ce-progress:${Math.min(100, rate)}%;--ce-progress-color:${rateColor(rate)}"><i></i></div>
    </article>`;
  }

  function categoryTable() {
    const cards = summaryCards();
    const valueSets = cards.map((card) => categoryValues(card));
    return `<div class="ce-table-wrap"><table class="ce-table" aria-label="降本分类汇总">
      <thead><tr><th>降本分类</th>${cards.map((card) => `<th class="ce-number">${escapeHTML(card.shortLabel)}实际降本</th>`).join("")}<th class="ce-action">操作</th></tr></thead>
      <tbody>${categoryNames.map((name, rowIndex) => `<tr>
        <td>${escapeHTML(name)}</td>
        ${valueSets.map((values) => `<td class="ce-number">${values[rowIndex] == null ? "--" : `${money(values[rowIndex])}<span class="ce-unit">万元</span>`}</td>`).join("")}
        <td class="ce-action"><button type="button" class="ce-detail-button" data-ce-category="${escapeHTML(name)}">查看</button></td>
      </tr>`).join("")}</tbody>
    </table></div>`;
  }

  function departmentTable() {
    const total = primaryTotal();
    return `<div class="ce-table-wrap"><table class="ce-table" aria-label="部门降本汇总">
      <thead><tr><th>部门</th><th class="ce-number">${escapeHTML(total.shortLabel)}实际 / 目标降本</th><th class="ce-number">${escapeHTML(total.shortLabel)}达成</th><th class="ce-number">${escapeHTML(total.shortLabel)}差额</th><th class="ce-action">操作</th></tr></thead>
      <tbody>${departmentRows().map((row) => `<tr>
        <td>${escapeHTML(row.name)}</td>
        <td class="ce-number">${money(row.actual)}万元&nbsp; / &nbsp;${money(row.target)}万元</td>
        <td class="ce-number"><span class="ce-rate-tag ${rateTone(row.rate)}">${percent(row.rate)}</span></td>
        <td class="ce-number ${row.difference < 0 ? "ce-negative" : "ce-positive"}">${row.difference > 0 ? "+" : ""}${money(row.difference)}万元</td>
        <td class="ce-action"><button type="button" class="ce-detail-button" data-ce-department="${escapeHTML(row.name)}">查看</button></td>
      </tr>`).join("")}</tbody>
    </table></div>`;
  }


  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.register("savings", ({ metric }) => {
    const total = primaryTotal();
    const row = departmentRows().find(entry => entry.name === "采购部");
    const rate = row?.target > 0 ? percent(row.rate) : "未形成分母";
    return [{ name: "降本增效", period: rangeFor(total.type, total.value), source: "看板部门汇总",
      values: [metric("实际降本", row ? money(row.actual) + " 万元" : null), metric("目标降本", row ? money(row.target) + " 万元" : null),
        metric("差额", row ? money(row.difference) + " 万元" : null), metric("达成率", rate)],
      basis: "取当前所选期间的采购部行。实际降本与对应目标及差额配对读取。"}
    ];
  });

  function renderSavings() {
    const cards = summaryCards();
    return `<div class="ce-kpi-grid" style="--ce-card-count:${cards.length}">${cards.map(renderCard).join("")}</div>
      <div class="ce-view-tabs" role="group" aria-label="汇总维度">
        <button type="button" data-ce-view="category" aria-pressed="${state.view === "category"}">按分类</button>
        <button type="button" data-ce-view="department" aria-pressed="${state.view === "department"}">按部门</button>
      </div>
      ${state.view === "category" ? categoryTable() : departmentTable()}`;
  }

  let feeSearchTimer = 0;

  function feeSearchHtml(scope, query, label) {
    return `<div class="ui-search-field unified-input-group ui-business-search">
      <input type="search" class="ui-search-input" data-ce-${scope}-search value="${escapeHTML(query)}"
        autocomplete="off" placeholder="搜索${label}" aria-label="搜索${label}">
      <button type="button" class="ui-search-clear" data-ce-${scope}-search-clear
        aria-label="清空${label}搜索" ${query ? "" : "hidden"}>×</button>
    </div>`;
  }

  function feeSelectHtml(scope, key, label, options = [], selected = "") {
    return `<label class="unified-input-group">
      <span class="unified-field-name">${label}</span>
      <select data-ce-${scope}-${key} aria-label="${label}">
        <option value="">全部</option>
        ${options.map(value => `<option value="${escapeHTML(value)}" ${value === selected ? "selected" : ""}>${escapeHTML(value)}</option>`).join("")}
      </select>
    </label>`;
  }

  function moldFiltersHtml() {
    return `<div class="ui-business-filters ce-mold-filters" role="group" aria-label="模具费筛选">
      ${feeSearchHtml("mold", state.moldFilters.query, "产品名称 / SPU编码")}
      ${feeSelectHtml("mold", "buyer", "责任采购")}
      ${feeSelectHtml("mold", "light", "成本红黄灯", ["红灯", "黄灯"], state.moldFilters.light)}
    </div><div data-ce-mold-results></div>`;
  }

  function refurbishmentFiltersHtml() {
    const { query, stage, priceChange, light } = state.refurbishmentFilters;
    const stages = window.__PROCUREMENT_COST_FEE_LEDGER__.refurbishmentQuoteStages;
    return `<div class="ui-business-filters ce-refurb-filters" role="group" aria-label="翻新费筛选">
      ${feeSearchHtml("refurb", query, "产品名称")}
      ${feeSelectHtml("refurb", "stage", "报价阶段", stages, stage)}
      ${feeSelectHtml("refurb", "buyer", "责任采购")}
      ${feeSelectHtml("refurb", "price-change", "价格变动", ["降价", "涨价"], priceChange)}
      ${feeSelectHtml("refurb", "light", "翻新费率红黄绿灯", ["红灯", "黄灯", "绿灯"], light)}
    </div><div class="ce-refurb-fee-results" data-ce-refurb-results></div>`;
  }


  function refurbishmentPriceChange(rate) {
    if (!Number.isFinite(rate)) return "";
    if (rate === 0) return "持平";
    return rate > 0 ? "降价" : "涨价";
  }

  function feeCell(row, field, format, unit = "") {
    const value = row[field];
    if (field === "projectType" && value) return projectTypeBadge(value);
    if (format === "fee-light") return renderFeeLight(value);
    if (format === "product-image") {
      const code = row.displayProductCode || row.productCode || "-";
      const image = row.image
        ? `<img src="${escapeHTML(row.image)}" alt="" loading="lazy" decoding="async" width="48" height="48" referrerpolicy="no-referrer">`
        : "";
      return `<div class="pb-table-product">
        <span class="pb-table-product-media" aria-hidden="true">${image}</span>
        <span class="ce-fee-product-label">${escapeHTML(value || code)}<small>SPU码：${escapeHTML(code)}</small></span>
      </div>`;
    }
    if (format === "quote-stage" && value) {
      const stage = escapeHTML(value);
      return `<span class="ce-quote-stage" data-ce-quote-stage="${stage}">${stage}</span>`;
    }
    if (format === "text" || format === "price-change") return escapeHTML(value || "-");
    if (!Number.isFinite(value)) return '<span class="muted">-</span>';
    if (format === "money") return money(value) + unit;
    if (format === "percent") {
      return refurbishmentQuoteRateKeys.has(field) ? quoteRateText(value) : percent(value);
    }
    return value.toLocaleString("zh-CN");
  }

  // 横向滚动容器是表头的定位参照，按实际导航底边换算表头在容器内的偏移。
  function syncFeeHeader() {
    if (!feeViews[state.tab]) return;
    const table = document.getElementById("ce-panel-" + state.tab)?.querySelector(".ce-fee-table");
    const head = table?.tHead;
    if (!head) return;
    const bounds = table.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
    const navBottom = purchasingView.querySelector(".pb-nav")?.getBoundingClientRect().bottom ?? 0;
    const offset = Math.max(0, Math.min(navBottom - bounds.top, bounds.height - head.offsetHeight));
    const top = offset ? offset + "px" : "";
    if (head.style.top !== top) head.style.top = top;
  }

  const feeHeaderObserver = new ResizeObserver(syncFeeHeader);
  window.addEventListener("scroll", syncFeeHeader, { passive: true });
  window.addEventListener("resize", syncFeeHeader);

  function syncRefurbishmentPinOffset(header) {
    const width = header.getBoundingClientRect().width;
    if (width > 0) header.closest(".ce-fee-table-scroll").style.setProperty("--ce-fee-first-col-width", `${width}px`);
  }

  const refurbishmentPinObserver = new ResizeObserver(([{ target }]) => {
    if (target.isConnected) syncRefurbishmentPinOffset(target);
    else refurbishmentPinObserver.unobserve(target);
  });

  const feeNumericFormats = new Set(["money", "quantity", "percent"]);

  function downloadFeeReport(ledger, label, columns, rows) {
    const reportColumns = columns.flatMap(column =>
      column[2] === "product-image" ? [column, ["displayProductCode", "SPU码", "text"]] : [column]);
    const headers = reportColumns.map(([, title]) => title);
    const numericColumns = reportColumns.flatMap(([, , format], index) => feeNumericFormats.has(format) ? [index] : []);
    const widths = { name: 38, displayProductCode: 32, supplier: 34, auditDate: 16 };
    const values = rows.map(row => reportColumns.map(([field, , format]) => {
      const code = row.displayProductCode || row.productCode || "";
      if (format === "product-image") return row[field] || code;
      if (field === "displayProductCode") return code;

      const value = row[field];
      if (field === "auditDate") return value?.replaceAll("-", "/") || "";
      if (!feeNumericFormats.has(format)) return value ?? "";
      if (!Number.isFinite(value)) return "";
      return format === "percent" ? value / 100 : value;
    }));
    ledger.downloadReport(label, headers, values, {
      numericColumns,
      numericFormats: reportColumns.map(([, , format]) => format),
      widths: reportColumns.map(([field]) => widths[field]),
      frozenColumns: reportColumns[2]?.[0] === "quoteStage" ? 3 : 2
    });
  }

  function renderFeeTable(panel, view, data, ledger, sizeKey, sort = null) {
    const { label, columns: dataColumns } = view;
    const hasProductColumn = dataColumns.some(([, , format]) => format === "product-image");
    const columns = hasProductColumn ? [...dataColumns, ["spuDetail", "操作", "spu-detail"]] : dataColumns;
    const { rows, emptyMessage = `暂无${label}记录` } = data;
    const isRefurbishment = view === refurbishmentProductView;
    const previousScroll = isRefurbishment ? panel.querySelector(".ce-fee-table-scroll")?.scrollLeft ?? 0 : 0;
    const emptyText = escapeHTML(emptyMessage);
    const empty = isRefurbishment ? `<span class="ce-fee-empty-copy">${emptyText}</span>` : emptyText;
    const cellClass = (format) => {
      if (format === "spu-detail") return ' class="pb-spu-operation ce-fee-action-col"';
      if (format === "product-image") return ' class="ce-fee-product-col"';
      if (format === "fee-light") return ' class="ce-fee-light-col"';
      if (format === "quote-stage") return ' class="ce-fee-stage-col"';
      if (format === "price-change") return ' class="ce-fee-price-change-col"';
      return feeNumericFormats.has(format) ? ' class="ce-number"' : "";
    };
    const renderHeading = ([field, title, format, , explanation]) => {
      const attrs = `scope="col"${cellClass(format)}`;
      const help = explanation
        ? `<button type="button" class="metric-help" data-manual-metric-help data-preserve-terms
            aria-label="查看${escapeHTML(title)}说明" data-metric-rule="${escapeHTML(explanation)}"></button>`
        : "";
      if (!sort || !feeNumericFormats.has(format)) return `<th ${attrs}>${title}${help}</th>`;
      return `<th ${attrs} data-metric-help-disabled>
        <button type="button" class="rp-sort-header" data-ce-fee-sort="${field}">
          ${title}<span class="rp-sort-arrows" aria-hidden="true"></span>
        </button>${help}
      </th>`;
    };
    const scrollRegion = hasProductColumn
      ? `class="ce-table-wrap ce-fee-table-scroll" role="region" tabindex="0" aria-label="${escapeHTML(label)}，可横向滚动"`
      : 'class="ce-table-wrap"';
    if (isRefurbishment) refurbishmentPinObserver.disconnect();
    panel.innerHTML = `<div ${scrollRegion}>
        <table class="ce-table ce-fee-table" aria-label="${label}">
          <thead><tr>${columns.map(renderHeading).join("")}</tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div data-ce-fee-pages></div>`;
    const body = panel.querySelector("tbody");
    if (hasProductColumn) {
      body.addEventListener("error", (event) => {
        if (event.target.matches(".pb-table-product-media > img")) event.target.remove();
      }, true);
    }
    const pager = panel.querySelector("[data-ce-fee-pages]");
    let orderedRows = rows;

    function paint(page) {
      const pageSize = ledger.pageSize(sizeKey);
      body.innerHTML = orderedRows.length
        ? orderedRows.slice((page - 1) * pageSize, page * pageSize).map(row => `<tr>${columns.map(([field, , format, unit]) =>
          `<td${cellClass(format)}>${format === "spu-detail"
            ? window.__PB_MANAGEMENT_RUNTIME__.spuDetailAction({ spuId: row.spuId, spuCode: row.displayProductCode || row.productCode, name: row.name })
            : feeCell(row, field, format, unit)}</td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${columns.length}" class="ce-empty">${empty}</td></tr>`;
      if (orderedRows.length) ledger.mountPager(pager, orderedRows.length, page, paint, sizeKey);
    }

    if (sort) {
      const head = panel.querySelector("thead");
      const sortButtons = head.querySelectorAll("[data-ce-fee-sort]");
      const updateSort = () => {
        orderedRows = ledger.sortRows(rows, sort);
        for (const button of sortButtons) {
          const direction = button.dataset.ceFeeSort === sort.key ? sort.direction : "";
          button.dataset.direction = direction;
          const heading = button.closest("th");
          if (direction) heading.setAttribute("aria-sort", direction === "asc" ? "ascending" : "descending");
          else heading.removeAttribute("aria-sort");
          button.setAttribute("aria-label", `${button.textContent.trim()}，点击${direction === "desc" ? "升序" : "降序"}`);
        }
      };
      head.addEventListener("click", (event) => {
        const button = event.target.closest("[data-ce-fee-sort]");
        if (!button) return;
        const field = button.dataset.ceFeeSort;
        sort.direction = sort.key === field && sort.direction === "desc" ? "asc" : "desc";
        sort.key = field;
        updateSort();
        paint(1);
      });
      updateSort();
    }
    paint(1);
    feeHeaderObserver.disconnect();
    feeHeaderObserver.observe(body.closest("table"));
    feeHeaderObserver.observe(purchasingView);
    if (isRefurbishment) {
      const header = panel.querySelector("thead .ce-fee-product-col");
      syncRefurbishmentPinOffset(header);
      refurbishmentPinObserver.observe(header);
      panel.querySelector(".ce-fee-table-scroll").scrollLeft = previousScroll;
    }
  }

  function latestRefurbishmentRows(rows) {
    const products = new Map();
    for (const row of rows) {
      const key = row.productCode?.trim() || row.spuId || row.id;
      const latest = products.get(key);
      const time = row.reviewInstant || row.date;
      const latestTime = latest?.reviewInstant || latest?.date;
      const newerImport = (row.importedAt || "") > (latest?.importedAt || "");
      const sameBatch = latest && row.importedAt === latest.importedAt;
      const laterReview = sameBatch && row.reviewedAt && latest.reviewedAt && row.reviewedAt > latest.reviewedAt;
      if (!latest || time > latestTime || (time === latestTime && (newerImport || laterReview))) {
        products.set(key, row);
      }
    }
    return [...products.values()];
  }

  function bindFeeSearch(panel, scope, filters, paint) {
    const search = panel.querySelector(`[data-ce-${scope}-search]`);
    const clear = panel.querySelector(`[data-ce-${scope}-search-clear]`);

    function queueSearch(event) {
      filters.query = search.value;
      clear.hidden = !search.value;
      clearTimeout(feeSearchTimer);
      if (!event.isComposing) feeSearchTimer = setTimeout(paint, 220);
    }
    if (!search.oninput) {
      search.addEventListener("compositionstart", () => clearTimeout(feeSearchTimer));
      search.addEventListener("compositionend", () => search.dispatchEvent(new Event("input")));
    }
    search.oninput = queueSearch;
    search.onkeydown = (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      paint();
    };
    clear.onclick = () => {
      search.value = filters.query = "";
      clear.hidden = true;
      paint();
      search.focus({ preventScroll: true });
    };
  }

  function bindFeeBuyer(select, buyers, filters, paint) {
    select.replaceChildren(new Option("全部", ""), ...buyers.map(buyer => new Option(buyer, buyer)));
    select.value = buyers.includes(filters.buyer) ? filters.buyer : "";
    const syncSelection = () => {
      filters.buyer = select.value;
      select.classList.toggle("ui-filter-active", Boolean(filters.buyer));
    };
    syncSelection();
    select.onchange = () => {
      syncSelection();
      paint();
    };
  }

  function renderMoldPanel(panel, data, ledger) {
    const filters = state.moldFilters;
    const results = panel.querySelector("[data-ce-mold-results]");
    const lightSelect = panel.querySelector("[data-ce-mold-light]");

    function filteredReportRows() {
      const { buyer, light } = filters;
      const query = filters.query.trim().toLocaleLowerCase("zh-CN");
      const rows = data.rows.filter(row =>
        (!buyer || String(row.owner ?? "").trim() === buyer) &&
        (!light || row.moldLight === light) &&
        (!query || [row.name, row.displayProductCode, row.productCode, row.spuCode, row.moldLight].some(value =>
          String(value ?? "").toLocaleLowerCase("zh-CN").includes(query))));
      return { rows, hasFilters: Boolean(query || buyer || light) };
    }

    function paint() {
      clearTimeout(feeSearchTimer);
      if (!panel.isConnected || panel.hidden) return;
      lightSelect.classList.toggle("ui-filter-active", Boolean(filters.light));
      const { rows, hasFilters } = filteredReportRows();
      const emptyMessage = hasFilters ? "暂无符合筛选条件的模具费记录" : "暂无模具费记录";
      renderFeeTable(results, feeViews.mold, { ...data, rows, emptyMessage },
        ledger, "ce-fee-mold", state.moldSort);
    }

    bindFeeSearch(panel, "mold", filters, paint);
    bindFeeBuyer(panel.querySelector("[data-ce-mold-buyer]"), data.buyers, filters, paint);
    lightSelect.value = filters.light;
    lightSelect.onchange = () => {
      filters.light = lightSelect.value;
      paint();
    };
    paint();
    return filteredReportRows;
  }

  function renderRefurbishmentPanel(panel, data, ledger) {
    const stageSelect = panel.querySelector("[data-ce-refurb-stage]");
    const priceSelect = panel.querySelector("[data-ce-refurb-price-change]");
    const lightSelect = panel.querySelector("[data-ce-refurb-light]");
    const results = panel.querySelector("[data-ce-refurb-results]");
    const filters = state.refurbishmentFilters;
    const products = data.rows.map(row => ({
      ...row,
      owner: String(row.owner ?? "").trim(),
      refurbRateLight: ledger.refurbishmentRateLight(row),
      refurbPriceChange: row.refurbPriceChange || refurbishmentPriceChange(row.refurbCostReductionRate)
    }));

    function filteredReportRows() {
      const query = filters.query.trim().toLocaleLowerCase("zh-CN");
      const { stage, buyer, priceChange, light } = filters;
      const rows = products.filter(row =>
        (!stage || row.quoteStage === stage) &&
        (!buyer || row.owner === buyer) &&
        (!priceChange || row.refurbPriceChange === priceChange) &&
        (!light || row.refurbRateLight === light) &&
        (!query || String(row.name ?? "").toLocaleLowerCase("zh-CN").includes(query)));
      return { rows, hasFilters: Boolean(query || stage || buyer || priceChange || light || state.refurbishmentPeriod.mode !== "all") };
    }

    function paint() {
      clearTimeout(feeSearchTimer);
      if (!panel.isConnected || panel.hidden) return;
      stageSelect.classList.toggle("ui-filter-active", Boolean(filters.stage));
      priceSelect.classList.toggle("ui-filter-active", Boolean(filters.priceChange));
      lightSelect.classList.toggle("ui-filter-active", Boolean(filters.light));
      const { rows, hasFilters } = filteredReportRows();
      const emptyMessage = hasFilters ? "暂无符合筛选条件的产品" : "暂无产品翻新费统计记录";
      renderFeeTable(results, refurbishmentProductView, { ...data, rows, emptyMessage },
        ledger, "ce-fee-refurbishment-products", state.refurbishmentSort);
    }

    bindFeeSearch(panel, "refurb", filters, paint);
    bindFeeBuyer(panel.querySelector("[data-ce-refurb-buyer]"), data.buyers, filters, paint);
    stageSelect.onchange = () => {
      filters.stage = stageSelect.value;
      paint();
    };
    priceSelect.onchange = () => {
      filters.priceChange = priceSelect.value;
      paint();
    };
    lightSelect.onchange = () => {
      filters.light = lightSelect.value;
      paint();
    };
    paint();
    return filteredReportRows;
  }

  function renderModule(section, keepReviewPicker = false) {
    if (!section) return;
    for (const tab of section.querySelectorAll("[data-ce-module-tab]")) {
      const selected = state.tab === tab.dataset.ceModuleTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of section.querySelectorAll("[data-ce-panel]")) {
      panel.hidden = state.tab !== panel.dataset.cePanel;
    }

    const panel = section.querySelector(`[data-ce-panel="${state.tab}"]`);
    const time = section.querySelector("[data-ce-module-time]");
    const filters = section.querySelector("[data-ce-fee-chains]");
    const fee = feeViews[state.tab];
    const exportButton = section.querySelector("[data-ce-export-report]");
    const isRefurbishment = state.tab === "refurbishment";
    time.hidden = Boolean(fee) && !isRefurbishment;
    filters.hidden = !fee;
    exportButton.hidden = !fee;
    if (!fee) {
      feeHeaderObserver.disconnect();
      exportButton.onclick = null;
      time.innerHTML = timeControls();
      panel.innerHTML = renderSavings();
      return;
    }

    if (!isRefurbishment) time.replaceChildren();
    const ledger = window.__PROCUREMENT_COST_FEE_LEDGER__;
    const facets = window.__PROCUREMENT_RISK_FACETS__;
    const selected = state.feeChain[state.tab];
    if (isRefurbishment && !keepReviewPicker) {
      time.innerHTML = '<span class="ce-review-label">审核时间</span><div data-ce-review-picker></div>';
      state.refurbishmentPeriod = ledger.mountReviewPeriod(time.lastElementChild, state.refurbishmentPeriod, period => {
        state.refurbishmentPeriod = period;
        renderModule(section, true);
      });
    }
    const list = ledger.list(fee.type, isRefurbishment ? state.refurbishmentPeriod : null);
    const entries = isRefurbishment ? latestRefurbishmentRows(list.rows) : list.rows;
    const chainOf = (row) => row.chainName || row.chain;
    const availableBuyers = new Set(entries.map(row => String(row.owner ?? "").trim()).filter(Boolean));
    if (isRefurbishment && state.refurbishmentFilters.buyer) availableBuyers.add(state.refurbishmentFilters.buyer);
    const buyers = [...availableBuyers].sort((first, second) => first.localeCompare(second, "zh-CN"));
    const data = {
      ...list,
      buyers,
      counts: facets.counts(entries, chainOf),
      rows: entries.filter((row) => facets.matches(chainOf(row), selected))
    };
    const group = facets.mountChainGroup(filters, data.counts, selected, (value) => {
      state.feeChain[state.tab] = value;
      renderModule(section);
    });
    group.setAttribute("aria-label", "类目筛选");

    const filteredRows = isRefurbishment
      ? renderRefurbishmentPanel(panel, data, ledger)
      : renderMoldPanel(panel, data, ledger);
    const view = isRefurbishment ? refurbishmentProductView : fee;
    const sort = isRefurbishment ? state.refurbishmentSort : state.moldSort;
    exportButton.onclick = () => {
      const { rows } = filteredRows();
      if (!rows.length) return showToast("当前筛选暂无可下载的报表数据");
      downloadFeeReport(ledger, fee.label, view.columns, ledger.sortRows(rows, sort));
    };
  }

  function showToast(message) {
    let toast = document.querySelector(".ce-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "ce-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.append(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function updatePeriodFromControl(value) {
    if (state.granularity === "month") state.month = Number(value);
    if (state.granularity === "quarter") state.quarter = Number(value);
  }

  function setGranularity(value) {
    if (!['month', 'quarter', 'year'].includes(value)) return;
    state.granularity = value;
    if (value === "quarter" && !state.quarter) state.quarter = Math.ceil(state.month / 3);
    renderModule(ensureModule());
    if (state.drawerOpen) renderDrawer();
  }

  function bindModule(section) {
    if (section.dataset.ceBound === "true") return;
    section.dataset.ceBound = "true";
    section.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-ce-module-tab]");
      if (tab) {
        if (state.tab !== tab.dataset.ceModuleTab) {
          state.tab = tab.dataset.ceModuleTab;
          renderModule(section);
        }
        return;
      }
      const granularity = event.target.closest("[data-ce-granularity]");
      if (granularity) return setGranularity(granularity.dataset.ceGranularity);
      const view = event.target.closest("[data-ce-view]");
      if (view) {
        state.view = view.dataset.ceView;
        renderModule(section);
        return;
      }
      const importButton = event.target.closest("[data-ce-import]");
      if (importButton) {
        const fee = feeViews[state.tab];
        if (fee) window.__PROCUREMENT_COST_FEE_LEDGER__.openFeeImport(fee);
        else section.querySelector("[data-ce-import-file]")?.click();
        return;
      }
      const category = event.target.closest("[data-ce-category]");
      if (category) {
        const first = annualDetails.find((row) => row.category === category.dataset.ceCategory);
        openDrawer({ department: first?.department || departments[0].name, category: category.dataset.ceCategory, trigger: category });
        return;
      }
      const department = event.target.closest("[data-ce-department]");
      if (department) openDrawer({ department: department.dataset.ceDepartment, category: "", trigger: department });
    });
    section.addEventListener("keydown", (event) => {
      const tab = event.target.closest("[data-ce-module-tab]");
      if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const tabs = [...tab.parentElement.querySelectorAll(":scope > [role=tab]")];
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
        : (tabs.indexOf(tab) + direction + tabs.length) % tabs.length;
      event.preventDefault();
      tabs[index].click();
      tabs[index].focus({ preventScroll: true });
    });
    section.addEventListener("change", (event) => {
      if (event.target.matches("[data-ce-year]")) {
        state.year = Number(event.target.value);
        state.month = Math.min(state.month, availableMonthCount());
        renderModule(section);
        return;
      }
      if (event.target.matches("[data-ce-period]")) {
        updatePeriodFromControl(event.target.value);
        renderModule(section);
        return;
      }
      if (event.target.matches("[data-ce-import-file]")) {
        const file = event.target.files?.[0];
        if (!file) return;
        const validType = /\.(xlsx|csv)$/i.test(file.name);
        const validSize = file.size <= 5 * 1024 * 1024;
        showToast(!validType ? "仅支持 .xlsx、.csv 文件" : !validSize ? "文件不能超过 5MB" : `已选择“${file.name}”`);
        event.target.value = "";
      }
    });
  }

  function detailRowsForDepartment(name) {
    const rows = annualDetails.filter((row) => row.department === name);
    const department = departmentRows().find((row) => row.name === name);
    if (!department || !rows.length) return [];
    const amounts = distribute(department.actual, rows.map((row) => row.amount));
    return rows.map((row, index) => ({ ...row, amount: amounts[index] }));
  }

  function ensureDrawer() {
    let layer = document.querySelector(".ce-drawer-layer");
    if (layer) return layer;
    layer = document.createElement("div");
    layer.className = "ce-drawer-layer";
    layer.hidden = true;
    layer.innerHTML = `<aside class="ce-drawer" role="dialog" aria-modal="true" aria-labelledby="ce-drawer-title">
      <header class="ce-drawer-header">
        <h2 class="ce-drawer-title" id="ce-drawer-title">降本明细</h2>
        <div class="ce-time-filter" data-ce-drawer-time></div>
        <button type="button" class="ce-drawer-close" data-ce-drawer-close aria-label="关闭降本明细">×</button>
      </header>
      <nav class="ce-drawer-departments" role="tablist" aria-label="部门"></nav>
      <div class="ce-drawer-body"></div>
    </aside>`;
    document.body.append(layer);
    layer.addEventListener("click", (event) => {
      if (event.target === layer || event.target.closest("[data-ce-drawer-close]")) return closeDrawer();
      const granularity = event.target.closest("[data-ce-granularity]");
      if (granularity) return setGranularity(granularity.dataset.ceGranularity);
      const department = event.target.closest("[data-ce-drawer-department]");
      if (department) {
        state.drawerDepartment = department.dataset.ceDrawerDepartment;
        state.drawerCategory = "";
        renderDrawer();
      }
    });
    layer.addEventListener("change", (event) => {
      if (event.target.matches("[data-ce-year]")) {
        state.year = Number(event.target.value);
        state.month = Math.min(state.month, availableMonthCount());
      } else if (event.target.matches("[data-ce-period]")) {
        updatePeriodFromControl(event.target.value);
      } else return;
      renderModule(ensureModule());
      renderDrawer();
    });
    layer.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const focusable = [...layer.querySelectorAll('button:not([disabled]),select:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((node) => !node.hidden && node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    return layer;
  }

  const costSavingsDetailSort = {};
  function renderDrawer() {
    const layer = ensureDrawer();
    if (!state.drawerOpen) return;
    layer.querySelector("[data-ce-drawer-time]").innerHTML = timeControls(rangeFor(state.granularity));
    layer.querySelector(".ce-drawer-departments").innerHTML = departments.map((department) => `<button type="button" role="tab" data-ce-drawer-department="${escapeHTML(department.name)}" aria-selected="${state.drawerDepartment === department.name}" tabindex="${state.drawerDepartment === department.name ? 0 : -1}">${escapeHTML(department.name)}</button>`).join("");
    let rows = detailRowsForDepartment(state.drawerDepartment);
    if (state.drawerCategory) rows = rows.filter((row) => row.category === state.drawerCategory);
    const numericSort = window.__PB_MANAGEMENT_RUNTIME__.drawerNumericSort;
    rows = numericSort.rows(rows, costSavingsDetailSort, (row) => row.amount);
    const total = sum(rows.map((row) => row.amount));
    const period = primaryTotal();
    const body = layer.querySelector(".ce-drawer-body");
    body.innerHTML = `<div class="ce-table-wrap"><table class="ce-table" aria-label="${escapeHTML(state.drawerDepartment)}降本明细">
      <thead><tr><th>降本指标</th><th>降本分类</th><th class="ce-number">${escapeHTML(period.shortLabel)}实际降本</th></tr></thead>
      <tbody>${rows.length ? `<tr class="ce-total-row"><td colspan="2">合计${state.drawerCategory ? ` · ${escapeHTML(state.drawerCategory)}` : ""}</td><td class="ce-number">${money(total)}万元</td></tr>${rows.map((row) => `<tr><td>${escapeHTML(row.metric)}</td><td>${escapeHTML(row.category)}</td><td class="ce-number">${money(row.amount)}万元</td></tr>`).join("")}` : `<tr><td colspan="3" class="ce-empty">该部门在当前分类暂无降本明细</td></tr>`}</tbody>
    </table></div>`;
    const table = body.querySelector("table");
    numericSort.headers(table, [[2, "amount"]], costSavingsDetailSort, renderDrawer);
    return table;
  }

  function openDrawer({ department, category, trigger }) {
    const layer = ensureDrawer();
    state.drawerOpen = true;
    state.drawerDepartment = department;
    state.drawerCategory = category || "";
    state.lastTrigger = trigger || document.activeElement;
    layer.hidden = false;
    document.body.classList.add("ce-drawer-open");
    renderDrawer();
    requestAnimationFrame(() => layer.querySelector("[data-ce-drawer-close]")?.focus());
  }

  function closeDrawer() {
    const layer = ensureDrawer();
    state.drawerOpen = false;
    layer.hidden = true;
    document.body.classList.remove("ce-drawer-open");
    state.lastTrigger?.focus?.({ preventScroll: true });
  }

  function bindGlobalKeyboard() {
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.drawerOpen) {
        event.preventDefault();
        closeDrawer();
      }
    });
  }

  function ensureModule() {
    const section = purchasingView.querySelector(":scope > #pb-cost-efficiency");
    if (!section || section.dataset.ceBound === "true") return section;
    section.setAttribute("aria-labelledby", "ce-module-title");
    const panelContents = { mold: moldFiltersHtml(), refurbishment: refurbishmentFiltersHtml() };
    section.innerHTML = `<div class="sectionhead ce-section-head">
      <div class="ce-title-wrap">
        <span class="ce-title-bar" aria-hidden="true"></span>
        <h2 class="ce-section-title" id="ce-module-title">成本管控</h2>
      </div>
      <div class="ce-module-tabs" role="tablist" aria-label="成本管控分类">
        ${costTabs.map(([key, label]) => `<button type="button" role="tab" id="ce-tab-${key}"
          data-ce-module-tab="${key}" aria-controls="ce-panel-${key}">${label}</button>
          ${feeViews[key] ? `<span class="metric-help card-metric-help ce-fee-rule-help" role="button" tabindex="0"
            aria-label="查看${label}说明" data-ce-fee-rule-help="${key}" data-metric-rule="${label}数据来源和红黄绿灯规则"
            data-manual-metric-help data-preserve-terms></span>` : ""}`).join("")}
      </div>
      <button type="button" class="ce-import-button" data-ce-import>导入数据</button>
      <button type="button" class="ce-export-button" data-ce-export-report hidden>下载报表</button>
      <input type="file" data-ce-import-file accept=".xlsx,.csv" hidden aria-label="选择降本数据文件">
      <div class="ce-head-filters">
        <div data-ce-fee-chains hidden></div>
        <div class="ce-time-filter" data-ce-module-time></div>
      </div>
    </div>
    <div class="ce-content">
      ${costTabs.map(([key]) => `<div id="ce-panel-${key}" role="tabpanel" aria-labelledby="ce-tab-${key}"
        data-ce-panel="${key}" tabindex="0" hidden>${panelContents[key] || ""}</div>`).join("")}
    </div>`;
    bindModule(section);
    renderModule(section);
    return section;
  }

  bindGlobalKeyboard();
  ensureDrawer();
  ensureModule();
  new MutationObserver(ensureModule).observe(purchasingView, { childList: true });
  document.addEventListener("pb:cost-ledger-updated", () => {
    if (feeViews[state.tab]) renderModule(ensureModule());
  });
  }
  initializeCostEfficiencyModule();
})();
