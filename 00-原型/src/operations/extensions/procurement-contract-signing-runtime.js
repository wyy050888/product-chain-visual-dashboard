
(() => {
  "use strict";
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  const contractTypes = [
    "委托加工协议",
    "模具协议及模具清单",
    "产品落地保障协议",
    "保密协议",
    "产品采购协议",
    "品牌协议",
    "储备供应商意向合作表",
    "其他类型"
  ];
  const { personnel, weekPicker, getQualityProjectMilestones, getProjectRiskClosures } = window.__PB_MANAGEMENT_RUNTIME__;
  const contractYears = [2024, 2025, 2026];
  const projectPeople = personnel.people;
  const projectMetricTypes = ["自研", "自选", "迭代", "品质整改"];
  const buyers = projectPeople.map(({ name }) => name);
  // 原有演示合同按采购人员名册顺序分配。
  const baseMatrix = [
    [5, 2, 3, 4, 5, 1, 4, 1],
    [4, 3, 2, 5, 4, 2, 3, 1],
    [3, 1, 4, 3, 5, 2, 4, 2],
    [5, 2, 4, 4, 3, 1, 3, 1],
    [2, 3, 2, 4, 4, 3, 5, 2],
    [4, 1, 3, 5, 3, 2, 4, 1],
    [3, 2, 5, 3, 4, 2, 3, 2],
    [4, 3, 3, 4, 5, 1, 2, 1]
  ];
  const state = {
    granularity: "month",
    year: 2026,
    week: 47,
    month: 11,
    quarter: 4,
    chain: "all"
  };
  const projectCutoff = new Date(Date.UTC(2026, 10, 18));
  const projectState = {
    granularity: "month",
    year: 2026,
    week: 47,
    month: 11,
    quarter: 4,
    chain: "all",
    page: 1,
    pageSize: 10
  };
  let scheduled = false;
  let applying = false;
  let detailReturnFocus = null;
  let detailState = null;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[character]);
  }

  function processTabHost(content) {
    return content.querySelector('[data-pb-tab="process"]')?.parentElement || null;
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

  function activeProcessKey(management, host) {
    return management.dataset.pmProcessTab
      || host.querySelector('[data-pb-tab="process"].active, [data-pb-tab="process"][aria-pressed="true"]')?.dataset.value
      || "supplier";
  }

  function ensureContractTab(host, selected) {
    let tab = host.querySelector('[data-pb-tab="process"][data-value="contract"]');
    if (!tab) {
      tab = document.createElement("button");
      tab.type = "button";
      tab.dataset.pbTab = "process";
      tab.dataset.value = "contract";
      tab.textContent = "合同签署量";
      const quote = host.querySelector('[data-pb-tab="process"][data-value="quote"]');
      quote?.after(tab) || host.append(tab);
    }
    tab.classList.toggle("active", selected);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("aria-pressed", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    return tab;
  }

  function ensureProjectTab(host, selected) {
    let tab = host.querySelector('[data-pb-tab="process"][data-value="project"]');
    if (!tab) {
      tab = document.createElement("button");
      tab.type = "button";
      tab.dataset.pbTab = "process";
      tab.dataset.value = "project";
      tab.textContent = "项目管理";
      const contract = host.querySelector('[data-pb-tab="process"][data-value="contract"]');
      contract?.after(tab) || host.append(tab);
    }
    tab.classList.toggle("active", selected);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("aria-pressed", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    return tab;
  }

  function periodMultiplier({ granularity, year }) {
    if (granularity === "quarter") return 3;
    if (granularity === "year") return year === 2026 ? 10 : 12;
    return 1;
  }

  function periodSeed({ granularity, year, month, quarter }) {
    const period = granularity === "month" ? month : granularity === "quarter" ? quarter * 3 : 12;
    return year * 17 + period * 7;
  }

  function unfilteredContractCount(buyerIndex, typeIndex, period = state) {
    const baseCount = baseMatrix[buyerIndex]?.[typeIndex];
    if (baseCount === undefined) return 0;
    const multiplier = periodMultiplier(period);
    const variation = (periodSeed(period) + buyerIndex * 7 + typeIndex * 5) % 3 - 1;
    return Math.max(0, baseCount * multiplier + variation * Math.max(1, Math.floor(multiplier / 2)));
  }

  function valueAt({ name, rosterIndex: buyerIndex }, typeIndex) {
    if (state.granularity === "week") {
      return contractWeekRecords().filter(row => row.buyer === name
        && row.type === contractTypes[typeIndex] && (state.chain === "all" || row.chain === state.chain)).length;
    }
    const count = unfilteredContractCount(buyerIndex, typeIndex);
    if (state.chain === "all") return count;
    let matches = 0;
    for (let index = 0; index < count; index++) {
      if (contractSampleSupplier(buyerIndex, typeIndex, index).chain === state.chain) matches++;
    }
    return matches;
  }

  function periodLabel() {
    if (state.granularity === "week") return `${state.year} 年第 ${state.week} 周`;
    if (state.granularity === "year") return `${state.year} 年`;
    if (state.granularity === "quarter") return `${state.year} Q${state.quarter}`;
    return `${state.year} 年 ${state.month} 月`;
  }

  function option(value, label, selected) {
    return `<option value="${escapeHtml(value)}" ${selected ? "selected" : ""}>${escapeHtml(label)}</option>`;
  }

  const chainOptions = window.FilterCatalog.chains;

  function contractSigningChainCounts() {
    const counts = Object.fromEntries(["all", ...chainOptions].map(chain => [chain, 0]));
    if (state.granularity === "week") {
      const records = contractWeekRecords();
      counts.all = records.length;
      for (const row of records) counts[row.chain]++;
      return counts;
    }
    for (const { rosterIndex: buyerIndex } of projectPeople) {
      for (const typeIndex of contractTypes.keys()) {
        const count = unfilteredContractCount(buyerIndex, typeIndex);
        counts.all += count;
        for (let index = 0; index < count; index++) {
          counts[contractSampleSupplier(buyerIndex, typeIndex, index).chain]++;
        }
      }
    }
    return counts;
  }

  function projectPeopleWithChains() {
    const assignments = window.__PB_PROJECT_PERSON_CHAINS__(projectPeople.map(person => person.name));
    return projectPeople.map(person => ({
      ...person,
      chains: chainOptions.filter(chain => assignments.get(person.name).has(chain))
    }));
  }

  function projectManagementPeople(chain = projectState.chain) {
    const { granularity, year } = projectState;
    const period = { mode: granularity, year, value: granularity === "year" ? 1 : projectState[granularity] };
    const { start, end } = projectPeriodRange();
    const range = { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
    const people = projectPeopleWithChains();
    const byBuyer = new Map(people.map((person) => [person.name, {
      chains: new Set(person.chains), qualityInitiated: 0, qualityLaunched: 0, closedRisks: [0, 0]
    }]));
    for (const project of getQualityProjectMilestones(period, range)) {
      const summary = byBuyer.get(project.buyer);
      if (!summary) continue;
      if (project.chain) summary.chains.add(project.chain);
      if (chain !== "all" && project.chain !== chain) continue;
      if (project.initiated) summary.qualityInitiated++;
      if (project.launched) summary.qualityLaunched++;
    }
    for (const { buyer, chain: projectChain, light } of getProjectRiskClosures(period, range)) {
      const summary = byBuyer.get(buyer);
      if (!summary) continue;
      if (projectChain) summary.chains.add(projectChain);
      if (chain === "all" || projectChain === chain) summary.closedRisks[light === "红灯" ? 0 : 1]++;
    }
    const countsByType = (values, qualityCount) => projectMetricTypes.map((type, index) =>
      type === "品质整改" ? qualityCount : projectNumber(values?.[index])
    );
    return people.map((person) => {
      const { chains, qualityInitiated, qualityLaunched, closedRisks } = byBuyer.get(person.name);
      return {
        ...person,
        chains: chainOptions.filter((option) => chains.has(option)),
        initiated: countsByType(person.initiated, qualityInitiated),
        launched: countsByType(person.launched, qualityLaunched),
        closedRisks
      };
    });
  }

  function chainControlHtml(scope, selected, counts) {
    const contract = scope === "contract";
    const label = contract ? "合同签署量链群筛选" : "项目管理链群筛选";
    const unit = contract ? "份合同" : "人";
    return `<div class="pb-risk-facet-group pb-risk-chain-group" role="group" aria-label="${label}">
      ${["all", ...chainOptions].map(value => {
        const text = escapeHtml(value === "all" ? "全部" : value);
        const count = counts[value] || 0;
        return `<button type="button" data-${scope}-chain="${escapeHtml(value)}" aria-pressed="${value === selected}" aria-label="${text}链群，${count}${unit}"><span>${text}</span><b>${count}</b></button>`;
      }).join("")}
    </div>`;
  }

  function projectIsoWeek(date) {
    const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day = value.getUTCDay() || 7;
    value.setUTCDate(value.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(value.getUTCFullYear(), 0, 1));
    return Math.ceil((((value - yearStart) / 86400000) + 1) / 7);
  }

  function projectWeeksInYear(year) {
    return projectIsoWeek(new Date(Date.UTC(year, 11, 28)));
  }

  function projectIsoWeekYear(date) {
    const thursday = new Date(date);
    thursday.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    return thursday.getUTCFullYear();
  }

  function projectMaximumIsoWeek(year, cutoff) {
    const currentWeekYear = projectIsoWeekYear(cutoff);
    if (year < currentWeekYear) return projectWeeksInYear(year);
    return year === currentWeekYear ? projectIsoWeek(cutoff) : 0;
  }

  function projectMaximumPeriod(kind, year, cutoff = projectCutoff) {
    if (year < cutoff.getUTCFullYear()) {
      if (kind === "week") return projectWeeksInYear(year);
      if (kind === "month") return 12;
      if (kind === "quarter") return 4;
      return 1;
    }
    if (kind === "week") return projectIsoWeek(cutoff);
    if (kind === "month") return cutoff.getUTCMonth() + 1;
    if (kind === "quarter") return Math.floor(cutoff.getUTCMonth() / 3) + 1;
    return 1;
  }

  function normalizeProjectPeriod() {
    projectState.week = Math.min(projectState.week, projectMaximumPeriod("week", projectState.year));
    projectState.month = Math.min(projectState.month, projectMaximumPeriod("month", projectState.year));
    projectState.quarter = Math.min(projectState.quarter, projectMaximumPeriod("quarter", projectState.year));
  }

  function projectIsoWeekStart(year, week) {
    const januaryFourth = new Date(Date.UTC(year, 0, 4));
    const day = januaryFourth.getUTCDay() || 7;
    const monday = new Date(januaryFourth);
    monday.setUTCDate(januaryFourth.getUTCDate() - day + 1 + (week - 1) * 7);
    return monday;
  }

  function projectPeriodRange(period = projectState, cutoff = projectCutoff) {
    const { granularity, year, week, month, quarter } = period;
    let start;
    let end;
    if (granularity === "week") {
      start = projectIsoWeekStart(year, week);
      end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 6);
    } else if (granularity === "month") {
      start = new Date(Date.UTC(year, month - 1, 1));
      end = new Date(Date.UTC(year, month, 0));
    } else if (granularity === "quarter") {
      start = new Date(Date.UTC(year, (quarter - 1) * 3, 1));
      end = new Date(Date.UTC(year, quarter * 3, 0));
    } else {
      start = new Date(Date.UTC(year, 0, 1));
      end = new Date(Date.UTC(year, 11, 31));
    }
    return { start, end: end > cutoff ? new Date(cutoff) : end, periodEnd: end };
  }

  window.__PB_MANAGEMENT_RUNTIME__.projectReporting = {
    people: projectPeople,
    isoWeek: projectIsoWeek,
    isoWeekYear: projectIsoWeekYear,
    weeksInYear: projectWeeksInYear,
    maximumWeek: projectMaximumIsoWeek,
    maximumPeriod: projectMaximumPeriod,
    periodRange: projectPeriodRange
  };

  function projectTotals(rows) {
    const sum = (values) => values.reduce((total, value) => total + projectNumber(value), 0);
    const sumVector = (field, length) => Array.from(
      { length }, (_, index) => sum(rows.map((row) => row[field]?.[index]))
    );
    return {
      initiated: sumVector("initiated", projectMetricTypes.length),
      launched: sumVector("launched", projectMetricTypes.length),
      risks: sumVector("risks", 2),
      addedRisks: sumVector("addedRisks", 2),
      closedRisks: sumVector("closedRisks", 2)
    };
  }


  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.register("contracts-projects", ({ chain, metric }) => {
    const counts = contractSigningChainCounts();
    const people = projectManagementPeople(chain).filter(person => chain === "all" || person.chains.includes(chain));
    const totals = projectTotals(people);
    const range = projectPeriodRange();
    const isoDate = date => date.toISOString().slice(0, 10);
    return [
      { name: "合同签署量", period: periodLabel(), source: "看板内置台账", values: [metric("签署合同", counts[chain], " 份")],
        basis: "与同名采购人员合同矩阵同源，按合同记录及链群汇总。" },
      { name: "项目管理", period: { start: isoDate(range.start), end: isoDate(range.end) }, source: "看板内置台账",
        values: [metric("人员", people.length, " 人"), metric(`立项数（${projectMetricTypes.join("/")}）`, totals.initiated.join(" / ")),
          metric(`上市数（${projectMetricTypes.join("/")}）`, totals.launched.join(" / ")),
          metric("红/黄灯", totals.risks.join(" / ")), metric("新增红/黄灯", totals.addedRisks.join(" / ")),
          metric("闭环红/黄灯风险数", totals.closedRisks.join(" / "))],
        basis: "读取采购人员项目管理范围汇总。人员指标只用于本模块，不作为项目卡点或原风险事件的证明。" }
    ];
  });

  function projectNumber(value) {
    return Number.isFinite(value) ? value : 0;
  }

  function projectVector(values, length) {
    return Array.from({ length }, (_, index) => projectNumber(values?.[index])).join(" / ");
  }

  function projectPeriodControlsHtml() {
    const years = [2024, 2025, 2026];
    normalizeProjectPeriod();
    const maximum = projectMaximumPeriod(projectState.granularity, projectState.year);
    return `<div class="dp-period pm-project-period-in-tabs" aria-label="项目管理统计时间">
      <div class="period-segment" role="group" aria-label="项目管理统计粒度">
        ${[["week", "周"], ["month", "月"], ["quarter", "季"], ["year", "年"]].map(([value, label]) => `<button type="button" data-project-granularity="${value}" aria-pressed="${projectState.granularity === value}">${label}</button>`).join("")}
      </div>
      <select data-project-year aria-label="项目管理统计年份">${years.map((year) => option(year, `${year} 年`, projectState.year === year)).join("")}</select>
      ${projectState.granularity === "week" ? `<select data-project-week aria-label="项目管理统计周">${Array.from({ length: maximum }, (_, index) => option(index + 1, `第 ${index + 1} 周`, projectState.week === index + 1)).join("")}</select>` : ""}
      ${projectState.granularity === "month" ? `<select data-project-month aria-label="项目管理统计月份">${Array.from({ length: maximum }, (_, index) => option(index + 1, `${index + 1} 月`, projectState.month === index + 1)).join("")}</select>` : ""}
      ${projectState.granularity === "quarter" ? `<select data-project-quarter aria-label="项目管理统计季度">${Array.from({ length: maximum }, (_, index) => option(index + 1, `Q${index + 1}`, projectState.quarter === index + 1)).join("")}</select>` : ""}
    </div>`;
  }

  function contractWeekPeriod() {
    return { mode: "week", year: state.year, value: state.week };
  }

  function periodControlsHtml() {
    return `<div class="dp-period pm-contract-period-in-tabs" aria-label="合同签署量统计时间">
      <div class="period-segment" role="group" aria-label="合同签署量统计粒度">
        ${[["week", "周"], ["month", "月"], ["quarter", "季"], ["year", "年"]].map(([value, label]) => `<button type="button" data-contract-granularity="${value}" aria-pressed="${state.granularity === value}">${label}</button>`).join("")}
      </div>
      ${state.granularity === "week" ? weekPicker.markup(contractWeekPeriod(), "contract")
        : `<select data-contract-year aria-label="合同签署量统计年份">${contractYears.map(year => option(year, year, state.year === year)).join("")}</select>`}
      ${state.granularity === "month" ? `<select data-contract-month aria-label="合同签署量统计月份">${Array.from({ length: 12 }, (_, index) => option(index + 1, `${index + 1} 月`, state.month === index + 1)).join("")}</select>` : ""}
      ${state.granularity === "quarter" ? `<select data-contract-quarter aria-label="合同签署量统计季度">${[1, 2, 3, 4].map((quarter) => option(quarter, `Q${quarter}`, state.quarter === quarter)).join("")}</select>` : ""}
    </div>`;
  }

  function mountContractPeriod(host, selected = false) {
    host.querySelector(":scope > .pm-contract-context-in-tabs")?.remove();
    if (!selected) return;
    host.querySelector(":scope > .pm-project-context-in-tabs")?.remove();
    const context = document.createElement("div");
    context.className = "pm-contract-context-in-tabs";
    context.setAttribute("aria-label", "合同签署量筛选与操作");
    context.innerHTML = `${chainControlHtml("contract", state.chain, contractSigningChainCounts())}${periodControlsHtml()}<button type="button" class="pm-contract-view-all" data-contract-view-all>查看全部</button>`;
    host.append(context);
  }

  function mountProjectPeriod(host, selected, people) {
    host.querySelector(":scope > .pm-project-context-in-tabs")?.remove();
    if (!selected) return;
    host.querySelector(":scope > .pm-contract-context-in-tabs")?.remove();
    const context = document.createElement("div");
    context.className = "pm-project-context-in-tabs";
    context.setAttribute("aria-label", "项目管理筛选");
    const counts = { all: people.length };
    for (const chain of chainOptions) counts[chain] = people.filter(person => person.chains.includes(chain)).length;
    context.innerHTML = chainControlHtml("project", projectState.chain, counts) + projectPeriodControlsHtml();
    host.append(context);
  }

  function viewHtml() {
    const metrics = contractTypes.map(type => ({
      label: type,
      renderCount(value, person) {
        if (!person) return value;
        const buyerName = escapeHtml(person.name);
        const typeName = escapeHtml(type);
        return `<button type="button" class="pm-contract-cell" data-contract-detail-buyer="${buyerName}"
          data-contract-detail-type="${typeName}" data-contract-detail-count="${value}"
          title="查看${buyerName} · ${typeName}合同明细" aria-label="查看${buyerName}的${typeName}合同明细，共${value}份"
          aria-haspopup="dialog" aria-pressed="false">${value}</button>`;
      }
    }));
    metrics.push({ label: "合计", primary: true });
    const totals = metrics.map(() => 0);
    const people = projectPeopleWithChains().map(person => {
      const counts = contractTypes.map((_, typeIndex) => valueAt(person, typeIndex));
      counts.push(counts.reduce((sum, value) => sum + value, 0));
      counts.forEach((value, index) => { totals[index] += value; });
      return { ...person, counts };
    });
    return `<section class="pm-contract-signing-view" aria-label="合同签署量统计">
      ${personnel.renderCards({ label: "合同签署量人员统计", view: "contract", metrics, people, totals })}
    </section>`;
  }

  function projectPaginationHtml(total) {
    const pages = Math.max(1, Math.ceil(total / projectState.pageSize));
    projectState.page = Math.max(1, Math.min(projectState.page, pages));
    const pageButtons = Array.from({ length: pages }, (_, index) => {
      const page = index + 1;
      return `<button type="button" class="pm-project-page-button" data-project-page="${page}" ${page === projectState.page ? 'aria-current="page"' : ""} aria-label="第${page}页">${page}</button>`;
    }).join("");
    return `<nav class="pm-project-pagination" aria-label="项目管理分页">
      <span>共 ${total} 条</span>
      <select class="pm-project-page-size" data-project-page-size aria-label="每页条数">${[10, 20, 50].map((size) => option(size, `${size}条/页`, projectState.pageSize === size)).join("")}</select>
      <div class="pm-project-page-numbers">
        <button type="button" class="pm-project-page-button" data-project-page="${projectState.page - 1}" ${projectState.page === 1 ? "disabled" : ""} aria-label="上一页">‹</button>
        ${pageButtons}
        <button type="button" class="pm-project-page-button" data-project-page="${projectState.page + 1}" ${projectState.page === pages ? "disabled" : ""} aria-label="下一页">›</button>
      </div>
      <label class="pm-project-page-jump">前往<input type="number" min="1" max="${pages}" step="1" value="${projectState.page}" data-project-page-jump aria-label="跳转页码">页</label>
    </nav>`;
  }

  function projectRiskPair(values) {
    const red = projectNumber(values?.[0]);
    const yellow = projectNumber(values?.[1]);
    return `<span class="pm-project-pair" aria-label="红灯 ${red} 条，黄灯 ${yellow} 条"><span class="red">${red}</span> / <span class="orange">${yellow}</span></span>`;
  }

  function projectViewHtml(people) {
    const rows = people.filter(person => projectState.chain === "all" || person.chains.includes(projectState.chain));
    const totals = projectTotals(rows);
    const pages = Math.max(1, Math.ceil(rows.length / projectState.pageSize));
    projectState.page = Math.max(1, Math.min(projectState.page, pages));
    const startIndex = (projectState.page - 1) * projectState.pageSize;
    const metrics = [
      { key: "initiated", label: "立项数", note: projectMetricTypes.join(" / "), noteOnCard: true,
        renderCount: values => projectVector(values, projectMetricTypes.length) },
      { key: "launched", label: "上市数", note: projectMetricTypes.join(" / "), noteOnCard: true,
        renderCount: values => projectVector(values, projectMetricTypes.length) },
      { key: "risks", label: "项目红 / 黄灯数", note: "截至统计日的项目台账",
        renderCount: projectRiskPair },
      { key: "addedRisks", label: "新增红 / 黄灯数", note: "统计期风险台账，按项目去重",
        renderCount: projectRiskPair },
      { key: "closedRisks", label: "闭环红 / 黄灯风险数", note: "按闭环日期统计",
        helpLabel: "查看闭环红黄灯风险数口径",
        help: "按闭环日期统计采购部已闭环的红灯、黄灯风险单，同一项目下同一风险单只计一次。优先归属风险责任人，其次归属项目责任采购。",
        renderCount: projectRiskPair }
    ];
    const pageRows = rows.slice(startIndex, startIndex + projectState.pageSize).map(person => ({
      ...person,
      counts: metrics.map(({ key }) => person[key])
    }));
    return `<section class="pm-project-management-view" aria-label="项目管理人员指标统计">
      ${personnel.renderCards({
        label: "项目管理人员指标统计", view: "project", metrics, people: pageRows,
        totals: metrics.map(({ key }) => totals[key]), emptyMessage: "当前链群暂无已关联人员"
      })}
      ${projectPaginationHtml(rows.length)}
    </section>`;
  }

  // 示例合同使用固定的供应商链群，汇总和明细共用同一归属。
  const detailSuppliers = [
    { name: "深圳华创科技有限公司", chain: "环境", productName: "智能循环扇" },
    { name: "东莞联盛电子有限公司", chain: "清洁", productName: "便携式吸尘器" },
    { name: "宁波恒温科技有限公司", chain: "环境", productName: "台式暖风机" },
    { name: "佛山嘉印包装有限公司", chain: "厨电", productName: "多功能料理机" },
    { name: "中山精塑科技有限公司", chain: "个护&健康", productName: "声波电动牙刷" },
    { name: "惠州讯联科技有限公司", chain: "厨电", productName: "蒸汽料理锅" },
    { name: "广州启越供应链有限公司", chain: "清洁", productName: "无线洗地机" },
    { name: "苏州恒源制造有限公司", chain: "个护&健康", productName: "护眼雾化仪" }
  ];

  function contractSampleSupplier(buyerIndex, typeIndex, index) {
    return detailSuppliers[(buyerIndex + typeIndex + index) % detailSuppliers.length];
  }
  const detailPartyA = ["深圳市康佳智能电器科技有限公司", "深圳创维智能科技有限公司", "广东美的生活电器制造有限公司"];
  const detailRemarks = ["付款账期由 30 天调整为 45 天", "补充质量验收及违约条款", "更新产品型号与附件清单", "调整交付批次与交付日期", "—"];

  function detailDate(rowIndex, buyerIndex, typeIndex, period) {
    let month = period.month;
    if (period.granularity === "quarter") month = (period.quarter - 1) * 3 + (rowIndex + typeIndex) % 3 + 1;
    if (period.granularity === "year") month = (rowIndex + buyerIndex + typeIndex) % 12 + 1;
    const day = (rowIndex * 3 + buyerIndex + typeIndex) % 26 + 2;
    return `${period.year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // 审批编号、合同有效期和回传日期为示例数据。
  function buildContractRecords(period) {
    const records = [];
    projectPeople.forEach(({ name: buyer, rosterIndex: buyerIndex }) => {
      contractTypes.forEach((type, typeIndex) => {
        const count = unfilteredContractCount(buyerIndex, typeIndex, period);
        for (let index = 0; index < count; index++) {
          const supplier = contractSampleSupplier(buyerIndex, typeIndex, index);
          const contractDate = detailDate(index, buyerIndex, typeIndex, period);
          const [year, month, day] = contractDate.split("-").map(Number);
          const endDate = new Date(Date.UTC(year + 1, month - 1, day - 1)).toISOString().slice(0, 10);
          const serial = String((buyerIndex + 1) * 1000 + (typeIndex + 1) * 100 + index + 1).padStart(5, "0");
          const hour = String(9 + (index + typeIndex) % 9).padStart(2, "0");
          const minute = String((buyerIndex * 7 + typeIndex * 11 + index * 13) % 60).padStart(2, "0");
          records.push({
            id: `HT-${String(period.year).slice(-2)}${serial}`,
            approvalNumber: `DEMO-DD-${contractDate.replaceAll("-", "")}-${serial}`,
            partyA: detailPartyA[(buyerIndex + typeIndex) % detailPartyA.length],
            partyB: supplier.name,
            chain: supplier.chain,
            type,
            contractName: `${type}扫描件`,
            contractDate,
            endDate,
            returnedAt: (buyerIndex + typeIndex + index) % 3 === 0 ? contractDate : "",
            productName: supplier.productName,
            status: "正常",
            remarks: detailRemarks[(buyerIndex + typeIndex + index) % detailRemarks.length],
            buyer,
            createdAt: `${contractDate} ${hour}:${minute}:00`
          });
        }
      });
    });
    return records;
  }

  let contractWeekCache;
  function contractWeekRecords() {
    const key = `${state.year}:${state.week}`;
    if (contractWeekCache?.key === key) return contractWeekCache.records;
    const { start, periodEnd } = projectPeriodRange(state);
    const first = start.toISOString().slice(0, 10);
    const last = periodEnd.toISOString().slice(0, 10);
    const months = new Set([first.slice(0, 7), last.slice(0, 7)]);
    const records = [...months].flatMap(value => {
      const [year, month] = value.split("-").map(Number);
      return buildContractRecords({ granularity: "month", year, month });
    }).filter(row => row.contractDate >= first && row.contractDate <= last);
    contractWeekCache = { key, records };
    return records;
  }

  function contractDetailData() {
    const records = state.granularity === "week" ? contractWeekRecords() : buildContractRecords(state);
    return records.filter(row => state.chain === "all" || row.chain === state.chain)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  function detailTypeText() {
    if (!detailState || detailState.types.size === 0) return "全部类型";
    if (detailState.types.size === 1) return [...detailState.types][0];
    return `已选 ${detailState.types.size} 个类型`;
  }

  function detailFiltersHtml() {
    return `<div class="pm-contract-detail-filters" aria-label="合同明细筛选">
      <label class="pm-contract-detail-control pm-contract-detail-search">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <input type="search" data-contract-detail-search placeholder="搜索合同编号 / 甲方 / 乙方" autocomplete="off" aria-label="模糊搜索合同编号、甲方或乙方">
      </label>
      <details class="pm-contract-detail-multi" data-contract-detail-multi>
        <summary aria-label="选择合同类型"><span>合同类型</span><strong data-contract-detail-types-text title="${escapeHtml(detailTypeText())}">${escapeHtml(detailTypeText())}</strong><i aria-hidden="true"></i></summary>
        <div class="pm-contract-detail-multi-panel">
          <div class="pm-contract-detail-multi-head"><span>可多选</span><button type="button" data-contract-detail-type-clear>清空</button></div>
          ${contractTypes.map((type) => `<label><input type="checkbox" data-contract-detail-type-option value="${escapeHtml(type)}" ${detailState.types.has(type) ? "checked" : ""}><span>${escapeHtml(type)}</span></label>`).join("")}
        </div>
      </details>
      <label class="pm-contract-detail-control pm-contract-detail-select"><span>责任采购</span><select data-contract-detail-buyer aria-label="责任采购">${option("all", "全部人员", detailState.buyer === "all")}${buyers.map((buyer) => option(buyer, buyer, detailState.buyer === buyer)).join("")}</select></label>
      <div class="pm-contract-detail-control pm-contract-detail-date" role="group" aria-label="创建时间范围"><span>创建时间</span><input type="date" data-contract-detail-date-from aria-label="创建开始日期"><em>—</em><input type="date" data-contract-detail-date-to aria-label="创建结束日期"></div>
      <button type="button" class="pm-contract-detail-reset" data-contract-detail-reset>重置</button>
    </div>`;
  }

  const contractDetailColumns = [
    { label: "钉钉审批编号", width: 192, key: "approvalNumber", className: "pm-contract-detail-numeric" },
    { label: "甲方", width: 210, key: "partyA" },
    { label: "乙方", width: 190, key: "partyB" },
    { label: "产品大类", width: 106, key: "chain" },
    { label: "合同编号", width: 130, key: "id", className: "pm-contract-detail-numeric" },
    { label: "合同状态", width: 100, className: "pm-contract-detail-centered", render: ({ status }) =>
      status === "正常" ? '<span class="tag green">正常</span>' : escapeHtml(status || "—") },
    { label: "协议类型", width: 152, key: "type" },
    { label: "产品名称", width: 158, key: "productName" },
    { label: "备注", width: 194, key: "remarks" },
    { label: "合同开始截止日期", width: 208, className: "pm-contract-detail-numeric", render: contractTermHtml },
    { label: "回收红绿灯", width: 106, className: "pm-contract-detail-centered", render: contractRecoveryHtml },
    { label: "合同", width: 92, className: "pm-contract-detail-centered", render: (row) =>
      `<button type="button" class="pm-contract-document-link" data-contract-document="${escapeHtml(row.id)}" title="${escapeHtml(row.contractName)}">查看合同</button>` },
    { label: "采购负责人", width: 104, key: "buyer" }
  ];
  const contractDetailMinWidth = contractDetailColumns.reduce((width, column) => width + column.width, 0);

  function contractTermHtml({ contractDate, endDate }) {
    return `<time datetime="${escapeHtml(contractDate)}">${escapeHtml(contractDate)}</time> — 
      <time datetime="${escapeHtml(endDate)}">${escapeHtml(endDate)}</time>`;
  }

  function contractRecoveryHtml({ contractDate, returnedAt }) {
    const { tone, label } = window.__PB_MANAGEMENT_RUNTIME__.getContractRecoveryLight(contractDate, returnedAt);
    return `<span class="pp-traffic pp-traffic-${escapeHtml(tone)}" role="img" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">
      <i class="pp-traffic-pill" aria-hidden="true"></i></span>`;
  }

  function detailBodyHtml() {
    return `${detailFiltersHtml()}
      <div class="pm-contract-detail-resultbar"><strong>明细列表</strong><span data-contract-detail-count>共 0 条</span></div>
      <div class="pm-contract-detail-table-wrap" role="region" aria-label="合同明细，可横向滚动" tabindex="0" data-date-raw>
        <table class="pm-contract-detail-table" style="--contract-detail-min-width:${contractDetailMinWidth}px">
          <colgroup>${contractDetailColumns.map(({ width }) => `<col style="width:${width}px">`).join("")}</colgroup>
          <thead><tr>${contractDetailColumns.map(({ label, className = "" }) => `<th scope="col" class="${className}">${label}</th>`).join("")}</tr></thead>
          <tbody data-contract-detail-tbody></tbody>
        </table>
        <div class="pm-contract-detail-empty" data-contract-detail-empty hidden>当前筛选暂无合同明细</div>
      </div>
      <div class="pm-contract-detail-pagination" data-contract-detail-pagination></div>
      <div class="pm-contract-detail-live" data-contract-detail-live aria-live="polite"></div>`;
  }

  function filteredContractDetailRows() {
    if (!detailState) return [];
    const keyword = detailState.query.trim().toLocaleLowerCase();
    return detailState.rows.filter((row) => {
      if (keyword && ![row.id, row.partyA, row.partyB].some((value) => value.toLocaleLowerCase().includes(keyword))) return false;
      if (detailState.types.size && !detailState.types.has(row.type)) return false;
      if (detailState.buyer !== "all" && row.buyer !== detailState.buyer) return false;
      const createdDate = row.createdAt.slice(0, 10);
      if (detailState.dateFrom && createdDate < detailState.dateFrom) return false;
      if (detailState.dateTo && createdDate > detailState.dateTo) return false;
      return true;
    });
  }

  function contractDetailRowHtml(row) {
    const cells = contractDetailColumns.map(({ key, className = "", render }) => {
      if (render) return `<td class="${className}">${render(row)}</td>`;
      const text = escapeHtml(row[key] || "—");
      return `<td class="${className}"><span class="pm-contract-detail-ellipsis" title="${text}">${text}</span></td>`;
    });
    return `<tr>${cells.join("")}</tr>`;
  }

  function updateDetailTypeText(body) {
    const text = detailTypeText();
    const target = body.querySelector("[data-contract-detail-types-text]");
    if (target) {
      target.textContent = text;
      target.title = text;
    }
  }

  function contractDetailPaginationSequence(total, current) {
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
    const visible = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 3) [1, 2, 3, 4].forEach((page) => visible.add(page));
    if (current >= total - 2) [total - 3, total - 2, total - 1, total].forEach((page) => visible.add(page));
    const pages = [...visible].filter((page) => page >= 1 && page <= total).sort((left, right) => left - right);
    return pages.flatMap((page, index) => index && page - pages[index - 1] > 1 ? ["ellipsis", page] : [page]);
  }

  function renderContractDetailResults(body) {
    if (!detailState || !body) return;
    const rows = filteredContractDetailRows();
    const pageTotal = Math.max(1, Math.ceil(rows.length / detailState.pageSize));
    detailState.page = Math.min(Math.max(1, detailState.page), pageTotal);
    const start = (detailState.page - 1) * detailState.pageSize;
    const currentRows = rows.slice(start, start + detailState.pageSize);
    const tbody = body.querySelector("[data-contract-detail-tbody]");
    const empty = body.querySelector("[data-contract-detail-empty]");
    const count = body.querySelector("[data-contract-detail-count]");
    const pagination = body.querySelector("[data-contract-detail-pagination]");
    if (tbody) tbody.innerHTML = currentRows.map(contractDetailRowHtml).join("");
    if (empty) empty.hidden = rows.length > 0;
    if (count) count.textContent = `共 ${rows.length} 条`;
    if (pagination) {
      const pages = contractDetailPaginationSequence(pageTotal, detailState.page).map((page) => page === "ellipsis"
        ? '<span class="list-page-ellipsis" aria-hidden="true">…</span>'
        : `<button type="button" class="list-page-button ${page === detailState.page ? "selected" : ""}" data-contract-detail-page="${page}" ${page === detailState.page ? 'aria-current="page"' : ""}>${page}</button>`).join("");
      pagination.classList.add("list-pagination");
      pagination.innerHTML = `<span class="list-page-total">共 ${rows.length} 条</span>
        <select class="list-page-size" data-contract-detail-page-size aria-label="每页条数">${[10, 20, 50].map((size) => option(size, `${size}条/页`, detailState.pageSize === size)).join("")}</select>
        <button type="button" class="list-page-button list-page-arrow" data-contract-detail-page="prev" aria-label="上一页" ${detailState.page <= 1 ? "disabled" : ""}>‹</button>
        <span class="list-page-numbers">${pages}</span>
        <button type="button" class="list-page-button list-page-arrow" data-contract-detail-page="next" aria-label="下一页" ${detailState.page >= pageTotal ? "disabled" : ""}>›</button>
        <label class="list-page-jump">前往<input type="number" min="1" max="${pageTotal}" step="1" value="${detailState.page}" aria-label="跳转页码" data-contract-detail-page-jump>页</label>`;
    }
  }

  function resetContractDetailFilters(body) {
    if (!detailState) return;
    detailState.query = "";
    detailState.types = detailState.originType ? new Set([detailState.originType]) : new Set();
    detailState.buyer = detailState.originBuyer;
    detailState.dateFrom = "";
    detailState.dateTo = "";
    detailState.page = 1;
    const search = body.querySelector("[data-contract-detail-search]");
    const buyer = body.querySelector("[data-contract-detail-buyer]");
    const from = body.querySelector("[data-contract-detail-date-from]");
    const to = body.querySelector("[data-contract-detail-date-to]");
    if (search) search.value = "";
    if (buyer) buyer.value = detailState.buyer;
    if (from) from.value = "";
    if (to) to.value = "";
    body.querySelectorAll("[data-contract-detail-type-option]").forEach((checkbox) => {
      checkbox.checked = Boolean(detailState.originType && checkbox.value === detailState.originType);
    });
    updateDetailTypeText(body);
    renderContractDetailResults(body);
  }

  function bindContractDetailInteractions(body) {
    body.oninput = (event) => {
      if (!detailState || !event.target.matches("[data-contract-detail-search]")) return;
      detailState.query = event.target.value;
      detailState.page = 1;
      renderContractDetailResults(body);
    };
    body.onchange = (event) => {
      if (!detailState) return;
      const target = event.target;
      if (target.matches("[data-contract-detail-type-option]")) {
        if (target.checked) detailState.types.add(target.value);
        else detailState.types.delete(target.value);
        updateDetailTypeText(body);
      } else if (target.matches("[data-contract-detail-buyer]")) {
        detailState.buyer = target.value;
      } else if (target.matches("[data-contract-detail-date-from]")) {
        detailState.dateFrom = target.value;
      } else if (target.matches("[data-contract-detail-date-to]")) {
        detailState.dateTo = target.value;
      } else if (target.matches("[data-contract-detail-page-size]")) {
        detailState.pageSize = Number(target.value);
      } else if (target.matches("[data-contract-detail-page-jump]")) {
        detailState.page = Math.min(Math.max(1, Number(target.value) || 1), Math.max(1, Math.ceil(filteredContractDetailRows().length / detailState.pageSize)));
        renderContractDetailResults(body);
        return;
      } else {
        return;
      }
      detailState.page = 1;
      renderContractDetailResults(body);
    };
    body.onclick = (event) => {
      if (!detailState) return;
      const clearTypes = event.target.closest("[data-contract-detail-type-clear]");
      if (clearTypes) {
        event.preventDefault();
        event.stopPropagation();
        detailState.types.clear();
        detailState.page = 1;
        body.querySelectorAll("[data-contract-detail-type-option]").forEach((checkbox) => {
          checkbox.checked = false;
        });
        updateDetailTypeText(body);
        renderContractDetailResults(body);
        return;
      }
      if (event.target.closest("[data-contract-detail-reset]")) {
        resetContractDetailFilters(body);
        return;
      }
      const pageButton = event.target.closest("[data-contract-detail-page]");
      if (pageButton && !pageButton.disabled) {
        const targetPage = pageButton.dataset.contractDetailPage;
        detailState.page = targetPage === "next" ? detailState.page + 1 : targetPage === "prev" ? detailState.page - 1 : Number(targetPage);
        renderContractDetailResults(body);
        return;
      }
      const documentButton = event.target.closest("[data-contract-document]");
      if (documentButton) {
        const live = body.querySelector("[data-contract-detail-live]");
        if (live) live.textContent = `已打开合同 ${documentButton.dataset.contractDocument} 的文件预览（原型）`;
      }
    };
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

  function contractDialogOpen() {
    const { overlay, dialog } = sharedDialogElements();
    return Boolean(overlay && !overlay.hidden && dialog?.classList.contains("pm-contract-detail-dialog"));
  }

  function closeContractDetails(options = {}) {
    const { overlay, dialog, title, subtitle, body, actions, note } = sharedDialogElements();
    if (!dialog?.classList.contains("pm-contract-detail-dialog")) return;
    const restoreFocus = options.restoreFocus !== false;
    if (overlay) overlay.hidden = true;
    dialog.querySelector("#drawer-tabs")?.remove();
    dialog.className = "dialog";
    view.querySelectorAll(".pm-contract-cell.is-selected, .pm-contract-cell[aria-pressed=\"true\"]").forEach((cell) => {
      cell.classList.remove("is-selected");
      cell.setAttribute("aria-pressed", "false");
    });
    if (title) title.textContent = "";
    if (subtitle) {
      subtitle.textContent = "";
      subtitle.hidden = true;
    }
    if (body) {
      body.oninput = null;
      body.onchange = null;
      body.onclick = null;
      body.replaceChildren();
    }
    actions?.replaceChildren();
    if (note) {
      note.textContent = "";
      note.hidden = true;
    }
    detailState = null;
    const focusTarget = detailReturnFocus;
    detailReturnFocus = null;
    if (restoreFocus && focusTarget?.isConnected) queueMicrotask(() => {
      if (focusTarget.isConnected) focusTarget.focus();
    });
  }

  function openContractDetails(trigger) {
    const viewAll = trigger.hasAttribute("data-contract-view-all");
    const buyer = viewAll ? "all" : trigger.dataset.contractDetailBuyer;
    const type = viewAll ? "" : trigger.dataset.contractDetailType;
    const { overlay, dialog, title, subtitle, body, actions, note, close } = sharedDialogElements();
    if (!overlay || !dialog || !title || !subtitle || !body || !actions || !close) return;
    closeContractDetails({ restoreFocus: false });
    detailReturnFocus = trigger;
    view.querySelectorAll(".pm-contract-cell.is-selected, .pm-contract-cell[aria-pressed=\"true\"]").forEach((cell) => {
      cell.classList.remove("is-selected");
      cell.setAttribute("aria-pressed", "false");
    });
    if (!viewAll) {
      trigger.classList.add("is-selected");
      trigger.setAttribute("aria-pressed", "true");
    }
    detailState = {
      rows: contractDetailData(),
      query: "",
      types: viewAll ? new Set() : new Set([type]),
      buyer,
      dateFrom: "",
      dateTo: "",
      page: 1,
      pageSize: 10,
      originType: viewAll ? null : type,
      originBuyer: buyer
    };
    overlay.className = "overlay";
    dialog.className = "dialog drawer business-drawer pm-contract-detail-dialog";
    dialog.querySelector("#drawer-tabs")?.remove();
    title.textContent = "合同明细";
    const scope = [periodLabel(), ...(state.chain === "all" ? [] : [state.chain])];
    subtitle.textContent = scope.concat(viewAll ? ["全部合同明细"] : [buyer, type]).join(" · ");
    subtitle.hidden = false;
    body.innerHTML = detailBodyHtml();
    bindContractDetailInteractions(body);
    renderContractDetailResults(body);
    body.scrollTop = 0;
    actions.replaceChildren();
    if (note) {
      note.textContent = "";
      note.hidden = true;
    }
    overlay.hidden = false;
    requestAnimationFrame(() => close.focus());
  }

  /* 公共弹窗可能先于本模块处理关闭；监听 hidden 状态，统一完成内容与焦点复位。 */
  const sharedOverlay = document.getElementById("overlay");
  if (sharedOverlay) {
    new MutationObserver(() => {
      const { overlay, dialog } = sharedDialogElements();
      if (overlay?.hidden && dialog?.classList.contains("pm-contract-detail-dialog")) {
        closeContractDetails();
      }
    }).observe(sharedOverlay, { attributes: true, attributeFilter: ["hidden"] });
  }

  function clearAfter(host) {
    let node = host.nextSibling;
    while (node) {
      const next = node.nextSibling;
      node.remove();
      node = next;
    }
  }

  function renderView(content, host) {
    let container = content.querySelector(":scope > .pm-contract-signing-view");
    if (!container) {
      clearAfter(host);
      container = document.createElement("section");
      container.className = "pm-contract-signing-view";
      content.append(container);
    }
    container.outerHTML = viewHtml();
  }

  function renderProjectView(content, host, people) {
    let container = content.querySelector(":scope > .pm-project-management-view");
    if (!container) {
      clearAfter(host);
      container = document.createElement("section");
      container.className = "pm-project-management-view";
      content.append(container);
    }
    container.outerHTML = projectViewHtml(people);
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
      const selected = activeKey === "contract";
      const projectSelected = activeKey === "project";
      ensureContractTab(host, selected);
      ensureProjectTab(host, projectSelected);
      mountContractPeriod(host, selected);
      const people = projectSelected ? projectManagementPeople() : [];
      mountProjectPeriod(host, projectSelected, people);
      if (projectSelected) {
        management.dataset.pmProcessTab = "project";
        closeContractDetails();
        const targetButton = document.getElementById("st-open-targets");
        if (targetButton) targetButton.hidden = true;
        if (!content.querySelector(":scope > .pm-project-management-view")) renderProjectView(content, host, people);
        return;
      }
      if (!selected) return;
      management.dataset.pmProcessTab = "contract";
      const targetButton = document.getElementById("st-open-targets");
      if (targetButton) targetButton.hidden = true;
      if (!content.querySelector(":scope > .pm-contract-signing-view")) renderView(content, host);
    } finally {
      applying = false;
    }
  }

  function rerenderContractView() {
    const management = document.getElementById("pb-management");
    const content = management?.querySelector(":scope > .pb-content");
    const host = content && processTabHost(content);
    if (!management || !content || !host || management.dataset.pmProcessTab !== "contract") return;
    mountContractPeriod(host, true);
    renderView(content, host);
  }

  function rerenderProjectView() {
    const management = document.getElementById("pb-management");
    const content = management?.querySelector(":scope > .pb-content");
    const host = content && processTabHost(content);
    if (!management || !content || !host || management.dataset.pmProcessTab !== "project") return;
    const people = projectManagementPeople();
    mountProjectPeriod(host, true, people);
    renderProjectView(content, host, people);
  }

  function changeProjectPage(page) {
    projectState.page = Number(page) || 1;
    rerenderProjectView();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhance();
    });
  }

  function switchManagementView(group, value) {
    if (typeof window.__PB_SWITCH_MANAGEMENT__ === "function") {
      return window.__PB_SWITCH_MANAGEMENT__(group, value) !== false;
    }
    if (typeof window.__PB_RENDER_MANAGEMENT__ === "function") {
      return window.__PB_RENDER_MANAGEMENT__(group, value) !== false;
    }
    return false;
  }

  /*
   * 顶部为源 TAB 的视觉镜像。直接调用部门管理局部渲染器，避免再触发
   * 采购看板整页 Ke() 重建；事件只在 #pb-management 顶部 TAB 范围内处理。
   */
  view.addEventListener("click", (event) => {
    const headerManagementTab = event.target.closest?.('#pb-management > .sectionhead .pm-management-tabs [data-pb-tab="management"]');
    if (!headerManagementTab) return;
    if (!switchManagementView("management", headerManagementTab.dataset.value)) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  view.addEventListener("click", (event) => {
    const viewAllContracts = event.target.closest?.("[data-contract-view-all]");
    if (viewAllContracts) {
      openContractDetails(viewAllContracts);
      return;
    }
    const detailCell = event.target.closest?.("[data-contract-detail-buyer][data-contract-detail-type]");
    if (detailCell) {
      openContractDetails(detailCell);
      return;
    }
    const headerManagementTab = event.target.closest?.('#pb-management > .sectionhead .pm-management-tabs [data-pb-tab="management"]');
    if (headerManagementTab) {
      if (switchManagementView("management", headerManagementTab.dataset.value)) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    const processTab = event.target.closest?.('#pb-management [data-pb-tab="process"]');
    if (processTab) {
      if (switchManagementView("process", processTab.dataset.value)) {
        event.preventDefault();
        event.stopPropagation();
      }
      const management = document.getElementById("pb-management");
      if (management) management.dataset.pmProcessTab = processTab.dataset.value;
      if (processTab.dataset.value !== "contract") closeContractDetails();
      schedule();
      return;
    }
    const chainButton = event.target.closest?.("button[data-project-chain], button[data-contract-chain]");
    if (chainButton) {
      if (chainButton.getAttribute("aria-pressed") === "true") return;
      const hadFocus = document.activeElement === chainButton;
      const project = chainButton.hasAttribute("data-project-chain");
      if (project) {
        projectState.chain = chainButton.dataset.projectChain;
        projectState.page = 1;
        rerenderProjectView();
      } else {
        state.chain = chainButton.dataset.contractChain;
        rerenderContractView();
      }
      if (hadFocus) {
        const scope = project ? "project" : "contract";
        view.querySelector(`button[data-${scope}-chain][aria-pressed="true"]`)?.focus({ preventScroll: true });
      }
      return;
    }
    const projectGranularity = event.target.closest?.("[data-project-granularity]");
    if (projectGranularity) {
      projectState.granularity = projectGranularity.dataset.projectGranularity;
      projectState.page = 1;
      normalizeProjectPeriod();
      rerenderProjectView();
      return;
    }
    const projectPage = event.target.closest?.("[data-project-page]");
    if (projectPage && !projectPage.disabled) {
      changeProjectPage(projectPage.dataset.projectPage);
      return;
    }
    const picker = event.target.closest?.('[data-pm-week-picker="contract"]');
    if (picker) {
      weekPicker.open(picker, contractWeekPeriod(), contractYears, (year, week) => {
        state.year = year;
        state.week = week;
        rerenderContractView();
        view.querySelector('[data-pm-week-picker="contract"]')?.focus({ preventScroll: true });
      });
      return;
    }
    const granularity = event.target.closest?.("[data-contract-granularity]");
    if (granularity) {
      state.granularity = granularity.dataset.contractGranularity;
      rerenderContractView();
      return;
    }
  });

  view.addEventListener("change", (event) => {
    const target = event.target;
    if (target.matches("[data-project-year]")) {
      projectState.year = Number(target.value);
      projectState.page = 1;
      normalizeProjectPeriod();
      rerenderProjectView();
      return;
    }
    if (target.matches("[data-project-week]")) projectState.week = Number(target.value);
    else if (target.matches("[data-project-month]")) projectState.month = Number(target.value);
    else if (target.matches("[data-project-quarter]")) projectState.quarter = Number(target.value);
    else if (target.matches("[data-project-page-size]")) {
      projectState.pageSize = Number(target.value);
      projectState.page = 1;
      rerenderProjectView();
      return;
    } else if (target.matches("[data-project-page-jump]")) {
      changeProjectPage(target.value);
      return;
    } else if (target.matches("[data-contract-year]")) {
      state.year = Number(target.value);
      state.week = Math.min(state.week, projectWeeksInYear(state.year));
    } else if (target.matches("[data-contract-month]")) state.month = Number(target.value);
    else if (target.matches("[data-contract-quarter]")) state.quarter = Number(target.value);
    else return;
    if (target.matches("[data-project-week], [data-project-month], [data-project-quarter]")) {
      projectState.page = 1;
      rerenderProjectView();
      return;
    }
    rerenderContractView();
  });

  view.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.target.matches?.("[data-project-page-jump]")) return;
    event.preventDefault();
    changeProjectPage(event.target.value);
  });

  document.addEventListener("click", (event) => {
    const { overlay, dialog } = sharedDialogElements();
    if (!dialog?.classList.contains("pm-contract-detail-dialog")) return;
    const openedMulti = dialog.querySelector("[data-contract-detail-multi][open]");
    if (openedMulti && !event.target.closest?.("[data-contract-detail-multi]")) openedMulti.open = false;
    if (event.target === overlay || event.target.closest?.("#close")) closeContractDetails();
  }, true);

  document.addEventListener("keydown", (event) => {
    const { dialog } = sharedDialogElements();
    if (event.key !== "Escape" || !dialog?.classList.contains("pm-contract-detail-dialog")) return;
    const openedMulti = dialog.querySelector("[data-contract-detail-multi][open]");
    if (openedMulti) {
      openedMulti.open = false;
      return;
    }
    closeContractDetails();
  }, true);

  const previousAfterRender = window.__PROCUREMENT_PARITY_AFTER_RENDER__;
  window.__PROCUREMENT_PARITY_AFTER_RENDER__ = function (...args) {
    const result = previousAfterRender?.apply(this, args);
    schedule();
    return result;
  };
  view.addEventListener("pb:management-rendered", schedule);
  schedule();
})();
