  function openPlanPeriodCalendar(button, filters, applyPeriod) {
    if (calendar) {
      calendar.close();
      return;
    }
    const { mode, anchor, ranges } = filters;
    const period = periodBounds(mode, anchor, ranges[mode]);
    calendar = cd(button, { start: period.start, end: period.cutoff }, (start, end) => {
      if (isMonthBasedPeriod(mode)) {
        const selected = periodBounds(mode, end);
        if (start !== selected.start || end !== selected.cutoff) filters.mode = "week";
      }
      if (!isMonthBasedPeriod(filters.mode)) ranges[filters.mode] = { start, end };
      filters.anchor = end;
      applyPeriod(filters);
    }, {
      id: "ps-calendar-panel", min: firstDate, max: cutoff, compact: true,
      label: button.getAttribute("aria-label"),
      onClose: () => { calendar = null; }
    });
  }

  function renderBoard() {
    if (!board.hasChildNodes()) {
      board.innerHTML = `<header class="ps-header">
        <div class="titlegroup">
          <h2 id="ps-board-title"></h2>
        </div>
        <nav class="ps-module-jumps" hidden></nav>
      </header>

        <div class="ps-content">
          <section class="ps-personnel" id="ps-department-management" aria-labelledby="ps-department-management-title">
            <header class="sectionhead ps-department-management-head">
              <div class="titlegroup"><h2 id="ps-department-management-title">部门管理</h2></div>
              <div class="ps-department-management-views">
                <div class="pm-management-tabs" role="tablist" aria-label="部门管理视图">
                  <button type="button" id="ps-department-score-tab" data-ps-department-management-tab="score"
                    role="tab" aria-controls="ps-department-score" aria-selected="true"><span class="ai-logo ai-logo--icon pm-score-tab-icon" aria-hidden="true"></span><span class="pm-score-tab-label">人员评分</span></button>
                  <button type="button" id="ps-department-metrics-tab" data-ps-department-management-tab="metrics"
                    role="tab" aria-controls="ps-department-metrics" aria-selected="false" tabindex="-1">关键指标</button>
                </div>
                <span data-ps-department-metrics-help hidden>${planRuleHelp("ps-personnel-help")}</span>
              </div>
              <div class="pb-week-score-period" data-ps-score-period></div>
            </header>
            <div class="ps-personnel-body pb-week-score" id="ps-department-score"
              role="tabpanel" aria-labelledby="ps-department-score-tab"></div>
            <div id="ps-department-metrics" role="tabpanel" aria-labelledby="ps-department-metrics-tab" hidden></div>
          </section>
          <section class="ps-turnover" id="ps-turnover-panel" aria-labelledby="ps-turnover-title">
            <header class="ps-turnover-head">
              <div class="ps-turnover-title">
                <div class="ps-turnover-heading">
                  <h3 id="ps-turnover-title">库存周转率趋势</h3>
                  ${planRuleHelp("ps-turnover-help")}
                </div>
                <div class="ps-turnover-legend">
                  <span class="is-rate">库存周转率</span><span class="is-target" data-ps-turnover-target-legend hidden></span>
                  <span class="is-stock">${endingStock.label}</span>
                </div>
              </div>
              <div class="ps-turnover-controls">
                <div class="ps-turnover-seasons" role="group" aria-label="季品筛选">
                  ${turnoverSeasons.map(({ key, label }) =>
                    `<button type="button" data-ps-turnover-season="${h(key)}">${h(label)}</button>`).join("")}
                </div>
                <div class="period-picker" data-ps-turnover-period role="group" aria-label="库存周转率统计时间">
                  <div class="ps-turnover-grains" role="group" aria-label="库存周转率统计粒度">
                    ${Object.entries(turnoverGrains).map(([mode, { label, unit }]) =>
                      `<button type="button" data-ps-turnover-mode="${mode}" aria-label="选择${unit}范围"
                        aria-haspopup="dialog" aria-expanded="false" aria-controls="ps-turnover-range-picker">
                        ${label}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>
                      </button>`).join("")}
                  </div>
                  <span class="ps-turnover-window" data-ps-turnover-window data-date-raw aria-live="polite"></span>
                </div>
              </div>
            </header>
            <div class="ps-turnover-body" style="--ps-plot-height:${turnoverPlotHeight}px">
              <div class="ps-turnover-scroll" data-ps-turnover-chart role="region" aria-label="库存周转率与期末库存数趋势"></div>
              <p class="ps-turnover-target-note" data-ps-turnover-target-note hidden>
                所选时间范围内未配置库存周转率目标<a href="#system-turnover-targets">目标配置</a>
              </p>
            </div>
          </section>
          <section class="ps-risk" id="ps-risk-panel" aria-labelledby="ps-risk-title">
            <header class="ps-risk-head">
              <div class="ps-risk-title">
                <div class="ps-risk-heading">
                  <h3 id="ps-risk-title">${h(planRiskModuleLabel)}</h3>
                  ${planRuleHelp("ps-risk-statistics-help")}
                </div>
                <div class="ps-turnover-seasons" role="group" aria-label="${h(planRiskModuleLabel)}季品筛选">
                  ${turnoverSeasons.map(({ key, label }) =>
                    `<button type="button" data-ps-risk-season="${h(key)}">${h(label)} <span>0</span></button>`).join("")}
                </div>
                ${planCategoryMarkup("risk")}
              </div>
              <div class="ps-risk-filters">
                <span class="ps-time-note" id="ps-risk-filter-note">筛选影响爆款断货天数、对外风险预警次数的统计。库存指标为当前实时数据。</span>
                <div class="period-picker ps-risk-period-actions" role="group" aria-label="${h(planRiskModuleLabel)}统计与导入" aria-describedby="ps-risk-filter-note">
                  <div class="period-segment ps-mode" role="group" aria-label="${h(planRiskModuleLabel)}统计粒度">
                    ${periods.slice(1).map(([mode, label]) => `<button type="button" data-ps-risk-mode="${mode}">${label}</button>`).join("")}
                  </div>
                  <div class="period-picker ps-date-control" data-ps-risk-period></div>
                  <div class="ps-risk-import-actions">
                    <button type="button" class="btn small" data-ps-risk-import>导入数据</button>
                    <button type="button" class="link" data-ui-import-history="${h(planRiskImportModule)}" aria-haspopup="dialog">导入记录</button>
                  </div>
                </div>
              </div>
            </header>
            <div class="ps-risk-body">
              <div data-ps-risk-results></div>
              <div data-ps-risk-pages></div>
            </div>
          </section>
          <section class="ps-stagnant" id="ps-stagnant-panel" aria-labelledby="ps-stagnant-title">
            <header class="ps-stagnant-head">
              <div class="ps-stagnant-title">
                <div class="ps-turnover-heading">
                  <h3 id="ps-stagnant-title">呆滞产品 Top10</h3>
                  <span id="ps-stagnant-help" class="metric-help card-metric-help" role="button" tabindex="0"
                    aria-label="查看呆滞产品入榜和排序规则" data-preserve-terms></span>
                </div>
                <div class="ps-turnover-seasons" role="group" aria-label="呆滞产品季品筛选">
                  ${turnoverSeasons.map(({ key, label }) =>
                    `<button type="button" data-ps-stagnant-season="${h(key)}">${h(label)} <span>0</span></button>`).join("")}
                </div>
                ${planCategoryMarkup("stagnant")}
              </div>
              <button type="button" class="link" data-ps-stagnant-all>查看全部</button>
            </header>
            <div class="ps-stagnant-body" data-ps-stagnant-table aria-live="polite"></div>
          </section>
          <section class="ps-refurbishment" id="ps-refurbishment-panel" aria-labelledby="ps-refurbishment-title">
            <header class="ps-refurbishment-head">
              <div class="ps-refurbishment-heading">
                <div class="ps-refurbishment-title">
                  <h3 id="ps-refurbishment-title">翻新机统计</h3>
                  <span data-ps-refurbishment-help>${planRuleHelp("ps-refurbishment-help")}</span>
                </div>
                <div class="ps-plan-tabs" role="tablist" aria-label="翻新机统计视图">
                  <button type="button" id="ps-refurbishment-ledger-tab" role="tab" data-ps-refurbishment-tab="ledger"
                    aria-controls="ps-refurbishment-ledger" aria-selected="true" tabindex="0">翻新请购台账</button>
                  <button type="button" id="ps-refurbishment-purchase-tab" role="tab" data-ps-refurbishment-tab="purchase"
                    aria-controls="ps-refurbishment-purchase" aria-selected="false" tabindex="-1">翻新采购台账</button>
                  <button type="button" id="ps-refurbishment-cycle-tab" role="tab" data-ps-refurbishment-tab="cycle"
                    aria-controls="ps-refurbishment-cycle" aria-selected="false" tabindex="-1">翻新闭环率</button>
                </div>
                ${planCategoryMarkup("refurbishment")}
              </div>
              <div class="period-picker ps-period-actions" data-ps-refurbishment-time role="group" aria-label="翻新台账统计时间">
                <div class="period-segment ps-mode" role="group" aria-label="翻新机统计粒度">
                  ${periods.map(([mode, label]) => `<button type="button" data-ps-refurbishment-mode="${mode}">${label}</button>`).join("")}
                </div>
                <div class="period-picker ps-date-control" data-ps-refurbishment-period></div>
                ${planPeriodCalendarButton("refurbishment", "ps-refurbishment-calendar-range")}
              </div>
              <div class="period-picker ps-period-actions" data-ps-refurbishment-cycle-time role="group" aria-label="翻新闭环率统计时间" hidden>
                <div class="period-segment ps-mode" role="group" aria-label="闭环率统计粒度">
                  ${periods.filter(([mode]) => isMonthBasedPeriod(mode)).map(([mode, label]) =>
                    `<button type="button" data-ps-refurbishment-cycle-mode="${mode}">${label}</button>`).join("")}
                </div>
                <div class="period-picker ps-date-control" data-ps-refurbishment-cycle-period></div>
              </div>
            </header>
            <div id="ps-refurbishment-ledger" class="ps-refurbishment-body" data-ps-refurbishment-results
              role="tabpanel" aria-labelledby="ps-refurbishment-ledger-tab"></div>
            <div id="ps-refurbishment-purchase" class="ps-refurbishment-body"
              role="tabpanel" aria-labelledby="ps-refurbishment-purchase-tab" hidden></div>
            <div id="ps-refurbishment-cycle" class="ps-refurbishment-body" data-date-raw
              role="tabpanel" aria-labelledby="ps-refurbishment-cycle-tab" hidden>
              <div class="ps-kpis" role="group" aria-label="翻新闭环率指标" aria-live="polite"></div>
              <div data-ps-refurbishment-cycle-results></div>
            </div>
          </section>
          <section class="ps-personnel" id="ps-personnel-panel" aria-labelledby="ps-personnel-title">
            <header class="ps-personnel-head">
              <div class="ps-personnel-title">
                <h3 id="ps-personnel-title" data-ps-table-title></h3>
                <span data-ps-personnel-help hidden>${planRuleHelp("ps-fulfillment-purchase-help")}</span>
                ${planCategoryMarkup("purchase", true)}
              </div>
              ${fulfillmentPeriodMarkup("purchase", "采购单统计周期")}
              <div class="ps-period-actions" data-ps-personnel-period hidden>
                <div class="period-picker">
                  <div class="period-segment ps-mode" role="group" aria-label="统计粒度">${shippingPeriods.map(([mode, label]) => `<button type="button" data-ps-mode="${mode}">${label}</button>`).join("")}</div>
                  <div class="period-picker ps-date-control" data-ps-date-control></div>
                  ${planPeriodCalendarButton("personnel", "ps-calendar-range")}
                </div>
                <div class="ps-period-actions ps-shipping-import-actions" data-ps-shipping-import-actions hidden>
                  <button type="button" class="btn small" data-ps-shipping-import>导入数据</button>
                  <button type="button" class="link" data-ui-import-history="${h(shippingMonthlyImportModule)}" aria-haspopup="dialog">导入记录</button>
                </div>
              </div>
            </header>
            <div class="ps-personnel-body">
              <div data-ps-table></div>
            </div>
          </section>
          <section class="ps-personnel" id="ps-fulfillment-delivery-panel" aria-labelledby="ps-fulfillment-delivery-title" hidden>
            <header class="ps-personnel-head">
              <div class="ps-personnel-title ps-delivery-title">
                <h3 id="ps-fulfillment-delivery-title">交付及时率</h3>
                ${planRuleHelp("ps-fulfillment-delivery-help")}
                <div class="period-segment ps-mode" role="group" aria-label="交付机型">${fulfillmentMachineTypes.map(([type, label]) =>
                  `<button type="button" data-ps-delivery-type="${type}">${label}</button>`).join("")}</div>
                ${planCategoryMarkup("delivery")}
              </div>
              ${fulfillmentPeriodMarkup("delivery", "交付及时率统计周期")}
            </header>
            <div class="ps-personnel-body">
              <div data-ps-table></div>
            </div>

          </section>
        </div>`;
    }
    renderDepartment();
  }

  navigation.addEventListener("click", (event) => {
    const department = event.target.closest("[data-ps-dept]")?.dataset.psDept;
    if (!department || department === state.department) return;
    turnoverPicker?.close();
    state.department = department;
    renderDepartment();
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  const planCategoryRenders = {
    risk: renderPlanRisk, stagnant: renderPlanStagnant, refurbishment: renderActiveRefurbishment,
    purchase: renderFulfillmentPurchase, delivery: renderFulfillmentDelivery
  };


  board.addEventListener("change", (event) => {
    const option = event.target.closest("#ps-score-column-picker [data-pb-score-column-choice]");
    if (option) {
      const department = state.department;
      setPersonnelScoreColumn(option, departmentScoreVisibleColumns[department], departmentScoreStoragePrefix + department);
      const table = board.querySelector("#ps-department-score [data-pb-score-table] table");
      updatePersonnelScoreTable(table, renderDepartmentScoreTable(procurementScoreColumns(activeDepartmentScorePeriod())));
      return;
    }
    const input = event.target.closest("[data-ps-score-period] [data-pb-score-month]");
    if (!input) return;
    const month = input.value;
    if (!month || month < input.min || month > input.max) {
      input.value = activeDepartmentScorePeriod().start.slice(0, 7);
      return;
    }
    departmentScoreMonths[state.department] = month;
    renderDepartmentScore();
  });

  board.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const key = button.dataset;
    if (key.psScoreDetail) {
      showDepartmentScoreDetail(key.psScoreDetail);
    } else if (key.psDepartmentManagementTab) {
      const { department } = state;
      const tab = key.psDepartmentManagementTab;
      if (!Object.hasOwn(departmentManagementTabs, department) || tab === departmentManagementTabs[department]) return;
      calendar?.close(false);
      departmentManagementTabs[department] = tab;
      syncDepartmentManagementTabs();
      if (department === "shipping") renderStats();
      schedulePlanModuleSync();
    } else if (key.psCategory) {
      const scope = button.closest("[data-ps-category-group]").dataset.psCategoryGroup;
      const selectionKey = planCategoryScope(scope);
      if (planCategorySelections[selectionKey] === key.psCategory) return;
      planCategorySelections[selectionKey] = key.psCategory;
      planCategoryRenders[scope]();
      schedulePlanModuleSync();
    } else if (button.hasAttribute("data-ps-module-jump")) {
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      const header = button.closest(".ps-header");
      const stickyTop = parseFloat(getComputedStyle(header).top);
      const top = window.scrollY + panel.getBoundingClientRect().top - stickyTop - header.offsetHeight - 8;
      window.scrollTo({ top, behavior: "instant" });
      schedulePlanModuleSync();
    } else if (key.psRefurbishmentTab) {
      selectRefurbishmentTab(button);
    } else if (key.psRefurbishmentCycleMode) {
      if (key.psRefurbishmentCycleMode === refurbishmentCycleFilters.mode) return;
      refurbishmentCycleFilters.mode = key.psRefurbishmentCycleMode;
      renderRefurbishmentCycle();
    } else if (key.psFulfillmentMode) {
      const scope = button.closest("[data-ps-fulfillment-period]").dataset.psFulfillmentPeriod;
      const filters = fulfillmentPeriods[scope];
      if (key.psFulfillmentMode === filters.mode) return;
      filters.mode = key.psFulfillmentMode;
      const range = filters.ranges?.[filters.mode];
      if (range) filters.anchor = range.end;
      applyFulfillmentPeriod(scope);
    } else if (key.psDeliveryType && key.psDeliveryType !== fulfillmentDeliveryType) {
      fulfillmentDeliveryType = key.psDeliveryType;
      renderFulfillmentDelivery();
      schedulePlanModuleSync();
    } else if (key.psMode || key.psRefurbishmentMode) {
      const mode = key.psRefurbishmentMode || key.psMode;
      const filters = key.psRefurbishmentMode ? refurbishmentFilters : personnelPeriods[state.department];
      if (!filters || button.hidden || mode === filters.mode) return;
      filters.mode = mode;
      const range = filters.ranges[mode];
      if (range) filters.anchor = range.end;
      if (key.psRefurbishmentMode) renderActiveRefurbishment();
      else applyPersonnelPeriod(filters);
    } else if (key.psTurnoverMode) {
      if (key.psTurnoverMode !== turnoverState.mode) {
        turnoverState.mode = key.psTurnoverMode;
        renderTurnover();
      }
      openTurnoverPicker(button, turnoverState);
    } else if (key.psTurnoverSeason && key.psTurnoverSeason !== turnoverState.season) {
      turnoverState.season = key.psTurnoverSeason;
      renderTurnover();
    } else if (key.psRiskMode && key.psRiskMode !== planRiskFilters.mode) {
      planRiskFilters.mode = key.psRiskMode;
      renderPlanRisk();
    } else if (key.psRiskSeason && key.psRiskSeason !== planRiskFilters.season) {
      planRiskFilters.season = key.psRiskSeason;
      renderPlanRisk();
    } else if (planRiskSortFields.has(key.rpSort) && button.closest("[data-ps-risk-results]")) {
      const result = button.closest("[data-ps-risk-results]");
      Mn(planRiskSort, key.rpSort, defaultPlanRiskSort);
      renderPlanRisk();
      result.querySelector(`[data-rp-sort="${CSS.escape(key.rpSort)}"]`)?.focus({ preventScroll: true });
    } else if (button.hasAttribute("data-ps-risk-import")) {
      openPlanRiskImport();
    } else if (button.hasAttribute("data-ps-shipping-import") && state.department === "shipping") {
      openShippingImport();
    } else if (key.psStagnantSeason && key.psStagnantSeason !== stagnantSeason) {
      stagnantSeason = key.psStagnantSeason;
      renderPlanStagnant();
    } else if (button.hasAttribute("data-ps-stagnant-all")) {
      showPlanStagnantList();
    } else if (button.hasAttribute("data-ps-stagnant-detail")) {
      K("跳转现有产品库存详情页");
    } else if (stagnantSortFields.has(key.rpSort) && button.closest("[data-ps-stagnant-table]")) {
      Mn(stagnantSort, key.rpSort, defaultStagnantSort);
      renderPlanStagnant();
      board.querySelector(`[data-ps-stagnant-table] [data-rp-sort="${key.rpSort}"]`)?.focus({ preventScroll: true });
    } else if (button.hasAttribute("data-ps-calendar")) {
      if (button.hidden) return;
      if (key.psCalendar === "purchase") {
        openPlanPeriodCalendar(button, fulfillmentPeriods.purchase, () => applyFulfillmentPeriod("purchase"));
        return;
      }
      const refurbishment = key.psCalendar === "refurbishment";
      const filters = refurbishment ? refurbishmentFilters : personnelPeriods[state.department];
      if (filters) openPlanPeriodCalendar(button, filters, refurbishment ? renderActiveRefurbishment : applyPersonnelPeriod);
    } else if (button.hasAttribute("data-ps-rules")) {
      showRules(getReport());
    } else if (key.psPurchaseCode) {
      showPlanPurchaseDetails(key.psPurchaseCode);
    } else if (key.psOrderMetric) {
      showPlanOrderDetails(button);
    }
  });

  board.addEventListener("change", (event) => {
    const select = event.target;
    const riskPeriod = select.closest("[data-ps-risk-period]");
    if (riskPeriod) {
      planRiskFilters.anchor = dropdownAnchor(riskPeriod, planRiskFilters.mode, planRiskFilters.anchor);
      renderPlanRisk();
      return;
    }
    const refurbishmentPeriod = select.closest("[data-ps-refurbishment-period]");
    if (refurbishmentPeriod) {
      refurbishmentFilters.anchor = dropdownAnchor(refurbishmentPeriod, refurbishmentFilters.mode, refurbishmentFilters.anchor);
      renderActiveRefurbishment();
      return;
    }
    const cyclePeriod = select.closest("[data-ps-refurbishment-cycle-period]");
    if (cyclePeriod) {
      refurbishmentCycleFilters.anchor = dropdownAnchor(cyclePeriod, refurbishmentCycleFilters.mode, refurbishmentCycleFilters.anchor);
      renderRefurbishmentCycle();
      return;
    }
    const fulfillmentDate = select.closest("[data-ps-fulfillment-date]");
    if (fulfillmentDate) {
      const scope = fulfillmentDate.closest("[data-ps-fulfillment-period]").dataset.psFulfillmentPeriod;
      const filters = fulfillmentPeriods[scope];
      const focused = document.activeElement === select;
      const activeSelector = select.hasAttribute("data-ps-year") ? "[data-ps-year]" : "[data-ps-period]";
      filters.anchor = dropdownAnchor(fulfillmentDate, filters.mode, filters.anchor);
      applyFulfillmentPeriod(scope);
      if (focused) fulfillmentDate.querySelector(activeSelector)?.focus({ preventScroll: true });
      return;
    }
    const field = select.closest("[data-ps-date-control]");
    const filters = personnelPeriods[state.department];
    if (!field || !filters) return;
    filters.anchor = dropdownAnchor(field, filters.mode, filters.anchor);
    const activeSelector = select.hasAttribute("data-ps-year") ? "[data-ps-year]" : "[data-ps-period]";
    const focused = document.activeElement === select;
    applyPersonnelPeriod(filters);
    if (focused) field.querySelector(activeSelector)?.focus({ preventScroll: true });
  });

  window.addEventListener("storage", (event) => {
    if (!board.hidden && state.department === "shipping" &&
        (event.key === shippingMonthlyStoreKey || event.key === shippingDailyStoreKey || event.key === null)) {
      renderStats();
    }
    if (!board.hidden && (event.key === planRiskStoreKey || event.key === null)) renderPlanRisk();
  });
  window.addEventListener("business-rules-updated", refreshPlanStagnant);

  function handleTabKey(event) {
    const tab = event.target.closest?.("[data-ps-dept], [data-ps-refurbishment-tab], [data-ps-department-management-tab]");
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...tab.parentElement.querySelectorAll('[role="tab"]:not([hidden])')];
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (tabs.indexOf(tab) + direction + tabs.length) % tabs.length;
    const next = tabs[nextIndex];
    next.click();
    next.focus({ preventScroll: true });
  }
  navigation.addEventListener("keydown", handleTabKey);
  board.addEventListener("keydown", handleTabKey);

  function planningHeaderBottom() {
    return board.querySelector(".ps-header").getBoundingClientRect().bottom;
  }

  let moduleSyncFrame = 0;
  function schedulePlanModuleSync() {
    if (moduleSyncFrame || board.hidden || !departmentModules[state.department]) return;
    moduleSyncFrame = requestAnimationFrame(() => {
      moduleSyncFrame = 0;
      if (board.hidden || !departmentModules[state.department]) return;
      const jumps = board.querySelectorAll("[data-ps-module-jump]");
      const activationLine = planningHeaderBottom() + 16;
      let current = jumps[0];
      for (const jump of jumps) {
        const panel = document.getElementById(jump.getAttribute("aria-controls"));
        if (panel.getBoundingClientRect().top > activationLine) break;
        current = jump;
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.scrollingElement.scrollHeight - 2) {
        current = jumps[jumps.length - 1];
      }
      const previous = board.querySelector('[data-ps-module-jump][aria-current="location"]');
      if (current === previous) return;
      previous?.removeAttribute("aria-current");
      current.setAttribute("aria-current", "location");
    });
  }
  window.addEventListener("scroll", schedulePlanModuleSync, { passive: true });

  let presentationMode = false;
  let fullscreenPosition = null;
  function syncNavigationOffset() {
    if (!navigation.hidden) {
      const headerHeight = b(".head.portal-header").offsetHeight;
      navigation.style.setProperty("--pb-nav-sticky-top", `${headerHeight}px`);
      const bottomGap = parseFloat(getComputedStyle(navigation).marginBottom);
      board.style.scrollMarginTop = `${headerHeight + navigation.offsetHeight + bottomGap}px`;
      const navigationTop = parseFloat(getComputedStyle(navigation).top);
      board.style.setProperty("--ps-module-header-top", `${navigationTop + navigation.offsetHeight}px`);
      schedulePlanModuleSync();
    }
  }

  function syncFullscreenButton() {
    const active = presentationMode || Boolean(document.fullscreenElement);
    fullscreenButton.setAttribute("aria-pressed", String(active));
    fullscreenButton.setAttribute("aria-label", active ? "退出全屏展示" : "全屏展示看板");
    fullscreenButton.querySelector(".navigation-action-label").textContent = active ? "退出全屏" : "全屏展示";
    fullscreenButton.querySelector("path").setAttribute("d",
      active ? "M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5" : "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5");
    syncNavigationOffset();
  }

  function finishFullscreen() {
    const position = fullscreenPosition;
    fullscreenPosition = null;
    if (presentationMode) {
      presentationMode = false;
      document.documentElement.classList.remove("dashboard-fullscreen");
    }
    syncFullscreenButton();
    if (position && !board.hidden && state.department === position.department) {
      requestAnimationFrame(() => {
        if (!board.hidden && !fullscreenPosition && state.department === position.department) {
          window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
        }
      });
    }
  }

  fullscreenButton.addEventListener("click", async () => {
    if (presentationMode) {
      finishFullscreen();
      return;
    }
    fullscreenButton.disabled = true;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const position = { x: window.scrollX, y: window.scrollY, department: state.department };
      fullscreenPosition = position;
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        if (fullscreenPosition === position && !board.hidden) {
          presentationMode = true;
          document.documentElement.classList.add("dashboard-fullscreen");
          syncFullscreenButton();
        }
      }
      if (board.hidden && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      K("全屏切换失败，请重试");
    } finally {
      fullscreenButton.disabled = false;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && !presentationMode && fullscreenPosition) finishFullscreen();
    else syncFullscreenButton();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && presentationMode && !calendar && b("#overlay").hidden) {
      event.preventDefault();
      finishFullscreen();
    }
  }, true);
  const navigationResize = new ResizeObserver(syncNavigationOffset);
  navigationResize.observe(b(".head.portal-header"));
  navigationResize.observe(navigation);

  let previous;
  function selectMenu(current) {
    for (const tab of La) {
      tab.classList.toggle("active", tab === current);
      if (tab === current) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
  }
  function showBoard(from = "") {
    if (!board.hidden) return;
    if (Xi) MT();
    if (!b("#overlay").hidden) _e();
    previous = { view: N.view, tab: La.find((tab) => tab.getAttribute("aria-current") === "page"), hash: from,
      scroll: window.scrollY, title: document.title };
    N.view = "plan-shipping";
    lI();
    Jg.dataset.planShippingOpen = "";
    navigation.hidden = false;
    board.hidden = false;
    selectMenu(menu);
    document.title = "供应链中心看板";
    renderBoard();
    syncFullscreenButton();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function leaveBoard() {
    if (board.hidden) return null;
    if (b("#dialogbody .ps-drawer")) _e();
    board.querySelector("#ps-score-column-picker:popover-open")?.hidePopover();
    calendar?.close(false);
    turnoverPicker?.close();
    navigation.hidden = true;
    board.hidden = true;
    const exitNativeFullscreen = fullscreenPosition && document.fullscreenElement;
    fullscreenPosition = null;
    if (presentationMode) finishFullscreen();
    if (exitNativeFullscreen) document.exitFullscreen().catch(() => {});
    delete Jg.dataset.planShippingOpen;
    N.view = previous.view;
    selectMenu(previous.tab);
    lI();
    document.title = previous.title;
    return previous;
  }

  const restoreRoute = qT;
  qT = function (hash, refresh) {
    if (hash === route) return showBoard(history.state?.planShippingFrom || (N.view === "procurement" ? "#procurement" : ""));
    const restore = leaveBoard();
    if (restore?.hash === hash) {
      window.scrollTo({ top: restore.scroll, behavior: "instant" });
      return;
    }
    return restoreRoute(hash, refresh);
  };
  menu.onclick = () => {
    const from = location.hash || e5[Z4];
    if (from !== route) history.pushState({ planShippingFrom: from }, "", route);
    Uo(true);
    showBoard(from);
  };
  function syncHistory() {
    if (location.hash === route) qT(route, false);
    else if (!board.hidden && !Tm.has(location.hash)) qT(location.hash || e5[Z4], false);
  }
  window.addEventListener("popstate", syncHistory);
  window.addEventListener("hashchange", syncHistory);
  return function openProcurementFromMenu() {
    const hash = !board.hidden && previous.view === "procurement" && previous.hash.startsWith("#pb-")
      ? previous.hash : "#procurement";
    if (location.hash !== hash) history.pushState(null, "", hash);
    Uo(true);
    if (board.hidden && N.view === "procurement" && !Ei.hidden) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      qT(hash, false);
    }
  };
}
