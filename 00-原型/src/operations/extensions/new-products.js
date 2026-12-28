
(() => {
  const newProductSuccessSort = { key: "gsv", direction: "desc" };
  const newProductUpliftSort = { key: "gsv", direction: "desc" };
  const newProductMetrics = window.__PB_MANAGEMENT_RUNTIME__.newProductAssessment.metrics;

  // 新品指标演示台账中的日期分别记录项目任务完成、订单下达、库存形成和请购交付。
  const newProductDetailRows = [
    { id:"np-01", name:"美的电炒锅 MY-CS5025", chain:"厨电", spu:"SPU-MD-CS5025", project:"美的电炒锅首批量产项目", massDate:"2026-10-08", supplier:"华新智造有限公司", buyer:"周铭", image:"assets/reference-images/image124.png",
      shortName: "美的电炒锅", actualLaunch: "2026-10-19", developmentType: "自选",
      successAssessment: { success: true, facts: { gsvCents: 1_286_400_000, profitRate: 19.5, returnRate: 7.5 } },
      salesChannel: "天猫、京东", firstBatchTaskStatus: "延期", firstBatchTaskCompletedAt: "2026-10-10",
      repurchaseOrders: [{ requisitionNo: "DEMO-QG-261106-01", requestedUnits: 1200, status: "已审核",
        channel: "天猫", requestedAt: "2026-11-06 10:25:17", orderedAt: "2026-11-06 11:05:00", requester: "原林芳" }] },
    { id:"np-02", name:"创维直流落地扇 A964", chain:"环境", spu:"SPU-CW-A964", project:"创维直流落地扇新品项目", massDate:"2026-10-11", supplier:"科泰精密科技有限公司", buyer:"陈晨", image:"assets/spu-images/spu-01.png",
      salesChannel: "天猫", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-10-14",
      firstBatch: { requisitionNo: "DEMO-QG-261014-02", status: "待交付", placed: true,
        requestedAt: "2026-10-14", orderedAt: "2026-10-14", deliveries: [] },
      factoryAvailable: 188, factoryAvailableAt: "2026-10-17", ownSellableStock: 0 },
    { id:"np-03", name:"康佳家用吸尘器 KXCQ57", chain:"清洁", spu:"SPU-KJ-KXCQ57", project:"康佳吸尘器降本上新项目", massDate:"2026-10-15", supplier:"盛川电器有限公司", buyer:"刘畅", image:"assets/spu-images/spu-06.png",
      salesChannel: "京东", firstBatchTaskStatus: "延期", firstBatchTaskCompletedAt: null, firstPlatformOrderAt: null,
      firstBatch: { requisitionNo: "DEMO-QG-261018-03", status: "交付完成", placed: true,
        channel: "京东", requestedAt: "2026-10-18 09:32:06", orderedAt: "2026-10-18 10:10:00", requester: "闻燃",
        deliveries: [{ deliveredAt: "2026-10-25", units: 360 }] },
      factoryAvailable: 48, factoryAvailableAt: "2026-10-21", ownSellableStock: 360 },
    { id:"np-04", name:"创维俯仰取暖器 A882-1", chain:"环境", spu:"", project:"", massDate:"2026-10-18", supplier:"瑞能科技有限公司", buyer:"林悦", image:"assets/spu-images/spu-12.png",
      salesChannel: "抖音", firstBatchTaskStatus: "正常" },
    { id:"np-05", name:"康豆豆辅食机 KDD-FSJ02", chain:"厨电", spu:"SPU-KDD-FSJ02", project:"康豆豆辅食机产品迭代", massDate:"2026-10-20", supplier:"合创科技有限公司", buyer:"赵宁", image:"assets/spu-images/spu-43.png",
      salesChannel: "天猫", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-10-22", firstPlatformOrderAt: null,
      firstBatch: { requisitionNo: "DEMO-QG-261022-05", status: "交付中", placed: true,
        channel: "天猫", requestedAt: "2026-10-22 15:08:24", orderedAt: "2026-10-22 16:20:00", requester: "原林芳",
        deliveries: [{ deliveredAt: "2026-11-02", units: 168 }] },
      factoryAvailable: 192, factoryAvailableAt: "2026-10-25", ownSellableStock: 168 },
    { id:"np-06", name:"康佳手持挂烫机 KDYD108", chain:"个护&健康", spu:"SPU-KJ-KDYD108", project:"康佳挂烫机首批生产项目", massDate:"2026-10-22", supplier:"森源智造有限公司", buyer:"李晴", image:"assets/spu-images/spu-05.png",
      shortName: "康佳手持挂烫机", actualLaunch: "2026-10-29", developmentType: "自研",
      successAssessment: { success: true, facts: { gsvCents: 963_500_000, profitRate: 22.2, returnRate: 6.5 } },
      salesChannel: "抖音", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-10-24", firstPlatformOrderAt: "2026-10-29",
      firstBatch: { requisitionNo: "DEMO-QG-261024-06", status: "交付完成", placed: true,
        channel: "抖音", requestedAt: "2026-10-24 11:46:18", orderedAt: "2026-10-24 14:05:00", requester: "张茜",
        deliveries: [{ deliveredAt: "2026-10-28", units: 240 }] },
      factoryAvailable: 96, factoryAvailableAt: "2026-10-26", ownSellableStock: 240 },
    { id:"np-07", name:"海尔润眼雾化仪 HYY", chain:"个护&健康", spu:"SPU-HR-HYY", project:"海尔雾化仪新品开发项目", massDate:"2026-10-25", supplier:"广州启越供应链有限公司", buyer:"唐琪", image:"assets/spu-images/spu-40.png",
      salesChannel: "京东", firstBatchTaskStatus: "延期", firstBatchTaskCompletedAt: "2026-10-27", firstPlatformOrderAt: null,
      repurchaseOrders: [{ requisitionNo: "DEMO-QG-261118-07", requestedUnits: 480, status: "已审核",
        channel: "京东", requestedAt: "2026-11-18 13:48:32", orderedAt: "2026-11-18 15:10:00", requester: "闻燃" }],
      firstBatch: { requisitionNo: "DEMO-QG-261027-07", status: "交付中", placed: true,
        channel: "京东", requestedAt: "2026-10-27 10:43:08", orderedAt: "2026-10-27 14:20:00", requester: "原林芳",
        deliveries: [{ deliveredAt: "2026-11-03", units: 72 }] },
      factoryAvailable: 40, factoryAvailableAt: "2026-10-29", ownSellableStock: 72 },
    { id:"np-08", name:"康佳破壁豆浆机 0801S", chain:"厨电", spu:"SPU-KJ-0801S", project:"康佳破壁机升级项目", massDate:"2026-10-27", supplier:"锦程电器有限公司", buyer:"张岚", image:"assets/spu-images/spu-37.png",
      salesChannel: "天猫", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-10-29", firstPlatformOrderAt: null,
      firstBatch: { requisitionNo: "DEMO-QG-261029-08", status: "交付完成", placed: true,
        channel: "天猫", requestedAt: "2026-10-29 14:22:37", orderedAt: "2026-10-29 16:30:00", requester: "张茜",
        deliveries: [{ deliveredAt: "2026-11-05", units: 120 }] },
      factoryAvailable: 24, factoryAvailableAt: "2026-11-01", ownSellableStock: 120 },
    { id:"np-09", name:"苏泊尔折叠养生壶 LEWW-M22", chain:"厨电", spu:"SPU-SE-M22", project:"苏泊尔养生壶联名项目", massDate:"2026-10-30", supplier:"宁波莱科电器有限公司", buyer:"孙浩", image:"assets/spu-images/spu-01.png",
      salesChannel: "视频号", firstBatchTaskStatus: "延期", firstBatchTaskCompletedAt: "2026-11-02",
      firstBatch: { requisitionNo: "DEMO-QG-261102-09", status: "待交付", placed: true,
        requestedAt: "2026-11-02", orderedAt: "2026-11-02", deliveries: [] },
      factoryAvailable: 135, factoryAvailableAt: "2026-11-03", ownSellableStock: 0 },
    { id:"np-10", name:"美的无线吸尘器 2623", chain:"清洁", spu:"", project:"", massDate:"2026-11-02", supplier:"中山优品制造有限公司", buyer:"周铭", image:"assets/spu-images/spu-06.png",
      salesChannel: "京东", firstBatchTaskStatus: "正常" },
    { id:"np-11", name:"创维暖风机 A890", chain:"环境", spu:"SPU-CW-A890", project:"创维暖风机秋冬新品项目", massDate:"2026-11-05", supplier:"佛山华创电器有限公司", buyer:"陈晨", image:"assets/spu-images/spu-12.png",
      salesChannel: "抖音", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-11-07",
      firstBatch: { requisitionNo: "DEMO-QG-261107-11", status: "待交付", placed: true,
        orderedAt: "2026-11-07", deliveries: [] }, factoryAvailable: 0 },
    { id:"np-12", name:"康佳便携取暖器 2001E", chain:"环境", spu:"SPU-KJ-2001E", project:"康佳便携取暖器量产项目", massDate:"2026-11-08", supplier:"东莞恒拓制造有限公司", buyer:"刘畅", image:"产品样品图片/sample-heater.png", imageLabel:"取暖器示意图",
      shortName: "康佳便携取暖器", actualLaunch: "2026-11-16", developmentType: "自选",
      successAssessment: { success: true, facts: { gsvCents: 828_700_000, profitRate: 17.9, returnRate: 9.5 } },
      salesChannel: "快手", firstBatchTaskStatus: "正常", firstBatchTaskCompletedAt: "2026-11-11" }
  ].map(row => ({
    ...row,
    buyer: window.__PB_MANAGEMENT_RUNTIME__.personnel.demoBuyer(row.buyer)
  }));

  const countsNewProductDocument = window.__PB_MANAGEMENT_RUNTIME__.countsProcurementDocument;

  function newProductRowKey(row) {
    return row.spu?.trim() || row.id;
  }

  function newProductDay(value) {
    const day = typeof value === "string" ? value.slice(0, 10) : "";
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
  }

  function newProductPeriodContains(day, { start, cutoff }) {
    return Boolean(day && day >= start && day <= cutoff);
  }

  function newProductDeliveryDay(delivery) {
    if (!Number.isFinite(delivery.units) || delivery.units <= 0 || !countsNewProductDocument(delivery)) return "";
    return newProductDay(delivery.deliveredAt);
  }

  function isPlacedFirstBatch(batch) {
    return batch?.placed === true && Boolean(batch.requisitionNo) && countsNewProductDocument(batch);
  }

  const newProductOperationalRules = {
    "mass-ready-no-first-order": (row, range) => {
      const taskCompletion = row.firstBatchTaskCompletedAt;
      return Boolean(row.projectId || row.project)
        && newProductPeriodContains(newProductDay(row.massDate), range)
        && (taskCompletion === null || newProductDay(taskCompletion) > range.cutoff);
    },
    "first-batch-not-launched": (row, range) => {
      const { firstBatch, factoryAvailable, factoryAvailableAt } = row;
      const orderDay = newProductDay(firstBatch?.orderedAt);
      const stockDay = newProductDay(factoryAvailableAt);
      return Boolean(row.spu?.trim()) && isPlacedFirstBatch(firstBatch)
        && newProductPeriodContains(orderDay, range)
        && Number.isFinite(factoryAvailable) && factoryAvailable > 0
        && stockDay >= orderDay && stockDay <= range.cutoff
        && Array.isArray(firstBatch.deliveries)
        && !firstBatch.deliveries.some(delivery => {
          const deliveredDay = newProductDeliveryDay(delivery);
          return deliveredDay && deliveredDay <= range.cutoff;
        });
    },
    "picked-not-sold": (row, range, assessment) => {
      const spu = row.spu?.trim();
      if (!spu) return false;
      const firstBatchDeliveries = isPlacedFirstBatch(row.firstBatch) ? row.firstBatch.deliveries ?? [] : [];
      const deliveries = [...firstBatchDeliveries, ...(row.deliveries ?? [])];
      if (!deliveries.some(delivery => newProductPeriodContains(newProductDeliveryDay(delivery), range))) return false;

      const recordedOrderDay = newProductDay(row.firstPlatformOrderAt);
      if (recordedOrderDay && recordedOrderDay <= range.cutoff) return false;
      const platformOrderDay = assessment.firstPlatformSalesOrderDate(spu, range.cutoff);
      if (platformOrderDay !== undefined) return platformOrderDay === null;
      return row.firstPlatformOrderAt === null || recordedOrderDay > range.cutoff;
    }
  };

  function newProductFirstRepurchaseRows(range) {
    const firstBySpu = new Map();
    for (const row of newProductDetailRows) {
      const spu = row.spu?.trim();
      if (!spu) continue;
      for (const order of row.repurchaseOrders ?? []) {
        const day = newProductDay(order.orderedAt);
        if (!day || !countsNewProductDocument(order)) continue;

        const time = order.orderedAt.replace("T", " ");
        const previous = firstBySpu.get(spu);
        if (!previous || time < previous.time) firstBySpu.set(spu, { day, time, row, order });
      }
    }
    return [...firstBySpu.values()]
      .filter(({ day }) => newProductPeriodContains(day, range))
      .map(({ row, order }) => ({ ...row, firstRepurchase: order }));
  }

  const newProductSuccessIds = new Set(["np-01", "np-06", "np-12"]);

  function newProductRowsForPeriod(key, period, range, assessment) {
    if (key === "sales-uplift") return assessment.getSalesUplift(period)?.rows ?? [];
    if (key === "new-product-success") {
      if (period.mode === "month") return [];
      return newProductDetailRows
        .filter(row => newProductSuccessIds.has(row.id) && row.spu?.trim()
          && newProductPeriodContains(newProductDay(row.actualLaunch), range))
        .map(row => ({ ...row, ...assessment.seriesIdentity(row, range.cutoff) }));
    }
    if (key === "first-repurchase") return newProductFirstRepurchaseRows(range);

    const products = new Map();
    for (const row of newProductDetailRows) {
      const product = newProductRowKey(row);
      if (!products.has(product) && newProductOperationalRules[key](row, range, assessment)) {
        products.set(product, row);
      }
    }
    const rows = [...products.values()];
    if (key !== "first-batch-not-launched") return rows;
    return rows.map(row => {
      if (!["交付中", "交付完成"].includes(row.firstBatch.status)) return row;
      return { ...row, firstBatch: { ...row.firstBatch, status: "待交付" } };
    });
  }

  const escapeDelayHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[character]);

  // 接需演示记录使用独立的提需单编号和确认接需日期。
  const selectionIntakeRecords = [
    ["DEMO-XQ-01", "袁野", "环境", "product", "2025-11-19"],
    ["DEMO-XQ-02", "王欣", "清洁", "operation", "2025-11-20"],
    ["DEMO-XQ-03", "张耀江", "厨电", "product", "2026-08-06"],
    ["DEMO-XQ-04", "吴文慧", "个护&健康", "operation", "2026-09-21"],
    ["DEMO-XQ-05", "史毅", "厨电", "operation", "2026-09-30"],
    ["DEMO-XQ-06", "袁野", "环境", "product", "2026-10-06"],
    ["DEMO-XQ-07", "王欣", "清洁", "product", "2026-10-08"],
    ["DEMO-XQ-08", "张耀江", "厨电", "operation", "2026-10-12"],
    ["DEMO-XQ-09", "刘彦志", "清洁", "operation", "2026-10-16"],
    ["DEMO-XQ-10", "尚颖颖", "个护&健康", "operation", "2026-10-21"],
    ["DEMO-XQ-11", "吴文慧", "环境", "product", "2026-10-27"],
    ["DEMO-XQ-12", "陈佳楠", "厨电", "product", "2026-10-28"],
    ["DEMO-XQ-13", "霍雪静", "个护&健康", "operation", "2026-11-02"],
    ["DEMO-XQ-14", "袁野", "环境", "product", "2026-11-03"],
    ["DEMO-XQ-15", "王欣", "清洁", "operation", "2026-11-04"],
    ["DEMO-XQ-16", "张耀江", "厨电", "product", "2026-11-05"],
    ["DEMO-XQ-17", "刘彦志", "清洁", "product", "2026-11-06"],
    ["DEMO-XQ-18", "史毅", "厨电", "operation", "2026-11-08"],
    ["DEMO-XQ-19", "尚颖颖", "个护&健康", "product", "2026-11-09"],
    ["DEMO-XQ-20", "吴文慧", "环境", "operation", "2026-11-10"],
    ["DEMO-XQ-21", "陈佳楠", "厨电", "product", "2026-11-11"],
    ["DEMO-XQ-22", "王欣", "清洁", "product", "2026-11-12"],
    ["DEMO-XQ-23", "袁野", "环境", "operation", "2026-11-14"],
    ["DEMO-XQ-24", "张耀江", "厨电", "product", "2026-11-16"],
    ["DEMO-XQ-25", "史毅", "厨电", "operation", "2026-11-18"],
    ["DEMO-XQ-26", "陈佳楠", "厨电", "operation", "2026-11-19"],
    ["DEMO-XQ-27", "吴文慧", "个护&健康", "product", "2026-11-21"],
    ["DEMO-XQ-28", "刘彦志", "清洁", "operation", "2026-11-22"],
    ["DEMO-XQ-29", "袁野", "环境", "product", "2026-11-23"],
    ["DEMO-XQ-30", "尚颖颖", "个护&健康", "operation", "2026-11-23"],
    ["DEMO-XQ-31", "吴文慧", "环境", "operation", "2026-11-24"],
    ["DEMO-XQ-32", "张耀江", "厨电", "product", "2026-11-24"],
    ["DEMO-XQ-33", "王欣", "清洁", "product", "2026-11-25"],
    ["DEMO-XQ-34", "陈佳楠", "厨电", "product", "2026-11-25"]
  ].map(([id, buyer, category, source, acceptedOn]) => ({ id, buyer, category, source, acceptedOn }));

  function summarizeSelectionIntake(records, people, category, from, through) {
    const emptyBuyer = (person) => ({ ...person, chains: new Set(), product: 0, operation: 0 });
    const byBuyer = new Map(people.map((person) => [person.name, emptyBuyer(person)]));
    const totals = { product: 0, operation: 0 };
    const counted = new Set();
    for (const { id, buyer, category: recordCategory, source, acceptedOn } of records) {
      if (!id || !buyer || !acceptedOn || acceptedOn < from || acceptedOn > through) continue;
      if (!window.__PB_MANAGEMENT_RUNTIME__.personnel.includesOwner(buyer)) continue;
      if (category !== "all" && recordCategory !== category) continue;
      if (counted.has(id) || (source !== "product" && source !== "operation")) continue;
      counted.add(id);
      if (!byBuyer.has(buyer)) byBuyer.set(buyer, emptyBuyer({ name: buyer }));
      const person = byBuyer.get(buyer);
      if (recordCategory) person.chains.add(recordCategory);
      person[source]++;
      totals[source]++;
    }
    return { rows: [...byBuyer.values()], totals };
  }

  function mountSelectionIntake(primaryTabs) {
    const content = primaryTabs.parentElement;
    if (!content || content.querySelector(":scope > #pb-selection-intake")) return;
    const section = document.createElement("section");
    section.id = "pb-selection-intake";
    section.className = "pm-selection-intake";
    section.setAttribute("aria-label", "接需量统计");
    const runtime = window.__PB_MANAGEMENT_RUNTIME__;
    const { start, cutoff, category } = runtime.getSelectionIntakeScope();
    const { rows, totals } = summarizeSelectionIntake(
      selectionIntakeRecords, runtime.projectReporting.people, category, start, cutoff
    );
    const counts = ({ product, operation }) => [product + operation, product, operation];
    const cards = runtime.personnel.renderCards({
      label: "接需量人员统计", view: "selection-intake",
      metrics: [{ label: "总计" }, { label: "产品提需" }, { label: "运营提需" }],
      people: rows.map(row => ({ ...row, counts: counts(row) })),
      totals: counts(totals)
    });
    section.innerHTML = `<header class="pm-selection-intake-header">
        <div class="pm-selection-intake-title">
          <h3>接需量统计</h3>
          <button type="button" class="metric-help" aria-label="查看接需量统计规则"
            data-metric-rule="按确认接需日期归期，每张已接收的提需单计 1 单。总计＝产品提需＋运营提需。"></button>
        </div>
      </header>
      ${cards}`;
    content.append(section);
  }

  const newProductResponsibleBuyer = ({ buyer, owner }) => String(buyer || owner || "").trim();

  function newProductPersonnelRecords(rows, countByShortName) {
    const products = new Map();
    for (const row of rows) {
      const product = countByShortName ? row.shortName?.trim() : newProductRowKey(row);
      if (!product || products.has(product)) continue;
      const owner = newProductResponsibleBuyer(row) || "未分配";
      if (!window.__PB_MANAGEMENT_RUNTIME__.personnel.includesOwner(owner)) continue;
      products.set(product, { row, owner, chain: row.chain });
    }
    return [...products.values()];
  }


  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.register("selection", ({ chain, metric }) => {
    const runtime = window.__PB_MANAGEMENT_RUNTIME__;
    const { personnel, newProductAssessment: assessment } = runtime;
    const intake = runtime.getSelectionIntakeScope();
    const period = runtime.getSelectionPeriod();
    const bounds = runtime.getMetricPeriodRange(period);
    const { totals } = summarizeSelectionIntake(selectionIntakeRecords, personnel.people, chain, intake.start, intake.cutoff);
    const chainMatches = row => chain === "all" || (typeof row.chain === "number"
      ? window.FilterCatalog.chainByIndex[row.chain] : row.chain) === chain;
    const metrics = newProductMetrics.map(({ key, label, countByShortName }) => {
      if (key === "sales-uplift" && period.mode !== "quarter") return metric(label, "按季考核");
      if (key === "new-product-success" && period.mode === "month") return metric(label, "按季或年考核");
      const rows = newProductRowsForPeriod(key, period, bounds, assessment).filter(chainMatches);
      const count = countByShortName ? newProductPersonnelRecords(rows, true).length : rows.length;
      return metric(label, count, " 个");
    });
    return [
      { name: "接需量统计", period: intake, source: "看板内置台账",
        values: [metric("接需总量", totals.product + totals.operation, " 条"), metric("产品提需", totals.product, " 条"),
          metric("运营提需", totals.operation, " 条")], basis: "复用接需明细，按接受日期、来源及唯一提需单号汇总。" },
      { name: "新立项量产及上市监控", period: bounds, source: "看板现有数据",
        values: metrics, basis: "首次复购按历史最早有效下单日期归期，需提拉与成功按产品简称归集。" }
    ];
  });

  function newProductPersonnelMetrics(rowsByMetric) {
    return newProductMetrics.map(({ key, label, countByShortName }) => {
      return {
        key,
        label,
        records: newProductPersonnelRecords(rowsByMetric.get(key), countByShortName),
        renderCount(count, person) {
          const scope = escapeDelayHtml(person?.name ?? "范围汇总");
          const ownerAttribute = person ? `data-pm-new-product-person="${scope}"` : "";
          return `<button type="button" class="pm-new-product-person-count"
            data-pm-new-product-person-metric="${key}" ${ownerAttribute} aria-haspopup="dialog"
            aria-label="查看${scope}的${escapeDelayHtml(label)}明细，共 ${count} 个">${count.toLocaleString("zh-CN")}</button>`;
        }
      };
    });
  }

  const renderNewProductAnalysis = (primaryTabs) => {
    const content = primaryTabs.parentElement;
    if (!content) return;

    let analysisView = content.querySelector(":scope > .pm-new-product-analysis");
    Array.from(content.children).forEach((child) => {
      if (child !== primaryTabs && child !== analysisView) child.remove();
    });

    if (analysisView) return;
    analysisView = document.createElement("section");
    analysisView.className = "pm-new-product-analysis";
    analysisView.setAttribute("aria-label", "新立项量产及上市监控");
    const productFallback = '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="6" stroke="currentColor"/><circle cx="18" cy="18" r="3" stroke="currentColor"/><path d="m9 34 9-9 7 7 5-5 9 9" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const emptyCell = "—";
    const displayText = (value) => value ? escapeDelayHtml(value) : emptyCell;
    const renderProductImage = ({ image, name, imageLabel }) => `<span class="pm-new-product-image">${image
      ? `<img src="${escapeDelayHtml(image)}" alt="${escapeDelayHtml(imageLabel || name)}"${imageLabel ? ` title="${escapeDelayHtml(imageLabel)}"` : ""}><span hidden>${productFallback}</span>`
      : productFallback}</span>`;
    const renderProductSpu = (row, showSpuCode = true) => {
      const archiveNotice = row.spu ? "" : '<em class="pm-new-product-no-archive">未创建产品档案</em>';
      const secondary = showSpuCode ? `SPU码：${row.spu ? escapeDelayHtml(row.spu) : archiveNotice}` : archiveNotice;
      const name = escapeDelayHtml(row.name);
      return `<div class="pm-new-product-spu">
        ${renderProductImage(row)}
        <span class="pm-new-product-copy"><b title="${name}">${name}</b>${secondary ? `<small>${secondary}</small>` : ""}</span>
      </div>`;
    };
    const runtime = window.__PB_MANAGEMENT_RUNTIME__;
    const { newProductAssessment: assessment, personnel } = runtime;
    const initialPeriod = runtime.getSelectionPeriod();
    const initialRange = runtime.getMetricPeriodRange(initialPeriod);
    const rowsByMetric = new Map(newProductMetrics.map(({ key }) => [
      key, newProductRowsForPeriod(key, initialPeriod, initialRange, assessment)
    ]));
    const { chains, chainByIndex } = window.FilterCatalog;
    const productCategory = ({ chain }) => typeof chain === "number" ? chainByIndex[chain] : chain;
    const metrics = newProductPersonnelMetrics(rowsByMetric);
    const people = personnel.summarize(metrics, productCategory);
    const personnelCards = personnel.renderPagedCards(metrics, people, "新立项量产及上市监控人员统计", "selection-new-product-personnel");
    const renderSuccessSeries = ({ members }) => {
      const cover = members.find((member) => member.image) || members[0];
      return `<div class="pm-new-product-spu nsp-spu-cell pm-new-success-series">
        ${renderProductImage(cover)}
        <ul class="nsp-spu-names">${members.map(({ name }) => `<li>${displayText(name)}</li>`).join("")}</ul>
      </div>`;
    };
    const assessmentProductColumns = [
      { label: "SPU系列", width: 276, className: "pm-new-success-series-column", render: renderSuccessSeries },
      { label: "产品简称", width: 192, className: "pm-new-success-short-name", render: (row) => displayText(row.shortName) },
      { label: "上市日期", width: 120, sortKey: "launch", render: (row) => displayText(row.actualLaunch) },
      { label: "上市季度", width: 112, sortKey: "quarter", render: (row) => assessment.quarterTag(row.actualLaunch) }
    ];
    const assessmentSalesColumns = [
      {
        label: "GSV", width: 110, className: "pm-new-product-stock", sortKey: "gsv",
        render: (row) => assessment.formatMoney(row.successAssessment?.facts?.gsvCents)
      },
      {
        label: "利润率", width: 107, className: "pm-new-product-stock", sortKey: "profit",
        render: (row) => assessment.formatRate(row.successAssessment?.facts?.profitRate)
      },
      {
        label: "总退", width: 96, className: "pm-new-product-stock", sortKey: "returns",
        render: (row) => assessment.formatRate(row.successAssessment?.facts?.returnRate)
      }
    ];
    const projectTypeColumn = { label: "项目类型", width: 100, render: (row) => row.developmentType ? projectTypeBadge(row.developmentType) : displayText(row.developmentType) };
    const upliftColumns = [
      ...assessmentProductColumns, ...assessmentSalesColumns, projectTypeColumn
    ];
    const successColumns = [
      ...assessmentProductColumns, ...assessmentSalesColumns,
      {
        label: "考核结果", width: 113,
        render: ({ successAssessment }) => assessment.resultBadge(successAssessment.success, true, successAssessment.approval)
      },
      projectTypeColumn
    ];
    const renderColumnHeading = ({ label, className = "", rule, sortKey }, sort, sortAttribute) => {
      if (sortKey) {
        const direction = sortKey === sort.key ? sort.direction : "";
        const ariaSort = direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none";
        return `<th scope="col" class="${className}" aria-sort="${ariaSort}" data-metric-help-disabled>
          <button type="button" class="rp-sort-header" ${sortAttribute}="${sortKey}" data-direction="${direction}"
            aria-label="${label}：点击${direction === "desc" ? "升序" : "降序"}">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button>
        </th>`;
      }
      return `<th scope="col" class="${className}">${label}${rule
        ? ` <button type="button" class="metric-help" data-manual-metric-help
            aria-label="查看${label}取数口径" data-metric-rule="${escapeDelayHtml(rule)}"></button>`
        : ""}</th>`;
    };
    const quantityColumn = (label, readQuantity) => ({
      label, width: 112, className: "pm-new-product-stock", sortValue: readQuantity,
      render: (row) => {
        const quantity = readQuantity(row);
        return Number.isFinite(quantity) ? `${quantity.toLocaleString("zh-CN")} 件` : emptyCell;
      }
    });
    const requisitionNumberColumn = (label, field) => ({
      label, width: 166, className: "pm-new-product-order-no",
      render: (row) => {
        const number = row[field]?.requisitionNo;
        if (!number) return emptyCell;
        const code = escapeDelayHtml(number);
        return `<span title="${code}">${code}</span>`;
      }
    });
    const requisitionMetadataColumns = (field, timeLabel = "请购时间", timeField = "requestedAt") => [
      { label: "请购渠道", width: 88, render: (row) => displayText(row[field]?.channel) },
      {
        label: timeLabel, width: 151, className: "pm-new-product-request-time",
        render: (row) => `<span data-date-raw>${displayText(row[field]?.[timeField])}</span>`
      },
      { label: "请购人", width: 78, render: (row) => displayText(row[field]?.requester) }
    ];
    const [firstBatchChannel, firstBatchTime, firstBatchRequester] = requisitionMetadataColumns("firstBatch");
    const firstBatchNumberColumn = requisitionNumberColumn("首批请购单号", "firstBatch");
    const firstBatchStatusColumn = {
      label: "首批单状态", width: 106,
      render: ({ firstBatch }) => firstBatch?.status
        ? `<span class="nsp-requisition-status" data-status="${escapeDelayHtml(firstBatch.status)}">${escapeDelayHtml(firstBatch.status)}</span>`
        : emptyCell
    };
    const ownSellableStockColumn = quantityColumn("我司可售库存", (row) => row.ownSellableStock);
    const associatedProjectColumn = {
      label: "关联项目", width: 270,
      render: (row) => `<span title="${escapeDelayHtml(row.project || row.name)}">${escapeDelayHtml(row.project || row.name)}</span>`
    };
    const projectLaunchColumn = {
      label: "项目上市日期", width: 140,
      rule: "取数口径：取自 SPU 关联项目的实际量产日期。",
      render: ({ project, massDate }) => project && massDate ? escapeDelayHtml(massDate) : emptyCell
    };
    const defaultDetailColumns = [
      associatedProjectColumn,
      { label: "量产时间", width: 150, render: (row) => escapeDelayHtml(row.massDate) }
    ];
    const taskStatusTones = new Map([["延期", "red"], ["正常", "green"]]);
    const detailColumnsByMetric = {
      "mass-ready-no-first-order": [
        projectLaunchColumn,
        { label: "销售渠道", width: 104, render: (row) => displayText(row.salesChannel) },
        {
          label: "首批订单任务状态", width: 140,
          render: ({ firstBatchTaskStatus }) => {
            const tone = taskStatusTones.get(firstBatchTaskStatus);
            return tone ? `<span class="tag ${tone}">${escapeDelayHtml(firstBatchTaskStatus)}</span>` : emptyCell;
          }
        }
      ],
      "first-batch-not-launched": [
        { ...associatedProjectColumn, width: 220 },
        firstBatchNumberColumn,
        firstBatchStatusColumn,
        quantityColumn("工厂可售库存", (row) => row.factoryAvailable),
        ownSellableStockColumn
      ],
      "picked-not-sold": [
        { ...associatedProjectColumn, width: 136 },
        { ...firstBatchNumberColumn, width: 152 },
        { ...firstBatchStatusColumn, width: 90 },
        { ...ownSellableStockColumn, width: 106 },
        { ...projectLaunchColumn, width: 128 }
      ],
      "first-repurchase": [
        requisitionNumberColumn("请购单号", "firstRepurchase"),
        quantityColumn("请购量", (row) => row.firstRepurchase?.requestedUnits),
        ...requisitionMetadataColumns("firstRepurchase", "首次下复购单时间", "orderedAt")
      ]
    };
    const metricDetails = new Map(newProductMetrics.map(({ key, countByShortName }) => {
      const pickedNotSold = key === "picked-not-sold";
      const massReady = key === "mass-ready-no-first-order";
      const firstBatchMetric = massReady || key === "first-batch-not-launched";
      const firstRepurchase = key === "first-repurchase";
      const isSuccessView = key === "new-product-success";
      const isUpliftView = key === "sales-uplift";
      const isAssessmentView = isSuccessView || isUpliftView;
      const sort = isUpliftView ? newProductUpliftSort : isSuccessView ? newProductSuccessSort : {};
      const sortAttribute = isUpliftView ? "data-pm-new-uplift-sort" : "data-pm-new-success-sort";
      const columns = isUpliftView ? upliftColumns : isSuccessView ? successColumns : [
        {
          label: massReady ? "产品名称" : "SPU名称",
          width: pickedNotSold ? 204 : firstBatchMetric ? 280 : 360,
          render: (row) => renderProductSpu(row, !massReady)
        },
        ...(detailColumnsByMetric[key] ?? defaultDetailColumns),
        { label: "供应商", width: pickedNotSold ? 124 : firstBatchMetric ? 180 : 240, render: (row) => escapeDelayHtml(row.supplier) },
        ...(firstRepurchase ? [] : [{
          label: pickedNotSold || firstBatchMetric ? "责任采购" : "采购",
          width: pickedNotSold ? 84 : 110,
          className: "pm-project-person",
          render: row => personnel.renderPerson(row.buyer)
        }]),
        ...(pickedNotSold ? [firstBatchRequester, firstBatchTime, firstBatchChannel] : [])
      ];
      return [key, { columns, pickedNotSold, isAssessmentView, countByShortName, sort, sortAttribute }];
    }));

    function openProductDetails(initialTab, person) {
      runtime.openMetricDetails({
        title: "新立项量产及上市监控明细",
        subtitle: person ?? "范围汇总",
        tabs: newProductMetrics,
        initialTab,
        initialPeriod,
        pageKey: "pb-new-product-detail",
        searchLabel: "搜索产品名称 / 责任采购",
        showPeriodRange: false,
        filters: [{ key: "category", label: "类目", values: chains }],
        getRows(key, query, { category }, period, range) {
          const { isAssessmentView, countByShortName, sort, columns } = metricDetails.get(key);
          const members = newProductRowsForPeriod(key, period, range, assessment);
          const scoped = newProductPersonnelRecords(members, countByShortName)
            .filter(record => person === undefined || record.owner === person)
            .map(({ row }) => row);
          const rows = scoped.filter(row => {
            if (category && productCategory(row) !== category) return false;
            if (!query) return true;
            const searchable = [row.name, row.shortName, newProductResponsibleBuyer(row),
              ...(row.members ?? []).map(member => member.name)];
            return searchable.some(value => value?.toLocaleLowerCase("zh-CN").includes(query));
          });
          return isAssessmentView ? assessment.sortRows(rows, sort)
            : runtime.drawerNumericSort.rows(rows, sort, (row, field) => columns[field]?.sortValue?.(row));
        },
        renderTable(tableWrap, key, rows, refresh, isFiltered, period) {
          const { columns, pickedNotSold, isAssessmentView, sort, sortAttribute } = metricDetails.get(key);
          const unavailable = key === "sales-uplift" && period.mode !== "quarter"
            ? "需提拉销售成功率数量按季度统计。请选择季度查看。"
            : key === "new-product-success" && period.mode === "month"
              ? "新品成功数量按季度和年度统计。请选择季或年查看。" : "";
          const empty = unavailable || (isFiltered ? "暂无符合筛选条件的产品" : "暂无产品明细");
          const renderRow = (row) => `<tr>${columns.map(({ render, className = "" }) =>
            `<td class="${className}">${render(row)}</td>`).join("")}</tr>`;
          tableWrap.innerHTML = `<table class="pm-new-product-table${pickedNotSold ? " pm-new-product-table-compact" : ""}${isAssessmentView ? " pm-new-product-success-table" : ""}" data-preserve-terms>
            <colgroup>${columns.map(({ width }) => `<col style="width:${width}px">`).join("")}</colgroup>
            <thead><tr>${columns.map(column => renderColumnHeading(column, sort, sortAttribute)).join("")}</tr></thead>
            <tbody>${rows.length
              ? rows.map(renderRow).join("")
              : `<tr><td colspan="${columns.length}"><div class="pm-new-product-empty">${empty}</div></td></tr>`}</tbody>
          </table>`;
          tableWrap.querySelectorAll(".pm-new-product-image img").forEach((image) => image.addEventListener("error", () => {
            image.hidden = true;
            image.nextElementSibling.hidden = false;
          }, { once: true }));
          tableWrap.onclick = (event) => {
            const field = event.target.closest(`[${sortAttribute}]`)?.getAttribute(sortAttribute);
            if (!field) return;
            sort.direction = sort.key === field && sort.direction === "desc" ? "asc" : "desc";
            sort.key = field;
            refresh();
            tableWrap.querySelector(`[${sortAttribute}="${field}"]`)?.focus({ preventScroll: true });
          };
          if (!isAssessmentView) {
            const numericColumns = columns.flatMap((column, index) => column.sortValue ? [[index, String(index)]] : []);
            runtime.drawerNumericSort.headers(tableWrap.querySelector("table"), numericColumns, sort, () => {
              refresh();
              return tableWrap.querySelector("table");
            });
          }
        }
      });
    }

    analysisView.innerHTML = `<section class="pm-selection-personnel pm-new-product-personnel" aria-label="新立项量产及上市监控人员统计">
      ${personnelCards}
    </section>`;
    const heading = analysisView.querySelector(".pm-closure-summary-heading h3");
    heading.insertAdjacentHTML("beforeend", `<button type="button" class="metric-help" data-pm-new-assessment-help="summary"
      data-manual-metric-help data-preserve-terms data-metric-rule="新立项量产及上市监控指标说明"
      aria-label="查看新立项量产及上市监控指标说明" aria-haspopup="dialog" aria-controls="metric-tooltip" aria-expanded="false"></button>`);
    analysisView.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-pm-new-product-person-metric]");
      if (!trigger) return;
      trigger.focus({ preventScroll: true });
      openProductDetails(trigger.dataset.pmNewProductPersonMetric, trigger.dataset.pmNewProductPerson);
    });
    content.appendChild(analysisView);
  };

  const renderSelectionDelayRanking = (primaryTabs) => {
    const content = primaryTabs.parentElement;
    if (!content) return;
    let rankingView = content.querySelector(":scope > .pm-selection-delay-ranking");
    Array.from(content.children).forEach((child) => {
      if (child !== primaryTabs && child !== rankingView) child.remove();
    });

    if (rankingView) return;
    rankingView = document.createElement("section");
    rankingView.className = "pm-selection-delay-ranking";
    rankingView.setAttribute("aria-label", "产品延期榜单");
    content.appendChild(rankingView);

    const reusableRows = (window.__procurementProjectRiskRows__ || []).map((row) => {
      const brand = ["美的", "海尔", "创维", "康佳", "康豆豆", "苏泊尔"].find((name) => row.name.includes(name));
      return { ...row, brand: brand || row.brand };
    });
    window.__renderProcurementProjectRiskList__(rankingView, "selection-product-delay-ranking", {
      rows: reusableRows,
      procurementOnly: true,
      showProjectType: false,
      queryPlaceholder: "搜索产品名称 / 责任链主 / 采购人",
      queryAriaLabel: "搜索产品名称、责任链主或采购人",
      filterAriaLabel: "产品延期榜单筛选",
      listAriaLabel: "产品延期榜单明细，可横向滚动",
      wrapperAriaLabel: "采购部产品延期榜单",
      statusLabel: "风险红绿灯",
      statusOptions: ["红灯", "黄灯", "绿灯"]
    });
  };

  function renderSelectionSupplement(selection) {
    const tabs = selection?.querySelector(":scope > .pb-content > .tabs.pb-tabs");
    const selected = tabs?.querySelector('[data-pb-tab="selection"][aria-selected="true"]')?.dataset.value;
    if (!selected) return;
    if (selected === "new-product") {
      renderNewProductAnalysis(tabs);
    } else if (selected === "risk") {
      renderSelectionDelayRanking(tabs);
    } else if (selected === "intake") {
      mountSelectionIntake(tabs);
    }
  }

  document.addEventListener("pb:section-rendered", (event) => {
    if (event.detail?.section !== "selection") return;
    renderSelectionSupplement(event.target);
    if (location.hash === "#pb-selection-intake") {
      requestAnimationFrame(() => {
        const intake = event.target.querySelector("#pb-selection-intake");
        if (location.hash === "#pb-selection-intake" && intake?.checkVisibility()) {
          intake.scrollIntoView({ block: "start", behavior: "instant" });
        }
      });
    }
  });
  renderSelectionSupplement(document.getElementById("pb-selection"));
})();
