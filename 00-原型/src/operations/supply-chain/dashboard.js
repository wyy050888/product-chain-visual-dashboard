function installPlanShippingDashboard() {
  const route = "#plan-shipping";
  const firstDate = "2025-01-01";
  const cutoff = Mt();
  const menu = b("#plan-shipping-menu");
  const departments = { management: "计划管理部", fulfillment: "订单管理部", shipping: "发货部" };
  const departmentModules = {
    management: [
      ["ps-department-management", "部门管理"],
      ["ps-turnover-panel", "库存周转率"], ["ps-risk-panel", planRiskModuleLabel],
      ["ps-stagnant-panel", "呆滞产品"], ["ps-refurbishment-panel", "翻新机统计"]
    ],
    fulfillment: [
      ["ps-department-management", "部门管理"],
      ["ps-personnel-panel", "采购单统计"], ["ps-refurbishment-panel", "翻新机统计"],
      ["ps-fulfillment-delivery-panel", "交付及时率"]
    ]
  };
  const board = document.createElement("section");
  board.id = route.slice(1);
  board.className = "section";
  board.hidden = true;
  board.setAttribute("role", "tabpanel");
  board.setAttribute("aria-labelledby", "ps-tab-management");
  board.setAttribute("data-preserve-terms", "");
  board.setAttribute("data-metric-help-disabled", "");
  const navigation = document.createElement("nav");
  navigation.id = "plan-shipping-navigation";
  navigation.className = "dp-nav";
  navigation.hidden = true;
  navigation.setAttribute("aria-label", "供应链中心部门导航");
  navigation.innerHTML = `<div class="dp-nav-links" role="tablist" aria-label="部门">${Object.entries(departments).map(([key, label]) =>
    `<button type="button" id="ps-tab-${key}" data-ps-dept="${key}" role="tab" aria-controls="${board.id}">${label}</button>`).join("")}</div>
    <div class="dp-nav-actions"></div>`;
  const fullscreenButton = b("#dashboard-fullscreen").cloneNode(true);
  fullscreenButton.id = "ps-dashboard-fullscreen";
  navigation.querySelector(".dp-nav-actions").append(fullscreenButton);
  Jg.append(navigation, board);

  const periods = [["week", "周"], ["month", "月"], ["quarter", "季"], ["year", "年"]];
  const shippingPeriods = [["day", "日"], ...periods];
  const state = { department: "management" };
  const departmentManagementTabs = { management: "score", shipping: "score" };

  const departmentScoreMonths = Object.fromEntries(Object.keys(departments).map(department => [department, ""]));
  const departmentScorePickerId = "ps-score-column-picker";
  const departmentScoreStoragePrefix = "supply-chain-score-visible-columns-v1:";
  const departmentScoreVisibleColumns = Object.fromEntries(Object.keys(departments).map(department =>
    [department, readPersonnelScoreColumns(departmentScoreStoragePrefix + department)]));
  const planCategories = ["all", ...ce.chains];
  const planCategorySelections = {
    risk: "all", stagnant: "all", management: "all", fulfillment: "all", purchase: "all", delivery: "all"
  };
  const planCategoryScope = (scope) => scope === "refurbishment" ? state.department : scope;

  function planProductCategory({ chain }) {
    return typeof chain === "number" ? ce.chainByIndex[chain] : ce.normalizeChain(chain);
  }

  function planCategoryMatches(scope, product) {
    const selected = planCategorySelections[planCategoryScope(scope)];
    return selected === "all" || planProductCategory(product) === selected;
  }

  function planCategoryMarkup(scope, hidden = false) {
    return `<div class="pb-risk-facet-group pb-risk-chain-group pb-risk-filter-divider" role="group"
      aria-label="类目筛选" data-ps-category-group="${scope}"${hidden ? " hidden" : ""}>
      ${planCategories.map((value) => `<button type="button" data-ps-category="${h(value)}" aria-pressed="${value === "all"}">
        <span>${h(value === "all" ? "全部" : value)}</span><b>0</b></button>`).join("")}
    </div>`;
  }

  function filterPlanCategory(scope, rows, productFor = (row) => row.product) {
    const selected = planCategorySelections[planCategoryScope(scope)];
    const counts = Object.fromEntries(planCategories.map((category) => [category, 0]));
    counts.all = rows.length;
    const matching = [];
    for (const row of rows) {
      const category = planProductCategory(productFor(row));
      if (category) counts[category]++;
      if (selected === "all" || category === selected) matching.push(row);
    }
    const controls = board.querySelector(`[data-ps-category-group="${scope}"]`);
    for (const button of controls.querySelectorAll("[data-ps-category]")) {
      const value = button.dataset.psCategory;
      button.setAttribute("aria-pressed", String(value === selected));
      button.querySelector("b").textContent = qty.format(counts[value]);
    }
    return matching;
  }

  const personnelPeriods = {
    management: { mode: "month", anchor: cutoff, ranges: {} },
    shipping: { mode: "month", anchor: cutoff, ranges: {} }
  };
  const fulfillmentPeriods = {
    purchase: { mode: "month", anchor: cutoff, ranges: {} },
    delivery: { mode: "month", anchor: cutoff }
  };
  let fulfillmentDeliveryType = "all";
  const count = (field, label, unit, rule, source, options = {}) => ({ field, label, unit, rule, source, ...options });
  const rate = (field, label, denominator, rule, source, options) => count(field, label, "%", rule, source, { denominator, ...options });
  const people = (prefix, roster) => roster.map(([name, role], index) => ({ id: prefix + (index + 1), name, role }));
  const turnoverRules = [
    ["库存周转率", "期间销售成本 ÷ 期间平均库存金额"],
    ["期间销售成本", "去退后销量 × 渠道供价"],
    ["期间平均库存金额", "【（期初我司可售库存＋期末我司可售库存）÷ 2】× 含税含品牌"]
  ];
  const turnoverFormula = turnoverRules.map(([label, formula]) => `${label}＝${formula}`).join("\n");
  const purchaseOrderRule = "采购单量统计考核期内创建的采购单。";
  const linkedRequisitionRule = "请购单量统计考核期内创建的采购单所关联的请购单。";
  const refurbishmentDeliveryDays = 33;
  const planRuleCards = {
    "ps-turnover-help": {
      title: "库存周转率计算规则",
      intro: `<strong>${h(turnoverRules[0][0])}</strong>＝${h(turnoverRules[0][1])}`,
      details: [...turnoverRules.slice(1),
        ["季度目标", "取库存周转率目标配置中对应年度和季度的目标。"],
        ["年度目标", "取库存周转率目标配置中对应年份的年度目标。各季品共用同一周期目标。"],
        ["偏差", "实际周转率减去对应目标，单位为次。未结束的周期统计至所示截止日期。"]
      ]
    },
    "ps-risk-statistics-help": {
      title: "统计规则",
      intro: `统计<strong>${h(planRiskModuleLabel)}</strong>。`,
      details: [
        ["爆款统计范围", "非C级品、非清仓品、非下市品，且近15天日均净销＞0的产品数据。"],
        ["对外风险预警", "支持手动导入数据。"]
      ]
    },
    "ps-personnel-help": {
      title: "关键指标统计口径",
      intro: "按<strong>当前考核期</strong>汇总人员的采购单和关联请购单。",
      details: [["采购单量", purchaseOrderRule], ["请购单量", linkedRequisitionRule], procurementDocumentFilterRule]
    },
    "ps-fulfillment-purchase-help": {
      title: "采购单统计口径",
      intro: "按<strong>采购单创建时间</strong>汇总采购和交付数据。",
      details: [procurementDocumentFilterRule]
    },
    "ps-fulfillment-delivery-help": {
      title: "交付及时率统计口径",
      intro: "按<strong>当前考核期</strong>汇总有效采购单的交付数据。",
      details: [procurementDocumentFilterRule]
    },
    "ps-refurbishment-help": {
      title: "翻新机统计口径",
      intro: "按<strong>SPU</strong>汇总所选周期的翻新请购和交付情况。",
      details: [
        ["翻新请购单和请购量", "按采购单创建时间筛选翻新采购单，汇总其关联请购单的单数和请购件数。"],
        ["翻新已交付", "汇总关联翻新请购单的已交付件数。"],
        ["翻新未交付", "翻新请购量减去翻新已交付件数。"],
        procurementDocumentFilterRule
      ]
    },
    "ps-refurbishment-purchase-help": {
      title: "翻新采购台账统计口径",
      intro: "按<strong>采购单创建日期</strong>统计。SPU 行汇总旗下 SKU 的翻新采购和交付数据。",
      details: [
        ["翻新采购单", "点击单数可查看当前范围内的翻新采购单。"],
        ["翻新未交付", "翻新采购量减去已交付件数。"],
        procurementDocumentFilterRule
      ]
    },
    "ps-refurbishment-cycle-help": {
      title: "翻新闭环率统计口径",
      intro: "按<strong>考核交付日期</strong>归期，同一 SKU 的不同采购单分别计数。",
      details: [
        ["应交付SKU采购单数", `采购日期加 ${refurbishmentDeliveryDays} 个自然日落在考核期内的有效采购单，按采购单号＋SKU 码计数。`],
        ["已交付SKU采购单数", "上述采购 SKU 单中，在考核交付日当天或之前累计交齐的单数。"],
        ["计算公式", "翻新闭环率＝已交付SKU采购单数 ÷ 应交付SKU采购单数 × 100%"],
        procurementDocumentFilterRule
      ]
    }
  };
  function planRuleHelp(id) {
    const { title, details } = planRuleCards[id];
    const text = details.map(([label, description]) => label + " " + description).join("\n");
    return `<span id="${id}" class="metric-help card-metric-help" role="button" tabindex="0"
      aria-label="查看${h(title)}" data-ps-rule-help data-manual-metric-help data-preserve-terms data-metric-rule="${h(text)}"></span>`;
  }

  const originalMetricTooltip = xG;
  xG = l(function (trigger) {
    const rule = planRuleCards[trigger.id];
    if (!rule) return originalMetricTooltip(trigger);
    se.classList.remove("metric-rule-card");
    se.innerHTML = `<section class="metric-rule-section pb-risk-rule-section pb-risk-rule-tooltip">
      <h4>${h(rule.title)}</h4>
      <p class="pb-risk-rule-intro">${rule.intro}</p>
      <ol class="pb-risk-rule-list">${rule.details.map(([label, description], index) =>
        `<li class="pb-risk-rule-item">
          <span class="pb-risk-rule-index" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>
          <div>
            <strong class="pb-risk-rule-scope">${h(label)}</strong>
            <div class="pb-risk-rule-condition">${h(description)}</div>
          </div>
        </li>`).join("")}</ol>
    </section>`;
  }, "renderPlanMetricTooltip");
  const inventoryTurnover = count("salesCost", "库存周转率", "次", turnoverFormula, "销售与可售库存台账",
    { denominator: "endingInventoryAmount", openingDenominator: "openingInventoryAmount" });
  const endingStock = { field: "inventoryUnits", label: "期末库存数", unit: "件", snapshot: true };
  const planningOrderGroups = [
    ["总计", "", ["purchaseOrders", "总采购单"], ["requisitions", "总请购单"]],
    ["新机", "N", ["newMachinePurchases", "新机采购单"], ["newMachineRequisitions", "新机请购单"]],
    ["翻新机", "R", ["refurbishedPurchases", "翻新机采购单"], ["refurbishedRequisitions", "翻新机请购单"]]
  ].map(([label, machineCode, purchases, requisitions]) => ({
    label, machineCode, purchaseField: purchases[0], requisitionField: requisitions[0],
    metrics: [
      count(...purchases, "单", purchaseOrderRule, "采购样本台账"),
      count(...requisitions, "单", linkedRequisitionRule, "采购下单关联记录")
    ]
  }));
  const planningOrderMachines = planningOrderGroups.filter(({ machineCode }) => machineCode);
  const fulfillmentPurchaseMetrics = [
    count("purchaseOrders", "采购单量", "单", "统计本期接收自计划管理部的采购单数。", "采购下单记录"),
    count("transferOrders", "调货量", "单", "汇总本期调货单数。", "调货单台账")
  ];
  const purchaseSummaryGroups = planningOrderGroups.map(({ machineCode, label }) => ({
    key: machineCode || "all",
    title: machineCode ? label + "交付情况" : "总交付情况"
  }));
  const purchaseSummaryColumns = purchaseSummaryGroups.flatMap(({ key, title }) => [
    ["purchaseCount", "采购单数"],
    ["purchasedUnits", key === "all" ? "采购总量" : "采购量"],
    ["deliveredUnits", key === "all" ? "总已交付" : "已交付"],
    ["undeliveredUnits", key === "all" ? "总未交付" : "未交付"]
  ].map(([field, label]) => ({ group: key, title, field, label, sortKey: key + "-" + field })));
  const defaultPurchaseSummarySort = { key: "all-purchaseCount", direction: "desc" };
  const purchaseSummarySort = { ...defaultPurchaseSummarySort };
  const expandedFulfillmentSpus = new Set();
  const fulfillmentOrderDeliveryMetrics = [
    rate("orderOnTime", "订单交付及时率", "purchaseOrders", "按时交付订单笔数 ÷ 总订单笔数 × 100%。", "订单交付台账"),
    rate("deliveredUnits", "订单交付率", "orderedUnits", "实际交付量 ÷ 计划订单量 × 100%。", "订单交付台账")
  ];
  const repairTimeliness = rate("repairOnTime", "返修机交付及时率", "repairDue",
    "本期按时交付返修机台数 ÷ 应交付返修机台数 × 100%。仅在全部机型下汇总。", "返修交付台账");
  const fulfillmentMachineTypes = [["all", "全部"], ...planningOrderMachines.map(({ machineCode, label }) => [machineCode, label])];
  const deliveryRateFormulas = {
    all: "（新机良品数量＋翻新机考核期内已交付量）÷ 两类机型计划产量合计 × 100%",
    N: "（考核期内已交付量＋期内最新良品库存数）÷ 计划产量 × 100%",
    R: "考核期内已交付量 ÷ 计划产量 × 100%"
  };
  const deliverySummaryColumns = [
    ["skuCount", "SKU数量", "个"],
    ["orderedUnits", "计划产量", "件"],
    ["actualUnits", "实际产量", "件"],
    ["goodUnits", "良品产量", "件", "良品数量=考核期内已交付量＋期内最新良品库存数"],
    ["productionRate", "生产完成率", "%", "实际产量 ÷ 计划产量 × 100%"],
    ["yieldRate", "生产良品率", "%", "良品产量 ÷ 实际产量 × 100%"],
    ["deliveryRate", "交付率", "%"]
  ];
  const defaultDeliverySummarySort = { key: "actualUnits", direction: "desc" };
  const deliverySummarySort = { ...defaultDeliverySummarySort };
  const scopeConfig = {
    management: {
      label: "计划管理部", people: people("plan-", [["原林芳", "计划专员"], ["闻燃", "计划专员"], ["张茜", "计划专员"]]),
      metrics: planningOrderGroups.flatMap((group) => group.metrics)
    },
    fulfillment: {
      label: "订单管理部", people: people("order-", [
        ["马红岩", "订单管理主管"],
        ["于涵", "订单专员"],
        ["张梦华", "订单专员"],
        ["尹永富", "订单专员"],
        ["申笑睿", "订单专员"]
      ]),
      metrics: [...fulfillmentPurchaseMetrics, ...fulfillmentOrderDeliveryMetrics, repairTimeliness]
    },
    shipping: {
      label: "发货部", people: people("ship-", [
        ["王鹏远", "发货主管"],
        ["李清磊", "巡查预警专员"],
        ["徐春艳", "物流专员"],
        ["童晶晶", "订单专员"],
        ["王利闪", "物流专员"],
        ["李婷婷", "订单专员"],
        ["张玉苍", "订单专员"],
        ["黄雪丽", "库存专员"],
        ["王月乔", "订单专员"],
        ["刘凤", "库存专员"],
        ["刘青青", "订单专员"],
        ["刘珍", "订单专员"],
        ["时瑾", "库存专员"]
      ]),
      metrics: [
        rate("auditOnTime", "审单及时率", "auditDue", "归属业务日 18:00 前及时审核订单数 ÷ 应审核订单数 × 100%。18:00 起收到的订单计入次日。", "聚水潭订单审核记录", { collection: "automatic" }),
        rate("dispatchOnTime", "发货及时率", "dispatchDue", "归属业务日 18:00 前实际发货数 ÷ 应发货数 × 100%。订单按 18:00 切日。", "聚水潭发货记录", { collection: "automatic" }),
        rate("dispatchAccurate", "发货准确率", "dispatchTotal", "准确发货数 ÷ 总发货数 × 100%。", "人工导入", { collection: "manual" }),
        rate("pickupOnTime", "揽收及时率", "pickupDue", "按时实际揽收数 ÷ 应揽收数 × 100%。", "人工导入", { collection: "manual" }),
        rate("transferOnTime", "调货及时率（京仓）", "transferDue", "按时安排调货入仓单数 ÷ 应安排调货入仓单数 × 100%。", "人工导入", { collection: "manual" }),
        rate("inboundOnTime", "入库及时率（云仓）", "inboundDue", "按时入库单数 ÷ 应入库单数 × 100%。", "聚水潭入库记录与人工导入的应入库量", { collection: "mixed" }),
        rate("lockedUnits", "渠道云仓库存锁定完成率", "lockDueUnits", "实际锁定台数 ÷ 应锁定台数 × 100%。", "聚水潭云仓入库与库存分配记录", { collection: "automatic" })
      ]
    }
  };
  for (const { label, people: roster } of Object.values(scopeConfig)) {
    supplyChainTaskPeople.push(...roster.map(({ name }) => ({ name, department: label })));
  }
  const planningOrderOwners = new Map(scopeConfig.management.people.map(({ id, name }) => [id, name]));
  const shippingImportMetrics = scopeConfig.shipping.metrics.filter(({ collection }) => collection !== "automatic");
  const shippingImportFields = ["指标", "分子", "分母"];
  const shippingDailyHeaders = ["日期", ...shippingDailyColumns.map(([label]) => label)];
  const shippingMonthlyStoreKey = "plan-shipping-monthly-metrics-v1";
  const shippingDailyStoreKey = "plan-shipping-daily-metrics-v1";
  const shippingImportTemplate = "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";
  const retiredShippingMetrics = { linkOnTime: "链接匹配及时率", linkAccurate: "链接匹配准确率" };
  const refurbishmentFilters = { mode: "month", anchor: cutoff, ranges: {} };
  const refurbishmentCycleFilters = { mode: "month", anchor: cutoff };
  const planDataClock = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "medium", hourCycle: "h23"
  });
  const refurbishmentOrderGroup = planningOrderGroups.find(({ machineCode }) => machineCode === "R");
  const refurbishmentDeliveryQuantities = [
    ["deliveredUnits", "翻新已交付"],
    ["undeliveredUnits", "翻新未交付"]
  ];
  const refurbishmentRequisitionQuantities = [["requestedUnits", "翻新请购量"], ...refurbishmentDeliveryQuantities];
  const refurbishmentPurchaseQuantities = [["purchasedUnits", "翻新采购量"], ...refurbishmentDeliveryQuantities];
  const expandedRefurbishmentSpus = new Set();
  const products = [
    ["SPU-CW-A964", "创维直流落地扇 A964", 78, "夏季品", "环境", "产品样品图片/sample-fan.png"],
    ["SPU-CW-A830", "创维取暖器 A830", 123, "冬季品", "环境", "产品样品图片/sample-heater.png"],
    ["SPU-KJ-KXCQ57", "康佳家用吸尘器 KXCQ57", 146, "四季品", "清洁", "assets/spu-images/spu-01.png"],
    ["SPU-KJ-KDYD108", "康佳手持挂烫机 KDYD108", 88, "四季品", "个护&健康", "assets/spu-images/spu-05.png"],
    ["SPU-MD-CS5025", "美的电炒锅 MY-CS5025", 104, "四季品", "厨电", "assets/spu-images/spu-37.png"],
    ["SPU-KJ-0801S", "康佳破壁豆浆机 0801S", 129, "四季品", "厨电", "assets/spu-images/spu-43.png"],
    ["SPU-HR-HYY", "海尔润眼雾化仪 HYY", 91, "四季品", "个护&健康", "assets/spu-images/spu-06.png"],
    ["SPU-KDD-FSJ02", "康豆豆辅食机 KDD-FSJ02", 116, "四季品", "厨电", "assets/spu-images/spu-37.png"]
  ].map(([code, label, cost, season, chain, image], index) => ({
    code, label, season, chain, image, index,
    channelSupplyPrice: cost,
    inventoryUnitPrice: cost,
    planner: scopeConfig.management.people[index % scopeConfig.management.people.length].id,
    fulfiller: scopeConfig.fulfillment.people[index % scopeConfig.fulfillment.people.length].id
  }));
  const dayNumber = (date) => Date.parse(date + "T00:00:00Z") / 86400000;
  const minimum = (left, right) => left < right ? left : right;
  const shortDate = (date) => date.slice(2).replaceAll("-", "/");
  const qty = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const metricNumber = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const isMonthBasedPeriod = (mode) => ["month", "quarter", "year"].includes(mode);

  function planningFacts(date, product) {
    const day = dayNumber(date);
    const seed = day * 13 + product.index * 19;
    // The sample order counts and their linked requisitions are grouped by purchase creation date.
    const purchaseOrders = seed % 4;
    const refurbishedPurchases = seed % 5 < 2 ? Math.min(purchaseOrders, 1) : 0;
    const newMachinePurchases = purchaseOrders - refurbishedPurchases;
    const newMachineRequisitions = newMachinePurchases ? newMachinePurchases + seed % 3 : 0;
    const refurbishedRequisitions = refurbishedPurchases ? refurbishedPurchases + Number(seed % 7 < 2) : 0;
    const orderedUnits = purchaseOrders * (120 + seed % 91);
    const repairDue = seed % 8 < 2 ? 3 + seed % 7 : 0;
    const repairDelivered = Math.max(0, repairDue - (repairDue && seed % 4 === 0 ? 1 : 0));
    const netSalesUnits = 24 + seed % 65;
    const inventoryUnits = 580 + seed % 420;
    const openingSeed = date === firstDate ? seed : seed - 13;
    const openingInventoryUnits = 580 + openingSeed % 420;
    return {
      date, product, inventoryUnits,
      // The prototype generates a daily new-machine good-inventory snapshot for each SPU.
      newMachineGoodStock: seed % 61,
      salesCost: netSalesUnits * product.channelSupplyPrice,
      openingInventoryAmount: openingInventoryUnits * product.inventoryUnitPrice,
      endingInventoryAmount: inventoryUnits * product.inventoryUnitPrice,
      requisitions: newMachineRequisitions + refurbishedRequisitions,
      purchaseOrders,
      newMachineRequisitions,
      newMachinePurchases,
      refurbishedRequisitions,
      refurbishedPurchases,
      orderOnTime: Math.max(0, purchaseOrders - (seed % 11 < 2 ? 1 : 0)),
      orderedUnits,
      deliveredUnits: Math.round(orderedUnits * (0.91 + (seed % 10) / 100)),
      transferOrders: seed % 7 < 2 ? 1 + seed % 2 : 0,
      repairDue,
      repairOnTime: Math.max(0, repairDelivered - (repairDelivered && seed % 5 === 0 ? 1 : 0))
    };
  }

  function planningOrderFacts(date, product) {
    const fact = planningFacts(date, product);
    const owner = planningOrderOwners.get(product.planner);
    const ordersByMachine = { all: [] };
    const counts = {};
    for (const group of planningOrderMachines) {
      const orders = countedPlanPurchaseDocuments(fact, group, owner);
      ordersByMachine[group.machineCode] = orders;
      ordersByMachine.all.push(...orders);
      counts[group.purchaseField] = orders.length;
      counts[group.requisitionField] = orders.reduce((sum, order) => sum + order.linkedRequisitions.length, 0);
    }
    const orders = ordersByMachine.all;
    return {
      ...fact, ...counts, ordersByMachine,
      purchaseOrders: orders.length,
      requisitions: counts.newMachineRequisitions + counts.refurbishedRequisitions,
      orderedUnits: Di(orders, "purchasedUnits"),
      deliveredUnits: Di(orders, "deliveredUnits"),
      orderOnTime: orders.reduce((sum, order) => sum + Number(order.onTime), 0)
    };
  }

  function shippingBatches(date, index) {
    const seed = dayNumber(date) * 7 + index * 31;
    return [10, 19].map((receivedHour) => {
      const auditDue = receivedHour < 18 ? 90 + seed % 230 : 16 + seed % 57;
      const dispatchDue = auditDue - seed % 8;
      return {
        businessDate: receivedHour < 18 ? date : q(date, 1),
        auditDue, dispatchDue,
        auditOnTime: auditDue - Math.floor(auditDue * (2 + (seed + index * 3) % 18) / 200),
        dispatchOnTime: dispatchDue - Math.floor(dispatchDue * (3 + (seed + index * 5) % 23) / 200)
      };
    });
  }

  // The department-level demonstration batches are independent of the personnel roster.
  const shippingSampleBatchIndexes = [0, 1, 2, 3, 4];
  const shippingFactsForDay = date => shippingSampleBatchIndexes.map(index => shippingFacts(date, index));
  let shippingSampleUpdatedAt;
  function shippingFacts(date, index) {
    // The automatic metrics share one locally generated demonstration batch.
    shippingSampleUpdatedAt ??= new Date();
    const batches = [...shippingBatches(q(date, -1), index), ...shippingBatches(date, index)]
      .filter((batch) => batch.businessDate === date);
    const seed = dayNumber(date) * 11 + index * 29;
    const dispatchDue = Di(batches, "dispatchDue");
    const dispatchOnTime = Di(batches, "dispatchOnTime");
    const inboundOnTime = 4 + seed % 10 - seed % 3;
    const lockDueUnits = inboundOnTime * (26 + seed % 80);
    return {
      date, auditDue: Di(batches, "auditDue"), auditOnTime: Di(batches, "auditOnTime"),
      dispatchDue, dispatchOnTime, inboundOnTime, lockDueUnits,
      lockedUnits: lockDueUnits - Math.round(lockDueUnits * (seed % 9) / 100)
    };
  }

  function weekMonday(date) {
    return q(date, -((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7));
  }

  function periodBounds(mode, anchor, range) {
    if (range) return { ...range, cutoff: range.end };
    if (mode === "day") return { start: anchor, end: anchor, cutoff: anchor };
    if (mode === "week") {
      const monday = weekMonday(anchor);
      const sunday = q(monday, 6);
      return { start: monday < firstDate ? firstDate : monday, end: sunday, cutoff: minimum(sunday, cutoff) };
    }
    const month = Number(anchor.slice(5, 7));
    const value = mode === "quarter" ? Math.ceil(month / 3) : month;
    const bounds = T({ mode, year: Number(anchor.slice(0, 4)), value });
    return { ...bounds, cutoff: minimum(bounds.end, cutoff) };
  }

  let report;
  function getReport(filters = personnelPeriods[state.department] ?? fulfillmentPeriods.purchase) {
    const key = state.department;
    const shipping = key === "shipping";
    const { mode, anchor, ranges } = filters;
    const bounds = periodBounds(mode, anchor, ranges?.[mode]);
    const cacheKey = [key, mode, bounds.start, bounds.cutoff].join("|");
    if (report?.cacheKey === cacheKey) return report;
    const config = scopeConfig[key];
    const byPerson = new Map(shipping ? [] : config.people.map((person) => [person.id, []]));
    const shippingRecords = [];
    for (let date = bounds.start; date <= bounds.cutoff; date = q(date, 1)) {
      if (shipping) {
        shippingRecords.push(...shippingFactsForDay(date));
      } else {
        for (const product of products) {
          const id = key === "management" ? product.planner : product.fulfiller;
          byPerson.get(id).push(planningOrderFacts(date, product));
        }
      }
    }
    return report = { key, cacheKey, bounds, config, byPerson, shippingRecords, monthly: !shipping || isMonthBasedPeriod(mode) };
  }

  function summarize(rows, metrics) {
    const totals = {};
    const snapshots = {};
    const openings = {};
    const days = new Set();
    const lastDate = rows.reduce((latest, row) => row.date > latest ? row.date : latest, "");
    const fields = [...new Set(metrics.flatMap((metric) => [metric.field, metric.denominator]).filter(Boolean))];
    const openingFields = [...new Set(metrics.map((metric) => metric.openingDenominator).filter(Boolean))];
    const openingDate = openingFields.length
      ? rows.reduce((earliest, row) => !earliest || row.date < earliest ? row.date : earliest, "")
      : "";
    for (const row of rows) {
      days.add(row.date);
      for (const field of fields) {
        totals[field] = (totals[field] || 0) + row[field];
        if (row.date === lastDate) snapshots[field] = (snapshots[field] || 0) + row[field];
      }
      if (row.date === openingDate) {
        for (const field of openingFields) openings[field] = (openings[field] ?? 0) + row[field];
      }
    }
    return { totals, snapshots, openings, days: days.size };
  }

  function measure(metric, summary, monthly) {
    if (!summary.days || (metric.monthly && !monthly)) return { value: null };
    const numerator = (metric.snapshot ? summary.snapshots : summary.totals)[metric.field];
    if (!metric.denominator) return { value: numerator };
    const denominator = metric.openingDenominator
      ? (summary.openings[metric.openingDenominator] + summary.snapshots[metric.denominator]) / 2
      : summary.totals[metric.denominator];
    const value = denominator > 0 && Number.isFinite(numerator)
      ? numerator / denominator * (metric.unit === "%" ? 100 : 1) : null;
    return { value, numerator, denominator };
  }

  function metricValue(metric, result, { card = false, showUnit = true } = {}) {
    if (result.value == null) return card ? '<span class="ps-empty-value">-</span>' : "—";
    const text = (metric.denominator ? metricNumber : qty).format(result.value);
    if (!showUnit) return text;
    if (card) return text + `<span class="ps-unit">${metric.unit}</span>`;
    return text + (metric.unit === "%" ? "%" : " " + metric.unit);
  }

  function planUnit(unit) {
    const spacing = unit === "%" ? "" : " ";
    return `${spacing}<span class="ps-value-unit">${h(unit)}</span>`;
  }

  function planQuantity(value, unit, formatter = qty) {
    return Number.isFinite(value) ? formatter.format(value) + planUnit(unit) : "—";
  }

  const turnoverGrains = {
    month: { label: "月", unit: "月份", months: 1, rangeSize: 12 },
    quarter: { label: "季", unit: "季度", months: 3, rangeSize: 4, targetLabel: "季度目标" },
    year: { label: "年", unit: "年份", months: 12, rangeSize: 2, targetLabel: "年度目标" }
  };

