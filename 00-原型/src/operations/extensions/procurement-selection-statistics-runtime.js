
(() => {
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  const definitions = [
    {
      key: "arrived",
      label: "到样数量",
      tabLabel: "到样数量",
      help: "样品状态为“已到样”的产品数量。"
    },
    { key: "claimed", label: "领样数量", tabLabel: "领样数量", help: "领样管理中的产品数量。" },
    { key: "intended", label: "意向品数量", tabLabel: "意向品数量", help: "“是否有意向”为“有意向”的产品数量。" },
    { key: "confirmed", label: "确品数量", tabLabel: "确品数量", help: "对应项目的确品立项数量。" },
    { key: "project", label: "立项数量", tabLabel: "立项数量", help: "自研类型项目数。" },
    { key: "launched", label: "上市数量", tabLabel: "上市数量", help: "已完成上市节点的产品数量。" }
  ];
  let scheduled = false;
  let applying = false;
  let observedSelection = null;
  const selectionObserver = new MutationObserver(schedule);

  function observeSelection(selection) {
    if (!selection || selection === observedSelection) return;
    selectionObserver.disconnect();
    selectionObserver.observe(selection, { childList: true, subtree: true });
    observedSelection = selection;
  }

  function numberFrom(text) {
    const match = String(text || "").match(/-?[\d,]+/);
    return match ? Number(match[0].replaceAll(",", "")) : 0;
  }

  function detailCountFrom(trigger, definition) {
    const explicitCount = trigger?.dataset?.pmDetailCount;
    if (explicitCount !== undefined && explicitCount !== "") return numberFrom(explicitCount);
    const directValue = trigger?.querySelector?.(".pb-metric-actual")?.textContent;
    if (directValue !== undefined) return numberFrom(directValue);
    const metric = document.querySelector(`#pb-selection .pb-metric[data-pm-detail-key="${definition.key}"]`);
    return numberFrom(metric?.querySelector(".pb-metric-actual")?.textContent);
  }

  function metricValues(card) {
    const actualNode = card.querySelector(":scope > strong .pb-metric-actual")
      || card.querySelector(":scope > strong");
    const targetNode = card.querySelector(":scope > strong .pb-metric-target");
    const targetMatch = card.querySelector(":scope > p")?.textContent.match(/(?:计划|目标)\s*([\d,]+)/);
    return {
      actual: numberFrom(actualNode?.textContent),
      target: targetNode ? numberFrom(targetNode.textContent) : (targetMatch ? numberFrom(targetMatch[1]) : null)
    };
  }

  function updateMetric(card, definition, actual, target) {
    const label = card.querySelector(":scope > small");
    const value = card.querySelector(":scope > strong");
    const meta = card.querySelector(":scope > p");
    const hasTarget = target !== null;
    const deviation = hasTarget ? actual - target : null;
    const deviationText = deviation === null ? "" : (deviation > 0 ? "+" : "") + deviation.toLocaleString("zh-CN");
    if (label && label.textContent !== definition.label) label.textContent = definition.label;
    if (value) {
      const tone = hasTarget ? (actual < target ? " is-negative" : " is-positive") : "";
      const amount = `<span class="pb-metric-actual${tone}">${actual.toLocaleString("zh-CN")}</span>`;
      const suffix = hasTarget
        ? `<span class="pb-metric-divider" aria-hidden="true">/</span><span class="pb-metric-target">${target.toLocaleString("zh-CN")}</span>`
        : "<em>个</em>";
      const valueClass = hasTarget ? "pb-metric-ratio" : "pb-metric-count";
      if (value.className !== valueClass) value.className = valueClass;
      if (value.innerHTML !== amount + suffix) value.innerHTML = amount + suffix;
    }
    if (meta && hasTarget) {
      if (meta.className !== "pb-metric-caption") meta.className = "pb-metric-caption";
      const tone = deviation > 0 ? " is-positive" : deviation < 0 ? " is-negative" : "";
      const caption = `<span>实际 / 目标</span><span class="pb-metric-deviation">偏差 <b class="pb-metric-deviation-number${tone}">${deviationText}</b></span>`;
      if (meta.innerHTML !== caption) meta.innerHTML = caption;
    } else if (meta) {
      meta.remove();
    }
    const counts = hasTarget ? `实际 ${actual}，目标 ${target}，偏差 ${deviationText}` : `实际 ${actual} 个`;
    card.title = definition.help;
    card.setAttribute("aria-label", `${definition.label}，${counts}。${definition.help}${card.matches("button") ? "点击查看明细" : ""}`);
  }

  function installDetailTabs(definition) {
    const dialog = document.getElementById("dialog");
    const standardTabs = document.getElementById("drawer-tabs");
    const body = document.getElementById("dialogbody");
    if (!dialog || !standardTabs || !body) return;

    let tabs = dialog.querySelector(":scope > .pm-selection-detail-tabs");
    if (!tabs) {
      tabs = document.createElement("nav");
      tabs.className = "pm-selection-detail-tabs";
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "产品明细状态");
      standardTabs.after(tabs);
    }
    tabs.innerHTML = definitions.map((item) => {
      const selected = item.key === definition.key;
      return `<button type="button" id="pm-selection-detail-tab-${item.key}" data-pm-detail-tab="${item.key}" role="tab" aria-controls="dialogbody" aria-selected="${selected}" tabindex="${selected ? 0 : -1}" class="${selected ? "selected" : ""}">${item.tabLabel}</button>`;
    }).join("");
    body.setAttribute("role", "tabpanel");
    body.setAttribute("aria-labelledby", `pm-selection-detail-tab-${definition.key}`);
  }

  function stabilizeDetailTabs(definition) {
    installDetailTabs(definition);
    queueMicrotask(() => requestAnimationFrame(() => installDetailTabs(definition)));
  }

  const sampleDetailColumnSets = {
    default: [
      { label: "产品名称", width: 300 },
      { label: "责任采购", width: 120 },
      { label: "供应商合作状态", width: 150, align: "is-center" },
      { label: "到样状态", width: 120, align: "is-center" },
      { label: "价格", width: 120, align: "is-number", sortKey: "price" },
      { label: "确品状态", width: 120, align: "is-center" }
    ],
    project: [
      { label: "产品名称", width: 300 },
      { label: "项目红绿灯", width: 110, align: "is-center" },
      { label: "计划上市日期", width: 140, align: "is-center" },
      { label: "延期天数", width: 100, align: "is-number", sortKey: "delayDays" },
      { label: "卡点阶段", width: 150 },
      { label: "责任部门", width: 160 },
      { label: "立项日期", width: 130, align: "is-center" },
      { label: "目标成本", width: 120, align: "is-number", sortKey: "targetCost" },
      { label: "目标售价", width: 120, align: "is-number", sortKey: "targetSalePrice" },
      { label: "最终产品报价", width: 140, align: "is-number", sortKey: "finalQuote" }
    ],
    launched: [
      { label: "产品名称", width: 300 },
      { label: "指导价", width: 120, align: "is-number", sortKey: "guidePrice" },
      { label: "近30天GSV", width: 130, align: "is-number", sortKey: "gsv30" },
      { label: "近30天销量", width: 130, align: "is-number", sortKey: "sales30" },
      { label: "上架日期", width: 130, align: "is-center" },
      { label: "类目", width: 230 }
    ]
  };

  function getSampleDetailColumns(definition) {
    return sampleDetailColumnSets[definition.key] || sampleDetailColumnSets.default;
  }

  function getSampleDetailSearchPlaceholder(definition) {
    if (definition.key === "project") return "搜索产品名称、卡点阶段、责任部门";
    if (definition.key === "launched") return "搜索产品名称、类目";
    return "搜索产品名称、责任采购、供应商合作状态";
  }
  const sampleCategoryMap = {
    "清洁": "清洁类 / 吸尘设备 / 吸尘器",
    "厨电": "厨电类 / 烹饪器具 / 电炒锅",
    "环境": "环境类 / 两季电器 / 电风扇",
    "个护&健康": "个护类 / 男士理容 / 剃须刀"
  };

  function escapeSampleHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function sampleCellText(cell) {
    return String(cell?.innerText || cell?.textContent || "").replace(/\s+/g, " ").trim() || "--";
  }

  function normalizeSampleDate(value) {
    const text = String(value || "").trim();
    const short = text.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
    return short ? `20${short[1]}-${short[2]}-${short[3]}` : (text && text !== "--" ? text : "--");
  }

  function sampleDateFromOffset(offset) {
    const date = new Date(Date.UTC(2026, 10, 1));
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  }

  function sampleMoney(value) {
    return Number(value).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " 元";
  }

  function sampleStatusTone(value) {
    if (["已确品", "已到样", "已准入", "合作中"].includes(value)) return "is-success";
    if (["待确认", "已储备"].includes(value)) return "is-warning";
    return "is-muted";
  }

  function sampleStatusTag(value) {
    return `<span class="pm-sample-status-tag ${sampleStatusTone(value)}">${escapeSampleHtml(value)}</span>`;
  }

  function sampleProjectLightTag(value) {
    const tone = value === "红灯" ? "red" : value === "黄灯" ? "yellow" : "green";
    return '<span class="pp-traffic pp-traffic-' + tone + '" role="img" aria-label="'
      + escapeSampleHtml(value)
      + '"><i class="pp-traffic-pill" aria-hidden="true"></i></span>';
  }

  function sampleImageMarkup(source, name, className) {
    if (!source) return `<span class="${className}"><span aria-hidden="true">暂无</span></span>`;
    return `<span class="${className}"><img src="${escapeSampleHtml(source)}" alt="${escapeSampleHtml(name)}" loading="lazy" decoding="async"><span hidden aria-hidden="true">暂无</span></span>`;
  }

  function buildSampleDetailRows(table, definition, requestedCount) {
    const sourceRows = [...table.tBodies[0]?.rows || []].map((row, index) => {
      const productCell = row.cells[0];
      const image = productCell?.querySelector("img");
      const imageSource = image?.getAttribute("src") || image?.dataset.originalProductSrc || image?.src || "";
      const productName = productCell?.querySelector("b")?.textContent.trim()
        || image?.alt?.trim()
        || sampleCellText(productCell).split(" -- ")[0]
        || `样品 ${index + 1}`;
      const category = sampleCellText(row.cells[2]);
      return {
        productName,
        imageSource,
        owner: sampleCellText(row.cells[3]),
        category: sampleCategoryMap[category] || category,
        sourceDate: normalizeSampleDate(sampleCellText(row.cells[6]))
      };
    });
    if (!sourceRows.length) return [];

    const count = Math.max(0, Number.isFinite(requestedCount) ? requestedCount : sourceRows.length);
    const total = Math.min(60, count);
    const cooperationStatuses = ["已储备", "已准入", "合作中"];
    const domesticChannels = ["抖音、视频号", "京东、天猫", "拼多多、快手", "全平台"];
    const exportChannels = ["亚马逊", "TikTok Shop", "独立站", "--"];
    const partnerBrands = ["苏泊尔、飞利浦", "爱特美", "创维、飞科", "美的、海尔"];
    const locations = ["11楼样品间", "样品中心 A 区", "测试实验室", "采购样品柜 03"];

    return Array.from({ length: total }, (_, index) => {
      const source = sourceRows[index % sourceRows.length];
      const batch = Math.floor(index / sourceRows.length);
      const confirmedStatus = ["confirmed", "project", "launched"].includes(definition.key)
        ? "已确品"
        : definition.key === "intended"
          ? (index % 3 === 0 ? "待确认" : "未确品")
          : "未确品";
      const price = [199, 299, 399, 599][index % 4];
      const projectLight = ["红灯", "黄灯", "绿灯"][index % 3];
      const delayDays = [18, 13, 8, 5, 0][index % 5];
      return {
        productName: source.productName + (batch ? ` · 样品批次 ${batch + 1}` : ""),
        owner: source.owner,
        cooperationStatus: cooperationStatuses[index % cooperationStatuses.length],
        isMain: index % 4 === 0 ? "非主营" : "主营",
        category: source.category,
        sampleCode: `SMP-20261112-${String(index + 1).padStart(3, "0")}`,
        imageSource: source.imageSource,
        stock: 12 + (index * 7) % 54,
        dailyCapacity: [1000, 800, 1200, 600, 1500][index % 5],
        minimumOrder: [1000, 500, 800, 300, 600][index % 5],
        stockCycle: ["7天", "10天", "15天", "20天"][index % 4],
        domesticChannel: domesticChannels[index % domesticChannels.length],
        exportChannel: exportChannels[index % exportChannels.length],
        partnerBrand: partnerBrands[index % partnerBrands.length],
        price,
        confirmedStatus,
        arrivalStatus: "已到样",
        arrivalDate: source.sourceDate,
        arrivalQuantity: `${1 + index % 8} 件`,
        sampleLocation: locations[index % locations.length],
        projectLight,
        plannedLaunchDate: sampleDateFromOffset(24 + index),
        delayDays,
        blockedStage: ["供应商定点", "报价确认", "样品确认", "合同签署", "量产准备"][index % 5],
        responsibleDepartment: "采购部 · " + source.owner,
        inceptionDate: sampleDateFromOffset(-55 + index),
        targetCost: Number((price * 0.46).toFixed(2)),
        targetSalePrice: price,
        finalQuote: Number((price * 0.54).toFixed(2)),
        guidePrice: price,
        gsv30: Number((38.6 + (index * 17.3) % 260).toFixed(1)),
        sales30: 680 + (index * 317) % 9200,
        listedDate: sampleDateFromOffset(-70 + index)
      };
    });
  }

  function sampleProductCellMarkup(row) {
    const name = escapeSampleHtml(row.productName);
    return '<td><div class="pm-sample-product-cell">'
      + sampleImageMarkup(row.imageSource, row.productName, "pm-sample-thumb")
      + '<b title="' + name + '">' + name + "</b></div></td>";
  }

  function renderSampleDetailRow(row, definition) {
    const productCell = sampleProductCellMarkup(row);
    if (definition.key === "project") {
      const delayClass = row.delayDays > 0 ? "is-danger-text" : "";
      return "<tr>" + productCell
        + '<td class="is-center">' + sampleProjectLightTag(row.projectLight) + "</td>"
        + '<td class="is-center">' + escapeSampleHtml(row.plannedLaunchDate) + "</td>"
        + '<td class="is-number ' + delayClass + '">' + row.delayDays + " 天</td>"
        + "<td>" + escapeSampleHtml(row.blockedStage) + "</td>"
        + "<td>" + escapeSampleHtml(row.responsibleDepartment) + "</td>"
        + '<td class="is-center">' + escapeSampleHtml(row.inceptionDate) + "</td>"
        + '<td class="is-number">' + sampleMoney(row.targetCost) + "</td>"
        + '<td class="is-number">' + sampleMoney(row.targetSalePrice) + "</td>"
        + '<td class="is-number">' + sampleMoney(row.finalQuote) + "</td></tr>";
    }
    if (definition.key === "launched") {
      return "<tr>" + productCell
        + '<td class="is-number">' + sampleMoney(row.guidePrice) + "</td>"
        + '<td class="is-number">' + row.gsv30.toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + "w</td>"
        + '<td class="is-number">' + row.sales30.toLocaleString("zh-CN") + " 件</td>"
        + '<td class="is-center">' + escapeSampleHtml(row.listedDate) + "</td>"
        + "<td>" + escapeSampleHtml(row.category) + "</td></tr>";
    }
    return "<tr>" + productCell
      + '<td class="pm-project-person">' + window.__PB_MANAGEMENT_RUNTIME__.personnel.renderPerson(row.owner) + "</td>"
      + '<td class="is-center">' + sampleStatusTag(row.cooperationStatus) + "</td>"
      + '<td class="is-center">' + sampleStatusTag(row.arrivalStatus) + "</td>"
      + '<td class="is-number">' + sampleMoney(row.price) + "</td>"
      + '<td class="is-center">' + sampleStatusTag(row.confirmedStatus) + "</td></tr>";
  }

  function samplePaginationSequence(total, current) {
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
    const visible = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 3) [1, 2, 3, 4].forEach((page) => visible.add(page));
    if (current >= total - 2) [total - 3, total - 2, total - 1, total].forEach((page) => visible.add(page));
    const pages = [...visible].filter((page) => page >= 1 && page <= total).sort((left, right) => left - right);
    return pages.flatMap((page, index) => index && page - pages[index - 1] > 1 ? ["ellipsis", page] : [page]);
  }

  function renderSampleDetailPage(dialog) {
    const state = dialog.__pmSampleDetailState;
    if (!state) return;
    const keyword = state.query.trim().toLocaleLowerCase();
    const filteredRows = state.rows.filter((row) => !keyword || Object.values(row).join(" ").toLocaleLowerCase().includes(keyword));
    const pageTotal = Math.max(1, Math.ceil(filteredRows.length / state.pageSize));
    state.page = Math.min(Math.max(1, state.page), pageTotal);
    const numericSort = window.__PB_MANAGEMENT_RUNTIME__.drawerNumericSort;
    const sortedRows = numericSort.rows(filteredRows, state.sort, (row, key) => row[key]);
    const pageRows = sortedRows.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
    const columns = getSampleDetailColumns(state.definition);
    const tableMinWidth = columns.reduce((total, column) => total + column.width, 0);
    const emptyRow = '<tr><td colspan="' + columns.length
      + '" class="pm-sample-detail-empty">当前条件下暂无'
      + escapeSampleHtml(state.definition.tabLabel)
      + "产品，请调整搜索条件。</td></tr>";
    state.host.innerHTML = '<div class="pm-sample-detail-wrap" role="region" aria-label="'
      + escapeSampleHtml(state.definition.tabLabel)
      + '产品明细，可横向滚动" tabindex="0">'
      + '<table class="pm-sample-detail-table" data-preserve-terms data-date-raw style="min-width:' + tableMinWidth + 'px">'
      + "<colgroup>" + columns.map((column) => '<col style="width:' + column.width + 'px">').join("") + "</colgroup>"
      + "<thead><tr>" + columns.map((column) => '<th scope="col" class="' + (column.align || "") + '">' + escapeSampleHtml(column.label) + "</th>").join("") + "</tr></thead>"
      + "<tbody>" + (pageRows.length ? pageRows.map((row) => renderSampleDetailRow(row, state.definition)).join("") : emptyRow) + "</tbody>"
      + "</table></div>";

    const numericColumns = columns.flatMap((column, index) => column.sortKey ? [[index, column.sortKey]] : []);
    numericSort.headers(state.host.querySelector("table"), numericColumns, state.sort, () => {
      state.page = 1;
      renderSampleDetailPage(dialog);
      return state.host.querySelector("table");
    });
    const pageButtons = samplePaginationSequence(pageTotal, state.page).map((page) => page === "ellipsis"
      ? '<span class="list-page-ellipsis" aria-hidden="true">…</span>'
      : `<button type="button" class="list-page-button ${page === state.page ? "selected" : ""}" data-pm-sample-page="${page}" ${page === state.page ? 'aria-current="page"' : ""}>${page}</button>`).join("");
    state.pager.innerHTML = `<div class="pm-sample-pager list-pagination"><span class="list-page-total">共 ${filteredRows.length} 条</span>
      <select class="list-page-size" data-pm-sample-page-size aria-label="每页条数"><option value="10" ${state.pageSize === 10 ? "selected" : ""}>10条/页</option><option value="20" ${state.pageSize === 20 ? "selected" : ""}>20条/页</option><option value="50" ${state.pageSize === 50 ? "selected" : ""}>50条/页</option></select>
      <button type="button" class="list-page-button list-page-arrow" data-pm-sample-page="${state.page - 1}" aria-label="上一页" ${state.page === 1 ? "disabled" : ""}>‹</button>
      <span class="list-page-numbers">${pageButtons}</span>
      <button type="button" class="list-page-button list-page-arrow" data-pm-sample-page="${state.page + 1}" aria-label="下一页" ${state.page === pageTotal ? "disabled" : ""}>›</button>
      <label class="list-page-jump">前往<input type="number" min="1" max="${pageTotal}" step="1" value="${state.page}" aria-label="跳转页码" data-pm-sample-page-jump>页</label></div>`;
    state.pager.querySelectorAll("[data-pm-sample-page]").forEach((button) => button.addEventListener("click", () => {
      state.page = Number(button.dataset.pmSamplePage);
      renderSampleDetailPage(dialog);
      state.host.querySelector(".pm-sample-detail-wrap")?.scrollTo({ top: 0, behavior: "instant" });
    }));
    state.pager.querySelector("[data-pm-sample-page-size]")?.addEventListener("change", (event) => {
      state.pageSize = Number(event.target.value);
      state.page = 1;
      renderSampleDetailPage(dialog);
    });
    const jump = state.pager.querySelector("[data-pm-sample-page-jump]");
    const applyJump = () => {
      state.page = Math.min(Math.max(1, Number(jump?.value) || 1), pageTotal);
      renderSampleDetailPage(dialog);
    };
    jump?.addEventListener("change", applyJump);
    jump?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        applyJump();
      }
    });
    state.host.querySelectorAll("img").forEach((image) => image.addEventListener("error", () => {
      image.hidden = true;
      if (image.nextElementSibling) image.nextElementSibling.hidden = false;
    }, { once: true }));
  }

  function renderSampleDetailTable(dialog, table, definition, requestedCount) {
    const host = document.getElementById("pb-modal-table");
    if (!host) return;
    let pager = document.getElementById("pb-modal-pages");
    if (!pager) {
      pager = document.createElement("div");
      pager.id = "pb-modal-pages";
      pager.dataset.pmSampleGenerated = "true";
      host.insertAdjacentElement("afterend", pager);
    }
    dialog.classList.add("pm-sample-detail-mode");
    dialog.__pmSampleDetailState = {
      definition,
      sourceTable: table.cloneNode(true),
      rows: buildSampleDetailRows(table, definition, requestedCount),
      sort: {},
      query: "",
      page: 1,
      pageSize: 10,
      host,
      pager
    };

    const search = document.getElementById("pb-modal-search");
    if (search) {
      const localSearch = search.cloneNode(true);
      search.replaceWith(localSearch);
      localSearch.value = "";
      localSearch.placeholder = getSampleDetailSearchPlaceholder(definition);
      localSearch.setAttribute("aria-label", localSearch.placeholder);
      localSearch.addEventListener("input", () => {
        dialog.__pmSampleDetailState.query = localSearch.value;
        dialog.__pmSampleDetailState.page = 1;
        renderSampleDetailPage(dialog);
      });
    }
    renderSampleDetailPage(dialog);
  }

  function resetSelectionDrawer() {
    const dialog = document.getElementById("dialog");
    if (!dialog) return;
    dialog.classList.remove("pm-selection-products-drawer", "pm-sample-detail-mode");
    delete dialog.__pmSampleDetailState;
    dialog.querySelector('#pb-modal-pages[data-pm-sample-generated="true"]')?.remove();
    dialog.querySelector(":scope > .pm-selection-detail-tabs")?.remove();
  }

  function customizeSelectionDrawer(definition, requestedCount) {
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const table = document.querySelector("#pb-modal-table table");
    if (!dialog || !title || !table) return;

    dialog.classList.remove("pm-sample-detail-mode");
    delete dialog.__pmSampleDetailState;
    dialog.querySelector('#pb-modal-pages[data-pm-sample-generated="true"]')?.remove();
    dialog.classList.add("pm-selection-products-drawer");
    title.textContent = "产品明细";
    if (subtitle) subtitle.textContent = "";

    renderSampleDetailTable(dialog, table, definition, requestedCount);
    stabilizeDetailTabs(definition);
  }

  function enhanceStatistics() {
    if (applying) return;
    applying = true;
    try {
      const selection = document.getElementById("pb-selection");
      if (!selection) return;
      observeSelection(selection);
      const content = selection.querySelector(":scope > .pb-content");
      if (!content) return;

      const grid = content.querySelector(":scope > .pb-grid-six");
      if (grid) {
        const baseCards = [...grid.querySelectorAll(":scope > .pb-metric")];
        baseCards.forEach((card, index) => {
          const definition = definitions[index];
          if (!definition) return;
          const values = metricValues(card);
          card.dataset.pmDetailKey = definition.key;
          card.setAttribute("aria-haspopup", "dialog");
          updateMetric(card, definition, values.actual, values.target);
        });
      }

      content.querySelectorAll("th").forEach((cell) => {
        if (cell.textContent.trim() === "本期计划") cell.textContent = "本期目标";
      });
    } finally {
      applying = false;
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhanceStatistics();
    });
  }

  new MutationObserver(schedule).observe(view, { childList: true, subtree: false });
  document.addEventListener("pb:section-rendered", (event) => {
    if (event.detail?.section === "selection") enhanceStatistics();
  });
  document.addEventListener("click", (event) => {
    const detailTab = event.target.closest?.("#dialog .pm-selection-detail-tabs [data-pm-detail-tab]");
    if (detailTab) {
      event.preventDefault();
      const key = detailTab.dataset.pmDetailTab;
      const definition = definitions.find((item) => item.key === key);
      const targetCard = document.querySelector(`#pb-selection .pb-metric[data-pm-detail-key="${key}"]`);
      const dialog = document.getElementById("dialog");
      const state = dialog?.__pmSampleDetailState;
      if (definition && state?.sourceTable) {
        const requestedCount = detailCountFrom(targetCard, definition);
        state.definition = definition;
        state.rows = buildSampleDetailRows(state.sourceTable, definition, requestedCount);
        state.query = "";
        state.page = 1;
        const search = document.getElementById("pb-modal-search");
        if (search) {
          search.value = "";
          search.placeholder = getSampleDetailSearchPlaceholder(definition);
          search.setAttribute("aria-label", search.placeholder);
        }
        const subtitle = document.getElementById("dialogsub");
        if (subtitle) subtitle.textContent = "";
        renderSampleDetailPage(dialog);
        stabilizeDetailTabs(definition);
        return;
      }
      if (targetCard) {
        const overlay = document.getElementById("overlay");
        if (overlay && !overlay.hidden) {
          document.getElementById("close")?.click();
          requestAnimationFrame(() => targetCard.click());
        } else {
          targetCard.click();
        }
      }
      return;
    }

    const trigger = event.target.closest?.('#pb-selection :is([data-pm-detail-key], .pb-funnel [data-pb-action="selection-stage"][data-key])');
    if (!trigger) return;
    const key = trigger.dataset.pmDetailKey;
    const definition = key
      ? definitions.find((item) => item.key === key)
      : definitions[Number(trigger.dataset.key)];
    if (!definition) return;
    const requestedCount = detailCountFrom(trigger, definition);
    requestAnimationFrame(() => customizeSelectionDrawer(definition, requestedCount));
  });
  document.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const current = event.target.closest?.("#dialog .pm-selection-detail-tabs [data-pm-detail-tab]");
    if (!current) return;
    const tabs = [...current.parentElement.querySelectorAll("[data-pm-detail-tab]")];
    const index = tabs.indexOf(current);
    if (index < 0) return;
    event.preventDefault();
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length;
    tabs[nextIndex].click();
  });
  const dialogBody = document.getElementById("dialogbody");
  if (dialogBody) {
    new MutationObserver(() => {
      const dialog = document.getElementById("dialog");
      if (dialog?.classList.contains("pm-selection-products-drawer") && !dialogBody.querySelector("#pb-modal-table")) {
        resetSelectionDrawer();
      }
    }).observe(dialogBody, { childList: true, subtree: false });
  }
  const overlay = document.getElementById("overlay");
  if (overlay) {
    new MutationObserver(() => {
      if (overlay.hidden) resetSelectionDrawer();
    }).observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
  }
  observeSelection(document.getElementById("pb-selection"));
  const previousAfterRender = window.__PROCUREMENT_PARITY_AFTER_RENDER__;
  window.__PROCUREMENT_PARITY_AFTER_RENDER__ = function (...args) {
    const result = previousAfterRender?.apply(this, args);
    schedule();
    return result;
  };
  schedule();
})();
