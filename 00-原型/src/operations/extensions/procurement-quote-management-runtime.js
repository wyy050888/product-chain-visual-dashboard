
(() => {
  "use strict";
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  const quoteTaskTypes = ["产品预估报价", "锁定产品成本", "封样报价", "最终报价"];
  const quoteDataCutoff = "2026-11-12";
  const quoteStatusRules = Object.freeze({
    pending: "任务未完成，且统计截止时间不晚于计划结束时间。",
    overduePending: "任务未完成，且统计截止时间已超过计划结束时间。",
    delayed: "任务已完成，且实际完成时间晚于计划结束时间。",
    ontime: "任务已完成，且实际完成时间不晚于计划结束时间。",
    rejected: "按计划结束时间筛选报价任务。每次提交审批后被审核人驳回记 1 次，同一任务多次驳回累计。"
  });
  const quoteTabs = Object.keys(quoteStatusRules).map(key => ({ key, label: statusLabel(key) }));
  const quoteTaskStageByType = Object.freeze({
    "产品预估报价": "产品研发期",
    "锁定产品成本": "迭代开发期",
    "封样报价": "开模试产期",
    "最终报价": "整改测试期"
  });
  const quoteProjectTypes = ["自研开发", "自选开发", "品质整改", "产品迭代", "创新研发"];
  const quoteChainGroups = window.FilterCatalog.chains;
  const quoteProducts = [
    { name: "美的电炒锅 MY-CS5025", model: "SPU-MD-CS5025", projectType: "自研开发", chainGroup: "厨电", supplier: "深圳华创科技有限公司", baseDate: "2026-01-08", image: "assets/spu-images/spu-01.png" },
    { name: "创维直流落地扇 A964/A966/A967", model: "SPU-CW-A964", projectType: "自选开发", chainGroup: "环境", supplier: "东莞联盛电子有限公司", baseDate: "2026-03-15", image: "assets/spu-images/spu-02.png" },
    { name: "康佳家用吸尘器 KXCQ57", model: "SPU-KJ-KXCQ57", projectType: "自研开发", chainGroup: "清洁", supplier: "宁波恒温科技有限公司", baseDate: "2026-05-12", image: "assets/spu-images/spu-03.png" },
    { name: "创维俯仰取暖器 A882-1", model: "SPU-CW-A882", projectType: "产品迭代", chainGroup: "环境", supplier: "佛山嘉印包装有限公司", baseDate: "2026-07-08", image: "assets/spu-images/spu-04.png" },
    { name: "康豆豆辅食机 FSJ02", model: "SPU-KDD-FSJ02", projectType: "自选开发", chainGroup: "厨电", supplier: "中山精塑科技有限公司", baseDate: "2026-09-18", image: "assets/spu-images/spu-05.png" },
    { name: "康佳手持挂烫机 KDYD108", model: "SPU-KJ-KDYD108", projectType: "品质整改", chainGroup: "个护&健康", supplier: "惠州讯联科技有限公司", baseDate: "2026-10-06", image: "assets/spu-images/spu-06.png" },
    { name: "海尔润眼雾化仪 HYY", model: "SPU-HR-HYY", projectType: "创新研发", chainGroup: "个护&健康", supplier: "广州启越供应链有限公司", baseDate: "2026-11-02", image: "assets/spu-images/spu-07.png" },
    { name: "康佳破壁豆浆机 0801S", model: "SPU-KJ-0801S", projectType: "产品迭代", chainGroup: "厨电", supplier: "苏州恒源制造有限公司", baseDate: "2026-11-09", image: "assets/spu-images/spu-09.png" }
  ];
  const quoteRuntime = window.__PB_MANAGEMENT_RUNTIME__;
  const quotePersonnel = quoteRuntime.personnel;
  const quoteOwners = quotePersonnel.people.map(({ name }) => name);
  const quoteYears = [2024, 2025, 2026];
  const quoteState = {
    chainGroup: "all",
    buyer: "all",
    projectType: "all",
    taskType: "all",
    granularity: "month",
    year: 2026,
    week: quoteRuntime.projectReporting.isoWeek(new Date(quoteDataCutoff + "T00:00:00Z")),
    month: 11,
    quarter: 4
  };
  let scheduled = false;
  let applying = false;
  let quoteDetailReturnFocus = null;
  const fallbackImage = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="8" fill="#f5f8fc"/><path d="M29 31h38v38H29z" fill="none" stroke="#9aa8bb" stroke-width="2"/><path d="m33 62 11-12 8 8 6-7 5 11" fill="none" stroke="#9aa8bb" stroke-width="2"/><circle cx="57" cy="42" r="4" fill="#c6cfdb"/></svg>');

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[character]);
  }

  function addDays(date, days) {
    const current = new Date(date + "T00:00:00Z");
    current.setUTCDate(current.getUTCDate() + days);
    return current.toISOString().slice(0, 10);
  }

  function differenceInDays(later, earlier) {
    return Math.max(0, Math.round((new Date(later + "T00:00:00Z") - new Date(earlier + "T00:00:00Z")) / 86400000));
  }

  // 演示审批记录按任务编号和提交轮次保存。
  const quoteApprovalHistory = {
    "QT-0020": [
      { submittedOn: "2026-09-28", reviewedOn: "2026-10-01", reviewerDecision: "rejected" }
    ],
    "QT-0023": [
      { submittedOn: "2026-10-14", reviewedOn: "2026-10-15", reviewerDecision: "rejected" },
      { submittedOn: "2026-10-16", reviewedOn: "2026-10-21", reviewerDecision: "approved" }
    ],
    "QT-0025": [
      { submittedOn: "2026-11-03", reviewedOn: "2026-11-04", reviewerDecision: "rejected" },
      { submittedOn: "2026-11-05", reviewedOn: "2026-11-06", reviewerDecision: "rejected" },
      { submittedOn: "2026-11-07", withdrawnOn: "2026-11-07" }
    ],
    "QT-0026": [
      { submittedOn: "2026-11-06", reviewedOn: "2026-11-07", reviewerDecision: "rejected" },
      { submittedOn: "2026-11-12", reviewedOn: "2026-11-13", reviewerDecision: "rejected" }
    ],
    "QT-0027": [
      { submittedOn: "2026-11-09", reviewedOn: "2026-11-10", reviewerDecision: "rejected" }
    ],
    "QT-0029": [
      { submittedOn: "2026-11-10", reviewedOn: "2026-11-11", reviewerDecision: "rejected" },
      { submittedOn: "2026-11-12", reviewedOn: "2026-11-14", reviewerDecision: "approved" }
    ]
  };

  function countTaskRejections(attempts = []) {
    return attempts.filter(({ submittedOn, reviewedOn, reviewerDecision }) =>
      reviewerDecision === "rejected" && submittedOn && reviewedOn
      && reviewedOn >= submittedOn && reviewedOn <= quoteDataCutoff).length;
  }

  function totalQuoteRejections(tasks) {
    return tasks.reduce((total, task) => total + task.rejectionCount, 0);
  }

  const sourceQuoteTasks = quoteProducts.flatMap((product, productIndex) =>
    quoteTaskTypes.map((taskType, typeIndex) => {
      const index = productIndex * quoteTaskTypes.length + typeIndex;
      const id = `QT-${String(index + 1).padStart(4, "0")}`;
      const planStart = addDays(product.baseDate, typeIndex * 3);
      const planEnd = addDays(planStart, 6 + typeIndex * 2);
      const pattern = index % 6;
      const actualEnd = pattern <= 1
        ? ""
        : addDays(planEnd, pattern === 2 ? 2 + index % 6 : -(index % 3));
      const status = actualEnd
        ? (actualEnd > planEnd ? "delayed" : "ontime")
        : (quoteDataCutoff > planEnd ? "overduePending" : "pending");
      return {
        id,
        ...product,
        taskType,
        taskStage: quoteTaskStageByType[taskType],
        rejectionCount: countTaskRejections(quoteApprovalHistory[id]),
        owner: quotePersonnel.rosterNameAt(index),
        planStart,
        planEnd,
        actualEnd,
        status,
        delayDays: actualEnd
          ? differenceInDays(actualEnd, planEnd)
          : status === "overduePending"
            ? differenceInDays(quoteDataCutoff, planEnd)
            : null
      };
    })
  );
  const quoteTasks = sourceQuoteTasks.filter(task => quotePersonnel.includesOwner(task.owner));

  function statusLabel(status) {
    return ({
      pending: "正常待报价",
      overduePending: "延期待报价",
      delayed: "延期完成",
      ontime: "按时完成",
      rejected: "拒单次数"
    })[status] || "全部任务";
  }

  function option(value, label, selected) {
    return `<option value="${escapeHtml(value)}" ${selected ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }

  function periodControlsHtml() {
    return `<div class="dp-period pm-quote-period-in-tabs" aria-label="报价任务管理统计时间">
      <div class="period-segment" role="group" aria-label="报价任务管理统计粒度">
        ${[["week", "周"], ["month", "月"], ["quarter", "季"], ["year", "年"]].map(([value, label]) => `<button type="button" data-quote-granularity="${value}" aria-pressed="${quoteState.granularity === value}">${label}</button>`).join("")}
      </div>
      ${quoteState.granularity === "week" ? quoteRuntime.weekPicker.markup(quotePeriod(), "quote")
        : `<select data-quote-year aria-label="报价任务管理统计年份">${quoteYears.map(year => option(year, year, quoteState.year === year)).join("")}</select>`}
      ${quoteState.granularity === "month" ? `<select data-quote-month aria-label="报价任务管理统计月份">${Array.from({ length: 12 }, (_, index) => option(index + 1, `${index + 1} 月`, quoteState.month === index + 1)).join("")}</select>` : ""}
      ${quoteState.granularity === "quarter" ? `<select data-quote-quarter aria-label="报价任务管理统计季度">${[1, 2, 3, 4].map((quarter) => option(quarter, `Q${quarter}`, quoteState.quarter === quarter)).join("")}</select>` : ""}
    </div>`;
  }

  function chainControlsHtml() {
    const rows = periodTasksAllChains();
    const groups = [["all", "全部"], ...quoteChainGroups.map((group) => [group, group])];
    return `<div class="pm-quote-chain-in-tabs pb-risk-facet-group pb-risk-chain-group" role="group" aria-label="报价任务管理链群筛选">
      ${groups.map(([value, label]) => {
        const count = value === "all" ? rows.length : rows.filter((task) => task.chainGroup === value).length;
        const selected = quoteState.chainGroup === value;
        return `<button type="button" data-quote-chain="${escapeHtml(value)}" aria-pressed="${selected}" aria-label="${escapeHtml(label)}链群，${count}项报价任务"><span>${escapeHtml(label)}</span><b>${count}</b></button>`;
      }).join("")}
    </div>`;
  }

  function quoteContextControlsHtml() {
    return `<div class="pm-quote-context-in-tabs">${chainControlsHtml()}${periodControlsHtml()}</div>`;
  }

  function mountQuotePeriod(host, selected) {
    const current = host?.querySelector(":scope > .pm-quote-context-in-tabs");
    const legacyPeriod = host?.querySelector(":scope > .pm-quote-period-in-tabs");
    const legacyChain = host?.querySelector(":scope > .pm-quote-chain-in-tabs");
    if (!selected) {
      current?.remove();
      legacyPeriod?.remove();
      legacyChain?.remove();
      return;
    }
    const wrapper = document.createElement("div");
    wrapper.innerHTML = quoteContextControlsHtml();
    const next = wrapper.firstElementChild;
    if (current) current.replaceWith(next);
    else if (legacyPeriod) legacyPeriod.replaceWith(next);
    else host.append(next);
    legacyChain?.remove();
  }

  function quotePeriod() {
    const { granularity: mode, year, week, month, quarter } = quoteState;
    return { mode, year, value: { week, month, quarter, year: 1 }[mode], anchorMonth: month };
  }

  function periodTasksAllChains() {
    const { start, end } = quoteRuntime.getMetricPeriodRange(quotePeriod());
    return quoteTasks.filter((task) => task.planEnd >= start && task.planEnd <= end
      && (quoteState.buyer === "all" || task.owner === quoteState.buyer));
  }

  function periodTasks() {
    const rows = periodTasksAllChains();
    return quoteState.chainGroup === "all"
      ? rows
      : rows.filter((task) => task.chainGroup === quoteState.chainGroup);
  }

  function filteredQuoteTasks(tasks) {
    return tasks.filter((task) =>
      (quoteState.projectType === "all" || task.projectType === quoteState.projectType) &&
      (quoteState.taskType === "all" || task.taskType === quoteState.taskType)
    );
  }

  function productHtml(task, large = false) {
    return `<div class="${large ? "pm-quote-detail-product" : "pm-quote-product"}">
      <img class="pm-quote-product-image" src="${escapeHtml(task.image)}" alt="${escapeHtml(task.name)}产品图片">
      <${large ? "div" : "span"}>
        <${large ? "h3" : "b"} title="${escapeHtml(task.name)}">${escapeHtml(task.name)}</${large ? "h3" : "b"}>
        ${large ? `<p>${escapeHtml(task.model)}</p>` : ""}
      </${large ? "div" : "span"}>
    </div>`;
  }

  function quoteTasksForStatus(tasks, status) {
    return tasks.filter(task => status === "rejected" ? task.rejectionCount > 0 : task.status === status);
  }

  function quoteKpiCount(tasks, status) {
    return status === "rejected" ? totalQuoteRejections(tasks) : quoteTasksForStatus(tasks, status).length;
  }



  quoteRuntime.diagnosis.registerClues("quote", ({ range }) => {
    if (quoteDataCutoff < range.start || quoteDataCutoff > range.end) return [];
    return quoteTasksForStatus(sourceQuoteTasks, "overduePending")
      .filter(task => task.planEnd >= range.start && task.planEnd <= quoteDataCutoff)
      .map(task => ({
        tab: "blocker", objectType: "product", id: "quote-review|" + task.id, date: quoteDataCutoff, category: task.chainGroup,
        name: task.name, reference: task.id, owner: task.owner, source: "报价任务管理",
        facts: [["任务类型", task.taskType], ["计划完成", task.planEnd], ["台账状态", statusLabel(task.status)], ["供应商", task.supplier]],
        review: "核对报价资料交接和审批流转记录，确认当前处理节点。"
      }));
  });

  quoteRuntime.diagnosis.register("quote", ({ chain, metric }) => {
    const bounds = quoteRuntime.getMetricPeriodRange(quotePeriod());
    const records = quoteTasks.filter(task => task.planEnd >= bounds.start && task.planEnd <= bounds.end
      && (chain === "all" || task.chainGroup === chain));
    return [{ name: "报价任务管理", period: { start: bounds.start, end: bounds.end }, source: "看板内置台账",
      values: quoteTabs.map(({ key, label }) => metric(label, quoteKpiCount(records, key), key === "rejected" ? " 次" : " 项")),
      basis: "按任务计划结束时间归期。逾期、按时完成和拒单次数采用源台账状态，状态截止日为 " + quoteDataCutoff + "。" }
    ];
  });

  function filterBarHtml() {
    return `<div class="pm-quote-filterbar" role="group" aria-label="报价任务筛选">
      <div class="pm-quote-filter-controls">
        <label class="pm-quote-filter-control"><span>项目类型</span><select data-quote-project-type aria-label="项目类型">${option("all", "全部", quoteState.projectType === "all")}${quoteProjectTypes.map((type) => option(type, type, quoteState.projectType === type)).join("")}</select></label>
        <label class="pm-quote-filter-control"><span>任务类型</span><select data-quote-task-type aria-label="任务类型">${option("all", "全部", quoteState.taskType === "all")}${quoteTaskTypes.map((type) => option(type, type, quoteState.taskType === type)).join("")}</select></label>
        <label class="pm-quote-filter-control"><span>责任采购</span><select data-quote-buyer aria-label="责任采购" class="${quoteState.buyer === "all" ? "" : "ui-filter-active"}">${option("all", "全部", quoteState.buyer === "all")}${quoteOwners.map(owner => option(owner, owner, quoteState.buyer === owner)).join("")}</select></label>
        <button type="button" class="pm-quote-filter-reset" data-quote-filter-reset>重置</button>
      </div>
    </div>`;
  }

  function sortHeaderHtml(label, key, sort) {
    const active = sort.sortKey === key;
    const direction = active ? sort.sortDirection : "";
    const ariaSort = active ? (direction === "asc" ? "ascending" : "descending") : "none";
    const disableMetricHelp = key === "delayDays" ? " data-metric-help-disabled" : "";
    return `<th scope="col" aria-sort="${ariaSort}"${disableMetricHelp}><button type="button" class="pm-quote-sort" data-quote-sort="${key}" data-direction="${direction}" aria-label="按${label}${direction === "asc" ? "降序" : "升序"}排列"><span>${label}</span><svg aria-hidden="true" viewBox="0 0 10 14"><path class="pm-quote-sort-up" d="M5 1 1.8 5h6.4Z"></path><path class="pm-quote-sort-down" d="m5 13 3.2-4H1.8Z"></path></svg></button></th>`;
  }

  function quoteTableHtml(sort, rows) {
    return `<table class="pm-quote-table">
      <thead><tr><th scope="col">产品名称</th><th scope="col">项目类型</th><th scope="col">供应商</th><th scope="col">任务阶段</th><th scope="col">任务类型</th>
        <th scope="col" class="pm-quote-rejection-count">被拒次数</th><th scope="col">责任采购</th>${sortHeaderHtml("计划开始时间", "planStart", sort)}${sortHeaderHtml("计划结束时间", "planEnd", sort)}${sortHeaderHtml("实际完成时间", "actualEnd", sort)}${sortHeaderHtml("延期天数", "delayDays", sort)}</tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  }

  function quoteViewHtml() {
    return `<section class="pm-quote-management-view" aria-label="报价任务管理">
      ${filterBarHtml()}
      <section class="pm-quote-personnel-panel" aria-label="报价任务管理人员统计" data-quote-personnel></section>
    </section>`;
  }

  function changeQuoteSort(sort, key) {
    sort.sortDirection = sort.sortKey === key && sort.sortDirection === "asc" ? "desc" : "asc";
    sort.sortKey = key;
  }

  function sortedQuoteTasks(rows, { sortKey: key, sortDirection }) {
    const direction = sortDirection === "desc" ? -1 : 1;
    return [...rows].sort((first, second) => {
      const firstValue = first[key];
      const secondValue = second[key];
      const firstEmpty = firstValue === null || firstValue === undefined || firstValue === "";
      const secondEmpty = secondValue === null || secondValue === undefined || secondValue === "";
      if (firstEmpty || secondEmpty) {
        if (firstEmpty && secondEmpty) return first.id.localeCompare(second.id);
        return firstEmpty ? 1 : -1;
      }
      const comparison = typeof firstValue === "number"
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), "zh-CN", { numeric: true });
      return comparison === 0 ? first.id.localeCompare(second.id) : comparison * direction;
    });
  }

  function rowHtml(task) {
    const delay = task.delayDays === null
      ? "—"
      : task.delayDays > 0
        ? `<span class="pm-quote-delay">${task.delayDays} 天</span>`
        : "0 天";
    return `<tr>
      <td>${productHtml(task)}</td>
      <td>${projectTypeBadge(task.projectType)}</td>
      <td>${escapeHtml(task.supplier)}</td>
      <td>${escapeHtml(task.taskStage)}</td>
      <td>${escapeHtml(task.taskType)}</td>
      <td class="pm-quote-rejection-count">${escapeHtml(task.rejectionCount ?? "—")}</td>
      <td class="pm-project-person">${quotePersonnel.renderPerson(task.owner)}</td>
      <td>${escapeHtml(task.planStart)}</td>
      <td>${escapeHtml(task.planEnd)}</td>
      <td>${task.actualEnd ? escapeHtml(task.actualEnd) : "—"}</td>
      <td>${delay}</td>
    </tr>`;
  }

  function quoteRowsHtml(rows, emptyMessage) {
    return rows.length ? rows.map(rowHtml).join("")
      : `<tr><td colspan="11"><div class="pm-quote-empty">${escapeHtml(emptyMessage)}</div></td></tr>`;
  }

  function openQuoteMetricDetails(initialTab, trigger) {
    const { chainGroup } = quoteState;
    const tasks = chainGroup === "all" ? quoteTasks : quoteTasks.filter(task => task.chainGroup === chainGroup);
    const sort = { sortKey: "planEnd", sortDirection: "asc" };
    trigger.focus({ preventScroll: true });
    quoteRuntime.openMetricDetails({
      title: "报价任务明细",
      tabs: quoteTabs,
      initialTab,
      initialPeriod: quotePeriod(),
      periodYears: quoteYears,
      includePlannedDates: true,
      includeWeek: true,
      pageKey: "pb-quote-metric-detail",
      filters: [
        { key: "buyer", label: "人员", values: quoteOwners, value: quoteState.buyer },
        { key: "projectType", label: "项目类型", values: quoteProjectTypes, value: quoteState.projectType },
        { key: "taskType", label: "任务类型", values: quoteTaskTypes, value: quoteState.taskType }
      ],
      getRows(status, query, { buyer, projectType, taskType }, _period, { start, end }) {
        const rows = quoteTasksForStatus(tasks, status).filter(task =>
          task.planEnd >= start && task.planEnd <= end &&
          (!buyer || task.owner === buyer) &&
          (!projectType || task.projectType === projectType) &&
          (!taskType || task.taskType === taskType) &&
          (!query || task.name.toLocaleLowerCase("zh-CN").includes(query)));
        return sortedQuoteTasks(rows, sort);
      },
      renderTable(tableWrap, status, rows, refresh, isFiltered) {
        const empty = isFiltered ? "暂无符合筛选条件的报价任务" : "当前分类暂无报价任务";
        tableWrap.innerHTML = quoteTableHtml(sort, quoteRowsHtml(rows, empty));
        tableWrap.onclick = (event) => {
          const button = event.target.closest("button");
          const key = button?.dataset.quoteSort;
          if (!key) return;
          changeQuoteSort(sort, key);
          refresh();
          tableWrap.querySelector(`[data-quote-sort="${key}"]`)?.focus({ preventScroll: true });
        };
      }
    });
  }

  const quotePersonCountTones = { delayed: "red", ontime: "green", rejected: "orange" };

  function quotePersonnelCards(tasks) {
    const metrics = quoteTabs.map(({ key, label }) => ({
      label,
      records: quoteTasksForStatus(tasks, key),
      ...(key === "rejected" ? { units: task => task.rejectionCount } : {}),
      primary: key === "overduePending",
      help: quoteStatusRules[key],
      helpLabel: `查看${label}判定规则`,
      renderCount(count, person) {
        const value = count.toLocaleString("zh-CN");
        if (person) {
          const tone = key === "overduePending" && count > 0 ? "red" : quotePersonCountTones[key];
          return tone ? `<span class="${tone}">${value}</span>` : value;
        }
        const unit = key === "rejected" ? "次" : "项";
        return `<button type="button" class="pm-quote-summary-count" data-quote-summary-status="${key}" aria-haspopup="dialog" aria-label="查看范围汇总${escapeHtml(label)}明细，${value}${unit}">${value}</button>`;
      }
    }));
    const includeRoster = quoteState.chainGroup === "all" && quoteState.buyer === "all";
    const people = quotePersonnel.summarize(metrics, task => task.chainGroup, [], includeRoster);
    const totals = metrics.map((_, index) => people.reduce((sum, person) => sum + person.counts[index], 0));
    return quotePersonnel.renderCards({ label: "报价任务管理人员统计", view: "quote", metrics, people, totals });
  }

  function renderQuoteSummary(container) {
    if (!container) return;
    const scopedTasks = periodTasks();
    const projectType = container.querySelector("[data-quote-project-type]");
    const taskType = container.querySelector("[data-quote-task-type]");
    const buyer = container.querySelector("[data-quote-buyer]");
    if (projectType) projectType.value = quoteState.projectType;
    if (taskType) taskType.value = quoteState.taskType;
    if (buyer) {
      buyer.value = quoteState.buyer;
      buyer.classList.toggle("ui-filter-active", quoteState.buyer !== "all");
    }
    const reset = container.querySelector("[data-quote-filter-reset]");
    if (reset) reset.hidden = quoteState.buyer === "all" && quoteState.projectType === "all" && quoteState.taskType === "all";
    container.querySelector("[data-quote-personnel]").innerHTML = quotePersonnelCards(filteredQuoteTasks(scopedTasks));
  }

  function managementIsProcess(management) {
    const content = management.querySelector(":scope > .pb-content");
    if (content?.dataset.pmFastPreparing === "true") {
      return management.dataset.pmManagementTab === "process";
    }
    const active = management.querySelector(':scope > .sectionhead [data-pb-tab="management"].active, :scope > .sectionhead [data-pb-tab="management"][aria-selected="true"]')
      || management.querySelector(':scope > .pb-content [data-pb-tab="management"].active, :scope > .pb-content [data-pb-tab="management"][aria-pressed="true"]');
    return active?.dataset.value === "process";
  }

  function processTabHost(content) {
    return content.querySelector('[data-pb-tab="process"]')?.parentElement || null;
  }

  function activeProcessKey(management, host) {
    return management.dataset.pmProcessTab
      || host.querySelector('[data-pb-tab="process"].active, [data-pb-tab="process"][aria-pressed="true"]')?.dataset.value
      || "supplier";
  }

  function clearAfter(host) {
    let node = host.nextSibling;
    while (node) {
      const next = node.nextSibling;
      node.remove();
      node = next;
    }
  }

  function enhance() {
    if (applying) return;
    applying = true;
    try {
      const management = document.getElementById("pb-management");
      const content = management?.querySelector(":scope > .pb-content");
      if (!management || !content) return;
      /* 快速面板下保留本模块事件，跳过旧的内容观察式重装配。 */
      if (content.dataset.pmFastShell === "true") return;
      const host = processTabHost(content);
      if (!host || !managementIsProcess(management)) return;
      const activeKey = activeProcessKey(management, host);
      mountQuotePeriod(host, activeKey === "quote");
      if (activeKey !== "quote") {
        closeQuoteDetails({ restoreFocus: false });
        return;
      }
      management.dataset.pmProcessTab = "quote";
      let container = content.querySelector(":scope > .pm-quote-management-view");
      if (!container) {
        clearAfter(host);
        const wrapper = document.createElement("div");
        wrapper.innerHTML = quoteViewHtml();
        container = wrapper.firstElementChild;
        content.append(container);
      }
      renderQuoteSummary(container);
    } finally {
      applying = false;
    }
  }

  function refreshQuoteView() {
    const management = document.getElementById("pb-management");
    const content = management?.querySelector(":scope > .pb-content");
    const host = content && processTabHost(content);
    if (!management || !content || !host || activeProcessKey(management, host) !== "quote") return;
    mountQuotePeriod(host, true);
    renderQuoteSummary(content.querySelector(":scope > .pm-quote-management-view"));
  }

  function sharedDialogElements() {
    return {
      overlay: document.getElementById("overlay"),
      dialog: document.getElementById("dialog"),
      title: document.getElementById("dialogtitle"),
      subtitle: document.getElementById("dialogsub"),
      body: document.getElementById("dialogbody"),
      actions: document.getElementById("dialogactions"),
      note: document.getElementById("dialognote"),
      close: document.getElementById("close")
    };
  }

  function closeQuoteDetails(options = {}) {
    const { overlay, dialog, title, subtitle, body, actions, note } = sharedDialogElements();
    if (!dialog?.classList.contains("pm-quote-detail-dialog")) return;
    if (overlay) overlay.hidden = true;
    dialog.querySelector("#drawer-tabs")?.remove();
    dialog.className = "dialog";
    if (title) title.textContent = "";
    if (subtitle) {
      subtitle.textContent = "";
      subtitle.hidden = true;
    }
    body?.replaceChildren();
    actions?.replaceChildren();
    if (note) {
      note.textContent = "";
      note.hidden = true;
    }
    const returnFocus = quoteDetailReturnFocus;
    quoteDetailReturnFocus = null;
    if (options.restoreFocus !== false && returnFocus?.isConnected) queueMicrotask(() => returnFocus.focus());
  }

  function openQuoteDetails(task, trigger) {
    const { overlay, dialog, title, subtitle, body, actions, note, close } = sharedDialogElements();
    if (!overlay || !dialog || !title || !subtitle || !body || !actions || !close) return;
    closeQuoteDetails({ restoreFocus: false });
    quoteDetailReturnFocus = trigger;
    overlay.className = "overlay";
    dialog.className = "dialog drawer business-drawer pm-quote-detail-dialog";
    dialog.querySelector("#drawer-tabs")?.remove();
    title.textContent = "报价任务详情";
    subtitle.textContent = task.taskType;
    subtitle.hidden = false;
    body.innerHTML = `${productHtml(task, true)}
      <div class="pm-quote-detail-grid">
        <div><span>项目类型</span><strong>${projectTypeBadge(task.projectType)}</strong></div>
        <div><span>供应商</span><strong>${escapeHtml(task.supplier)}</strong></div>
        <div><span>任务阶段</span><strong>${escapeHtml(task.taskStage)}</strong></div>
        <div><span>任务类型</span><strong>${escapeHtml(task.taskType)}</strong></div>
        <div><span>责任采购</span><strong>${escapeHtml(task.owner)}</strong></div>
        <div><span>计划开始时间</span><strong>${escapeHtml(task.planStart)}</strong></div>
        <div><span>计划结束时间</span><strong>${escapeHtml(task.planEnd)}</strong></div>
        <div><span>实际完成时间</span><strong>${task.actualEnd ? escapeHtml(task.actualEnd) : "—"}</strong></div>
        <div><span>延期天数</span><strong class="${task.delayDays > 0 ? "is-delayed" : ""}">${task.delayDays === null ? "—" : task.delayDays + " 天"}</strong></div>
      </div>`;
    body.scrollTop = 0;
    actions.replaceChildren();
    if (note) {
      note.textContent = "";
      note.hidden = true;
    }
    overlay.hidden = false;
    requestAnimationFrame(() => close.focus());
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhance();
    });
  }

  view.addEventListener("click", (event) => {
    const processTab = event.target.closest?.('#pb-management [data-pb-tab="process"]');
    if (processTab) {
      const management = document.getElementById("pb-management");
      if (management) management.dataset.pmProcessTab = processTab.dataset.value;
      schedule();
      return;
    }
    const chainGroup = event.target.closest?.("[data-quote-chain]");
    if (chainGroup) {
      event.preventDefault();
      if (quoteState.chainGroup === chainGroup.dataset.quoteChain) return;
      const hadFocus = document.activeElement === chainGroup;
      quoteState.chainGroup = chainGroup.dataset.quoteChain;
      refreshQuoteView();
      if (hadFocus) view.querySelector('[data-quote-chain][aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    }
    const picker = event.target.closest?.('[data-pm-week-picker="quote"]');
    if (picker) {
      quoteRuntime.weekPicker.open(picker, quotePeriod(), quoteYears, (year, week) => {
        quoteState.year = year;
        quoteState.week = week;
        refreshQuoteView();
        view.querySelector('[data-pm-week-picker="quote"]')?.focus({ preventScroll: true });
      });
      return;
    }
    const granularity = event.target.closest?.("[data-quote-granularity]");
    if (granularity) {
      event.preventDefault();
      quoteState.granularity = granularity.dataset.quoteGranularity;
      refreshQuoteView();
      return;
    }
    const container = event.target.closest?.(".pm-quote-management-view");
    if (!container) return;
    const summaryCount = event.target.closest("[data-quote-summary-status]");
    if (summaryCount) {
      event.preventDefault();
      event.stopPropagation();
      openQuoteMetricDetails(summaryCount.dataset.quoteSummaryStatus, summaryCount);
      return;
    }
    if (event.target.closest("[data-quote-filter-reset]")) {
      event.preventDefault();
      quoteState.buyer = "all";
      quoteState.projectType = "all";
      quoteState.taskType = "all";
      refreshQuoteView();
    }
  });

  view.addEventListener("change", (event) => {
    const target = event.target;
    if (target.matches("[data-quote-buyer]")) {
      quoteState.buyer = target.value;
      refreshQuoteView();
      return;
    }
    if (target.matches("[data-quote-year]")) {
      quoteState.year = Number(target.value);
      quoteState.week = Math.min(quoteState.week, quoteRuntime.projectReporting.weeksInYear(quoteState.year));
      refreshQuoteView();
      return;
    }
    if (target.matches("[data-quote-month]")) {
      quoteState.month = Number(target.value);
      refreshQuoteView();
      return;
    }
    if (target.matches("[data-quote-quarter]")) {
      quoteState.quarter = Number(target.value);
      refreshQuoteView();
      return;
    }
    const container = target.closest(".pm-quote-management-view");
    if (!container) return;
    if (target.matches("[data-quote-project-type]")) quoteState.projectType = target.value;
    else if (target.matches("[data-quote-task-type]")) quoteState.taskType = target.value;
    else return;
    renderQuoteSummary(container);
  });

  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.classList.contains("pm-quote-product-image") || image.src === fallbackImage) return;
    image.src = fallbackImage;
  }, true);

  document.addEventListener("click", (event) => {
    const { overlay, dialog } = sharedDialogElements();
    if (!dialog?.classList.contains("pm-quote-detail-dialog")) return;
    if (event.target === overlay || event.target.closest?.("#close")) closeQuoteDetails();
  }, true);

  document.addEventListener("keydown", (event) => {
    const { dialog } = sharedDialogElements();
    if (event.key === "Escape" && dialog?.classList.contains("pm-quote-detail-dialog")) closeQuoteDetails();
  }, true);

  const sharedOverlay = document.getElementById("overlay");
  if (sharedOverlay) {
    new MutationObserver(() => {
      const { overlay, dialog } = sharedDialogElements();
      if (overlay?.hidden && dialog?.classList.contains("pm-quote-detail-dialog")) closeQuoteDetails();
    }).observe(sharedOverlay, { attributes: true, attributeFilter: ["hidden"] });
  }

  const previousAfterRender = window.__PROCUREMENT_PARITY_AFTER_RENDER__;
  window.__PROCUREMENT_PARITY_AFTER_RENDER__ = function (...args) {
    const result = previousAfterRender?.apply(this, args);
    schedule();
    return result;
  };

  view.addEventListener("pb:management-rendered", schedule);
  schedule();
})();
