  function sampleRefurbishmentSeed(date, product) {
    return dayNumber(date) + product.index * 13;
  }

  function samplePurchaseSku(date, product) {
    return `${product.code.replace(/^SPU-/, "SKU-")}-0${sampleRefurbishmentSeed(date, product) % 2 + 1}`;
  }

  function samplePurchaseAllocation(fact, count, firstOrder = 0) {
    const unitsPerOrder = fact.orderedUnits / fact.purchaseOrders;
    const purchased = count * unitsPerOrder;
    const delivered = Math.max(0, Math.min(purchased, fact.deliveredUnits - firstOrder * unitsPerOrder));
    return { purchased, delivered };
  }

  function samplePurchaseDocuments(fact, group, owner) {
    const { date, product } = fact;
    const purchaseCount = fact[group.purchaseField];
    if (!purchaseCount) return [];
    const linkedCount = fact[group.requisitionField];
    const { machineCode } = group;
    const key = `${date.replaceAll("-", "")}-${String(product.index + 1).padStart(2, "0")}-${machineCode}`;
    const batchSize = 30 + product.index * 5;
    const refurbished = machineCode === "R";
    const sku = samplePurchaseSku(date, product);
    return Array.from({ length: purchaseCount }, (_, index) => {
      const orderIndex = refurbished ? fact.newMachinePurchases + index : index;
      const { purchased: purchasedUnits, delivered: deliveredUnits } = samplePurchaseAllocation(fact, 1, orderIndex);
      const requestNumbers = [];
      for (let request = index; request < linkedCount; request += purchaseCount) {
        requestNumbers.push(`DEMO-QG-${key}${request + 1}`);
      }

      // Allocate each purchase and its deliveries across the same linked requisitions on both tabs.
      const unitsPerRequest = Math.floor(purchasedUnits / requestNumbers.length);
      const extraUnits = purchasedUnits % requestNumbers.length;
      let allocated = 0;
      const linkedRequisitions = requestNumbers.map((number, requestIndex) => {
        const purchased = unitsPerRequest + Number(requestIndex < extraUnits);
        const requested = purchased + ((product.index + orderIndex + requestIndex + dayNumber(date)) % 4 === 0 ? 20 : 0);
        const delivered = Math.max(0, Math.min(purchased, deliveredUnits - allocated));
        const deliveryCount = delivered > 0
          ? Math.ceil((allocated + delivered) / batchSize) - Math.floor(allocated / batchSize)
          : 0;
        allocated += purchased;
        const requestDate = q(date, -1 - (product.index + requestIndex) % 3);
        return {
          number, product, owner, machineCode, deliveryCount, requestedUnits: requested, purchasedUnits: purchased,
          unpurchasedUnits: requested - purchased, deliveredUnits: delivered, undeliveredUnits: requested - delivered,
          time: sampleDocumentTime(requestDate, 540 + (product.index * 37 + orderIndex * 31 + requestIndex * 17) % 480)
        };
      });
      return {
        number: `DEMO-CG-${key}${index + 1}`, product, sku, owner, machineCode, purchasedUnits, linkedRequisitions,
        onTime: orderIndex < fact.orderOnTime,
        deliveryCount: Math.ceil(deliveredUnits / batchSize),
        deliveredUnits, undeliveredUnits: purchasedUnits - deliveredUnits,
        time: sampleDocumentTime(date, 540 + (product.index * 47 + orderIndex * 19) % 480)
      };
    });
  }

  function countedPlanPurchaseDocuments(fact, group, owner) {
    const orders = samplePurchaseDocuments(fact, group, owner).filter(countsProcurementDocument);
    for (const order of orders) {
      order.linkedRequisitions = order.linkedRequisitions.filter(countsProcurementDocument);
      order.requestedUnits = Di(order.linkedRequisitions, "requestedUnits");
    }
    return orders;
  }

  function summarizePurchaseDelivery(facts) {
    const summary = {};
    for (const { key } of purchaseSummaryGroups) {
      let purchaseCount = 0;
      let purchasedUnits = 0;
      let deliveredUnits = 0;
      for (const { ordersByMachine } of facts) {
        const orders = ordersByMachine[key];
        purchaseCount += orders.length;
        purchasedUnits += Di(orders, "purchasedUnits");
        deliveredUnits += Di(orders, "deliveredUnits");
      }
      summary[key] = { purchaseCount, purchasedUnits, deliveredUnits, undeliveredUnits: purchasedUnits - deliveredUnits };
    }
    return summary;
  }

  function summarizeSpuDelivery(facts) {
    const machines = purchaseSummaryGroups.filter(({ key }) => key !== "all"
      && (fulfillmentDeliveryType === "all" || key === fulfillmentDeliveryType));
    const groups = new Map();
    const latestGoodStock = new Map();
    for (const fact of facts) {
      const { product, date, newMachineGoodStock } = fact;
      const previous = latestGoodStock.get(product.code);
      if (fulfillmentDeliveryType !== "R" && Number.isFinite(newMachineGoodStock) && newMachineGoodStock >= 0
        && (!previous || date > previous.date)) {
        latestGoodStock.set(product.code, { date, units: newMachineGoodStock });
      }
      for (const { key } of machines) {
        const orders = fact.ordersByMachine[key];
        if (!orders.length) continue;
        if (!groups.has(product.code)) {
          groups.set(product.code, {
            product, skus: new Set(), includesNewMachine: false, orderedUnits: 0, deliveredUnits: 0, actualUnits: 0, goodUnits: 0
          });
        }
        const row = groups.get(product.code);
        const purchased = Di(orders, "purchasedUnits");
        const delivered = Di(orders, "deliveredUnits");
        // The prototype's production and inspection quantities follow the same demo orders as its delivery quantities.
        const actual = delivered + Math.round((purchased - delivered) * 0.7);
        const good = delivered + Math.floor((actual - delivered) * 0.6);
        for (const { sku } of orders) row.skus.add(sku);
        row.includesNewMachine ||= key === "N";
        row.orderedUnits += purchased;
        row.deliveredUnits += delivered;
        row.actualUnits += actual;
        row.goodUnits += good;
      }
    }
    const percent = (value, base) => Number.isFinite(value) && base > 0 ? value / base * 100 : null;
    return [...groups.values()].map(({ skus, includesNewMachine, ...row }) => {
      const stock = includesNewMachine ? latestGoodStock.get(row.product.code)?.units : 0;
      const deliveryNumerator = stock === undefined ? null : row.deliveredUnits + stock;
      return {
        ...row,
        skuCount: skus.size,
        productionRate: percent(row.actualUnits, row.orderedUnits),
        yieldRate: percent(row.goodUnits, row.actualUnits),
        deliveryRate: percent(deliveryNumerator, row.orderedUnits)
      };
    });
  }

  function renderFulfillmentDelivery() {
    const panel = board.querySelector("#ps-fulfillment-delivery-panel");
    const data = getReport(fulfillmentPeriods.delivery);
    const facts = [...data.byPerson.values()].flat();
    const rows = filterPlanCategory("delivery", summarizeSpuDelivery(facts));
    panel.querySelectorAll("[data-ps-delivery-type]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psDeliveryType === fulfillmentDeliveryType));
    });
    const results = panel.querySelector("[data-ps-table]");
    const pagerKey = "ps-delivery-summary";
    const headers = [["序号", "ps-delivery-rank"], ["SPU名称", "ps-identity"],
      ...deliverySummaryColumns.map(([, label]) => [label, "ps-number"]), ["操作", "pb-spu-operation"]];

    function renderPage(page = 1) {
      const size = E(pagerKey, 20);
      const current = Math.max(1, Math.min(page, Math.ceil(rows.length / size)));
      const start = (current - 1) * size;
      const sorted = _r(rows, deliverySummarySort, (row, field) => row[field]);
      const pageRows = sorted.slice(start, start + size).map((row, index) =>
        `<tr><td class="ps-delivery-rank">${start + index + 1}</td>
          <td class="ps-identity">${planOrderProduct(row.product)}</td>
          ${deliverySummaryColumns.map(([field, , unit]) => {
            const formatter = unit === "%" ? metricNumber : qty;
            return `<td class="ps-number">${planQuantity(row[field], unit, formatter)}</td>`;
          }).join("")}${planSpuActionCell(row.product)}</tr>`);
      const header = `<thead><tr><th scope="col" class="ps-delivery-rank">序号</th><th scope="col" class="ps-identity">SPU名称</th>
        ${deliverySummaryColumns.map(([field, label, , formula]) =>
          `<th scope="col" class="ps-number">${qd(field, label, deliverySummarySort, 4, defaultDeliverySummarySort)}
            ${tableMetricHelp(label, field === "deliveryRate" ? deliveryRateFormulas[fulfillmentDeliveryType] : formula)}</th>`).join("")}
        <th scope="col" class="pb-spu-operation">操作</th></tr></thead>`;
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      results.innerHTML = table(headers, pageRows, "ps-delivery-summary", "当前筛选范围暂无交付数据。", header)
        + (rows.length ? tt(rows.length, current, size) : "");
      results.querySelector(".ps-table-wrap").scrollLeft = horizontal;
      Gs(results, deliverySummarySort);
      vr(results, (nextPage) => {
        const focused = results.querySelector(".list-pagination").contains(document.activeElement);
        renderPage(nextPage);
        const list = results.querySelector(".ps-table-wrap");
        window.scrollBy({ top: list.getBoundingClientRect().top - planningHeaderBottom() - 8, behavior: "instant" });
        if (focused) list.focus({ preventScroll: true });
      }, pagerKey);
    }
    results.onclick = (event) => {
      const sortKey = event.target.closest("[data-rp-sort]")?.dataset.rpSort;
      if (!sortKey) return;
      Mn(deliverySummarySort, sortKey, defaultDeliverySummarySort);
      renderPage();
      results.querySelector(`[data-rp-sort="${CSS.escape(sortKey)}"]`)?.focus({ preventScroll: true });
    };
    renderPage();
  }

  function renderFulfillmentPurchaseSummary(results, facts) {
    const groups = new Map();
    for (const fact of facts) {
      if (!fact.purchaseOrders) continue;
      const { product, date } = fact;
      if (!groups.has(product.code)) groups.set(product.code, { product, facts: [], skus: new Map() });
      const group = groups.get(product.code);
      group.facts.push(fact);
      const sku = samplePurchaseSku(date, product);
      if (!group.skus.has(sku)) group.skus.set(sku, { sku, facts: [] });
      group.skus.get(sku).facts.push(fact);
    }
    const spuGroups = filterPlanCategory("purchase", [...groups.values()]);
    for (const group of spuGroups) {
      group.summary = summarizePurchaseDelivery(group.facts);
      for (const sku of group.skus.values()) sku.summary = summarizePurchaseDelivery(sku.facts);
    }
    const scopedFacts = spuGroups.flatMap((group) => group.facts);
    const total = summarizePurchaseDelivery(scopedFacts);
    const columns = purchaseSummaryColumns;
    const headers = [["SPU名称", "ps-identity"], ...columns.map(({ label }) => [label, "ps-number"]), ["操作", "pb-spu-operation"]];
    const pagerKey = "ps-fulfillment-purchases";

    function metricCells(summary, name, spu = "", sku = "") {
      return columns.map(({ group, title, field }) => {
        const value = summary[group][field];
        if (field !== "purchaseCount") return `<td class="ps-number">${planQuantity(value, "件")}</td>`;
        const text = qty.format(value);
        const label = `查看${name} · ${title}的采购单明细，共 ${text} 单`;
        return `<td class="ps-number ps-purchase-count">${value > 0
          ? `<button type="button" class="link ps-order-number" aria-haspopup="dialog" aria-label="${h(label)}"
            data-ps-summary-orders="${group}" data-ps-summary-spu="${h(spu)}" data-ps-summary-sku="${h(sku)}">${text}</button>`
          : text}${planUnit("单")}</td>`;
      }).join("");
    }

    function renderPage(page = 1) {
      const size = E(pagerKey, 10);
      const current = Math.max(1, Math.min(page, Math.ceil(spuGroups.length / size)));
      const start = (current - 1) * size;
      const sortColumn = columns.find(({ sortKey }) => sortKey === purchaseSummarySort.key);
      const sort = (rows) => _r(rows, purchaseSummarySort, (row) => row.summary[sortColumn.group][sortColumn.field]);
      const pageGroups = sort(spuGroups).slice(start, start + size);
      const pageExpanded = pageGroups.every(({ product }) => expandedFulfillmentSpus.has(product.code));
      const expandLabel = pageExpanded ? "收起" : "展开";
      const expandButton = pageGroups.length
        ? `<button type="button" class="link ps-spu-expand-page" data-ps-fulfillment-expand-page
          aria-expanded="${pageExpanded}" aria-label="${expandLabel}当前页全部 SKU">${expandLabel}</button>` : "";
      const header = `<colgroup span="1"></colgroup>${purchaseSummaryGroups.map(() => '<colgroup span="4"></colgroup>').join("")}<colgroup span="1"></colgroup>
        <thead><tr><th scope="col" rowspan="2" class="ps-identity">SPU名称${expandButton}</th>
          ${purchaseSummaryGroups.map(({ title }) => `<th scope="colgroup" colspan="4">${title}</th>`).join("")}
          <th scope="col" rowspan="2" class="pb-spu-operation">操作</th></tr>
        <tr>${columns.map(({ label, sortKey }) => `<th scope="col" class="ps-number">${qd(sortKey, label, purchaseSummarySort, 4, defaultPurchaseSummarySort)}</th>`).join("")}</tr></thead>`;
      const rows = spuGroups.length ? [`<tr class="ps-subtotal"><td class="ps-identity">汇总</td>${metricCells(total, "汇总")}${planSpuActionCell()}</tr>`] : [];
      for (const { product, summary, skus } of pageGroups) {
        const expanded = expandedFulfillmentSpus.has(product.code);
        const label = `${expanded ? "收起" : "展开"}${product.label}的 SKU`;
        rows.push(`<tr><td class="ps-identity"><div class="ps-spu-row">
          <button type="button" class="ps-spu-toggle" data-ps-fulfillment-expand="${h(product.code)}"
            aria-expanded="${expanded}" aria-label="${h(label)}"><span aria-hidden="true">›</span></button>
          ${planOrderProduct(product)}
        </div></td>${metricCells(summary, product.label, product.code)}${planSpuActionCell(product)}</tr>`);
        if (expanded) {
          for (const { sku, summary } of sort([...skus.values()])) {
            rows.push(`<tr class="ps-fulfillment-sku"><td class="ps-identity">${planSkuIdentity(product, sku)}</td>
              ${metricCells(summary, sku, product.code, sku)}${planSpuActionCell()}</tr>`);
          }
        }
      }
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      results.innerHTML = table(headers, rows, "ps-order-counts ps-fulfillment-purchases", "当前筛选范围暂无采购单。", header)
        + (spuGroups.length ? tt(spuGroups.length, current, size) : "");
      results.querySelector(".ps-table-wrap").scrollLeft = horizontal;
      Gs(results, purchaseSummarySort);
      vr(results, (nextPage) => {
        const focused = results.querySelector(".list-pagination").contains(document.activeElement);
        renderPage(nextPage);
        const list = results.querySelector(".ps-table-wrap");
        window.scrollBy({ top: list.getBoundingClientRect().top - planningHeaderBottom() - 8, behavior: "instant" });
        if (focused) list.focus({ preventScroll: true });
      }, pagerKey);

      results.querySelector("table").onclick = (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        const { rpSort, psFulfillmentExpand, psSummaryOrders, psSummarySpu, psSummarySku } = button.dataset;
        if (rpSort) {
          Mn(purchaseSummarySort, rpSort, defaultPurchaseSummarySort);
          renderPage();
          results.querySelector(`[data-rp-sort="${CSS.escape(rpSort)}"]`)?.focus({ preventScroll: true });
          return;
        }
        if (psFulfillmentExpand || button.hasAttribute("data-ps-fulfillment-expand-page")) {
          const expanded = button.getAttribute("aria-expanded") === "false";
          const codes = psFulfillmentExpand ? [psFulfillmentExpand] : pageGroups.map(({ product }) => product.code);
          for (const code of codes) {
            if (expanded) expandedFulfillmentSpus.add(code);
            else expandedFulfillmentSpus.delete(code);
          }
          const target = psFulfillmentExpand ? `[data-ps-fulfillment-expand="${CSS.escape(psFulfillmentExpand)}"]`
            : "[data-ps-fulfillment-expand-page]";
          renderPage(current);
          results.querySelector(target)?.focus({ preventScroll: true });
          schedulePlanModuleSync();
          return;
        }
        if (psSummaryOrders) {
          const group = groups.get(psSummarySpu);
          const orderFacts = psSummarySku ? group.skus.get(psSummarySku).facts : group?.facts ?? scopedFacts;
          const orders = orderFacts.flatMap(({ ordersByMachine }) => ordersByMachine.all);
          openPlanOrderDetails(button, orders, "purchase", { skuCode: psSummarySku, initialMachineType: psSummaryOrders });
        }
      };
    }
    renderPage();
  }

  function planSpuActionCell(product, tab = "operating", fallback = "") {
    const record = product && { spuId: product.spuId, spuCode: product.spuCode || product.code, name: product.name || product.label };
    const action = record && procurementSpuAction(record, { module: "risk", tab, supplyChainDrawer: true, hideUnavailable: Boolean(fallback) });
    return `<td class="pb-spu-operation">${action || fallback}</td>`;
  }

  function planOrderProduct({ image, label, code }, codeLabel = "SPU码") {
    return `<div class="prodname">${planProductThumbnail(image, 40)}
      <div class="ps-order-spu-info"><span title="${h(label)}">${h(label)}</span><small>${h(codeLabel)}：${h(code)}</small></div></div>`;
  }

  function planSkuIdentity({ label }, sku) {
    const name = h(label);
    const code = h(`SKU码：${sku}`);
    return `<div class="ps-sku-info">
      <span class="ps-sku-badge" aria-hidden="true">SKU</span>
      <span class="ps-order-spu-info"><span title="${name}">${name}</span><small title="${code}">${code}</small></span>
    </div>`;
  }

  function planPurchaseCode(number) {
    return `<button type="button" class="link ps-purchase-code" data-ps-purchase-code="${h(number)}"
      aria-label="${h(`查看采购单 ${number} 的详情`)}">${h(number)}</button>`;
  }

  function showPlanPurchaseDetails(number) {
    K(`采购单详情 · ${number}`);
  }

  function collectRefurbishmentOrders(bounds) {
    return products.map((product) => {
      const orders = [];
      const owner = planningOrderOwners.get(product.planner);
      for (let date = bounds.start; date <= bounds.cutoff; date = q(date, 1)) {
        const fact = planningFacts(date, product);
        orders.push(...countedPlanPurchaseDocuments(fact, refurbishmentOrderGroup, owner));
      }
      return { product, orders };
    });
  }

  const refurbishmentRequisitionSort = {};
  const refurbishmentPurchaseSort = {};

  function refurbishmentLedgerTotals(documents, quantities) {
    return {
      documentCount: documents.length,
      ...Object.fromEntries(quantities.map(([field]) => [field, Di(documents, field)]))
    };
  }

  function refurbishmentLedgerHeaders(documentLabel, quantities) {
    return [["SPU名称", "ps-identity"], [documentLabel, "ps-number", "", "documentCount"],
      ...quantities.map(([field, label]) => [label, "ps-number", "", field]), ["操作", "pb-spu-operation"]];
  }

  function refurbishmentOrderButton(detailsLabel, attributes, documentCount) {
    const showCount = documentCount !== undefined;
    const count = showCount ? qty.format(documentCount) : "";
    const label = `查看${detailsLabel}${showCount ? `，共 ${count} 单` : ""}`;
    return `<button type="button" class="link${showCount ? " ps-order-number" : ""}" ${attributes}
      aria-haspopup="dialog" aria-label="${h(label)}">${showCount ? count : "查看"}</button>`;
  }

  function renderRefurbishmentRequisitionLedger(entries) {
    const requisitionsFor = (orders) => orders.flatMap(({ linkedRequisitions }) => linkedRequisitions);
    const totalsFor = (orders) => refurbishmentLedgerTotals(requisitionsFor(orders), refurbishmentRequisitionQuantities);
    const detailsButton = (product, count) => refurbishmentOrderButton(`${product?.label ?? "全部 SPU"}的翻新请购单明细`,
      `data-ps-refurbishment-spu="${h(product?.code ?? "all")}"`, count);
    const metricCells = (summary, product) =>
      `<td class="ps-number">${detailsButton(product, summary.documentCount)}${planUnit("单")}</td>`
      + refurbishmentRequisitionQuantities.map(([field]) => `<td class="ps-number">${planQuantity(summary[field], "件")}</td>`).join("");
    const allOrders = entries.flatMap(({ orders }) => orders);
    const totalsRow = `<tr class="ps-subtotal"><td class="ps-identity">合计</td>${metricCells(totalsFor(allOrders))}
      ${planSpuActionCell(null, "operating", detailsButton())}</tr>`;
    const headers = refurbishmentLedgerHeaders("翻新请购单", refurbishmentRequisitionQuantities);
    const details = entries.map(({ product, orders }) => ({ product, summary: totalsFor(orders) }));
    const results = board.querySelector("[data-ps-refurbishment-results]");
    function renderPage(page = 1) {
      const size = E("ps-refurbishment-pages", 10);
      const current = Math.max(1, Math.min(page, Math.ceil(entries.length / size)));
      const start = (current - 1) * size;
      const ordered = _r(details, refurbishmentRequisitionSort, (row, key) => row.summary[key]);
      const rows = ordered.slice(start, start + size).map(({ product, summary }) =>
        `<tr><td class="ps-identity">${planOrderProduct(product)}</td>${metricCells(summary, product)}
          ${planSpuActionCell(product, "operating", detailsButton(product))}</tr>`
      );
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      results.innerHTML = table(headers, entries.length ? [totalsRow, ...rows] : [], "ps-refurbishment-table",
        "当前筛选范围暂无翻新请购单。", planTableHeader(headers, refurbishmentRequisitionSort))
        + (entries.length ? tt(entries.length, current, size) : "");
      results.querySelector(".ps-table-wrap").scrollLeft = horizontal;
      Gs(results, refurbishmentRequisitionSort);
      vr(results, (nextPage) => {
        const focused = results.querySelector(".list-pagination").contains(document.activeElement);
        renderPage(nextPage);
        const list = results.querySelector(".ps-table-wrap");
        const top = list.getBoundingClientRect().top - planningHeaderBottom() - 8;
        window.scrollBy({ top, behavior: "instant" });
        if (focused) list.focus({ preventScroll: true });
      }, "ps-refurbishment-pages");
    }
    renderPage();
    results.onclick = (event) => {
      if (handleSupplyChainTableSort(event, results, refurbishmentRequisitionSort, renderPage)) return;
      const button = event.target.closest("[data-ps-refurbishment-spu]");
      if (!button) return;
      const spu = button.dataset.psRefurbishmentSpu;
      const orders = spu === "all" ? allOrders : entries.find(({ product }) => product.code === spu)?.orders;
      if (orders) openPlanOrderDetails(button, orders, "requisition");
    };
  }

  function renderRefurbishmentPurchaseLedger(entries) {
    const results = board.querySelector("#ps-refurbishment-purchase");
    const totalsFor = (orders) => refurbishmentLedgerTotals(orders, refurbishmentPurchaseQuantities);
    const sortGroups = (rows) => _r(rows, refurbishmentPurchaseSort, (row, key) => row.summary[key]);
    const groups = new Map();
    for (const { product, orders } of entries) {
      const skus = new Map();
      for (const order of orders) {
        if (!skus.has(order.sku)) skus.set(order.sku, []);
        skus.get(order.sku).push(order);
      }
      groups.set(product.code, { product, orders, skus, summary: totalsFor(orders) });
    }
    const spuGroups = [...groups.values()];
    const allOrders = spuGroups.flatMap(({ orders }) => orders);
    const totals = totalsFor(allOrders);
    const headers = refurbishmentLedgerHeaders("翻新采购单", refurbishmentPurchaseQuantities);
    const pageExpandButton = spuGroups.length
      ? `<button type="button" class="link ps-spu-expand-page" data-ps-refurbishment-expand-page>展开</button>` : "";
    const expandLabel = (product, expanded) => `${expanded ? "收起" : "展开"}${product.label}的 SKU`;

    function syncPageExpandButton() {
      const button = results.querySelector("[data-ps-refurbishment-expand-page]");
      if (!button) return;
      const expanded = !results.querySelector('[data-ps-refurbishment-expand][aria-expanded="false"]');
      const label = expanded ? "收起" : "展开";
      button.textContent = label;
      button.setAttribute("aria-expanded", String(expanded));
      button.setAttribute("aria-label", `${label}当前页全部 SKU`);
    }

    function setSpuExpanded(button, expanded) {
      const code = button.dataset.psRefurbishmentExpand;
      if (expanded) expandedRefurbishmentSpus.add(code);
      else expandedRefurbishmentSpus.delete(code);
      button.setAttribute("aria-expanded", String(expanded));
      button.setAttribute("aria-label", expandLabel(groups.get(code).product, expanded));
      results.querySelectorAll(`[data-ps-refurbishment-child="${CSS.escape(code)}"]`).forEach((row) => { row.hidden = !expanded; });
    }

    function detailsButton(name, spu = "all", sku = "", count) {
      return refurbishmentOrderButton(`${name}的翻新采购单明细`,
        `data-ps-refurbishment-purchase-orders="${h(spu)}" data-ps-refurbishment-purchase-sku="${h(sku)}"`, count);
    }

    function metricCells(summary, name, spu, sku) {
      return `<td class="ps-number">${detailsButton(name, spu, sku, summary.documentCount)}${planUnit("单")}</td>`
        + refurbishmentPurchaseQuantities.map(([field]) => `<td class="ps-number">${planQuantity(summary[field], "件")}</td>`).join("");
    }

    function groupRows({ product, summary, skus }) {
      const expanded = expandedRefurbishmentSpus.has(product.code);
      const parent = `<tr><td class="ps-identity"><div class="ps-spu-row">
        <button type="button" class="ps-spu-toggle" data-ps-refurbishment-expand="${h(product.code)}"
          aria-expanded="${expanded}" aria-label="${h(expandLabel(product, expanded))}"><span aria-hidden="true">›</span></button>
        ${planOrderProduct(product)}</div></td>${metricCells(summary, product.label, product.code)}
        ${planSpuActionCell(product, "operating", detailsButton(product.label, product.code))}</tr>`;
      const skuGroups = [...skus].sort(([left], [right]) => left.localeCompare(right))
        .map(([sku, orders]) => ({ sku, summary: totalsFor(orders) }));
      const children = sortGroups(skuGroups).map(({ sku, summary }) => `
        <tr class="ps-refurbishment-sku" data-ps-refurbishment-child="${h(product.code)}"${expanded ? "" : " hidden"}>
          <td class="ps-identity">${planSkuIdentity(product, sku)}</td>${metricCells(summary, sku, product.code, sku)}
          ${planSpuActionCell(null, "operating", detailsButton(sku, product.code, sku))}</tr>`).join("");
      return parent + children;
    }

    function renderPage(page = 1) {
      const size = E("ps-refurbishment-purchase-pages", 10);
      const current = Math.max(1, Math.min(page, Math.ceil(spuGroups.length / size)));
      const start = (current - 1) * size;
      const rows = allOrders.length ? [
        `<tr class="ps-subtotal"><td class="ps-identity">合计</td>${metricCells(totals, "全部 SPU")}
          ${planSpuActionCell(null, "operating", detailsButton("全部 SPU"))}</tr>`,
        ...sortGroups(spuGroups).slice(start, start + size).map(groupRows)
      ] : [];
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      const header = planTableHeader(headers, refurbishmentPurchaseSort, null, pageExpandButton);
      results.innerHTML = table(headers, rows, "ps-refurbishment-table", "当前筛选范围暂无翻新采购单。", header)
        + (spuGroups.length ? tt(spuGroups.length, current, size) : "");
      results.querySelector(".ps-table-wrap").scrollLeft = horizontal;
      Gs(results, refurbishmentPurchaseSort);
      syncPageExpandButton();
      if (!spuGroups.length) return;
      vr(results, (nextPage) => {
        const focused = results.querySelector(".list-pagination").contains(document.activeElement);
        renderPage(nextPage);
        const list = results.querySelector(".ps-table-wrap");
        window.scrollBy({ top: list.getBoundingClientRect().top - planningHeaderBottom() - 8, behavior: "instant" });
        if (focused) list.focus({ preventScroll: true });
      }, "ps-refurbishment-purchase-pages");
    }

    renderPage();
    results.onclick = (event) => {
      if (handleSupplyChainTableSort(event, results, refurbishmentPurchaseSort, renderPage)) return;
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-ps-refurbishment-expand-page")) {
        const expanded = button.getAttribute("aria-expanded") === "false";
        results.querySelectorAll("[data-ps-refurbishment-expand]").forEach((toggle) => setSpuExpanded(toggle, expanded));
        syncPageExpandButton();
      } else if (button.dataset.psRefurbishmentExpand) {
        setSpuExpanded(button, button.getAttribute("aria-expanded") === "false");
        syncPageExpandButton();
      } else if (button.dataset.psRefurbishmentPurchaseOrders) {
        const { psRefurbishmentPurchaseOrders: code, psRefurbishmentPurchaseSku: sku } = button.dataset;
        const group = groups.get(code);
        const orders = code === "all" ? allOrders : sku ? group?.skus.get(sku) : group?.orders;
        if (orders?.length) openPlanOrderDetails(button, orders, "purchase", { skuCode: sku });
      }
    };
  }

  function renderRefurbishmentLedgerPeriod(mode, anchor, bounds) {
    const controls = board.querySelector("[data-ps-refurbishment-time]");
    controls.querySelectorAll("[data-ps-refurbishment-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psRefurbishmentMode === mode));
    });
    const monthBased = isMonthBasedPeriod(mode);
    const calendarButton = controls.querySelector("[data-ps-calendar]");
    calendarButton.hidden = monthBased;
    calendarButton.querySelector("[data-ps-effective-range]").textContent = monthBased ? "" : rangeLabel(bounds, true);
    const field = controls.querySelector("[data-ps-refurbishment-period]");
    const active = document.activeElement;
    const focus = field.contains(active) ? (active.hasAttribute("data-ps-year") ? "[data-ps-year]" : "[data-ps-period]") : "";
    field.hidden = !monthBased;
    field.innerHTML = monthBased ? periodDropdowns(mode, anchor) : "";
    if (focus) field.querySelector(focus)?.focus({ preventScroll: true });
  }

  function shiftProcurementTime(time, days) {
    return q(time.slice(0, 10), days) + time.slice(10);
  }

  function sampleRefurbishmentCycleLine(order) {
    // 为现有演示采购单补充带时间的演示交付批次。
    const { product, time, purchasedUnits, deliveredUnits, deliveryCount } = order;
    const seed = sampleRefurbishmentSeed(time.slice(0, 10), product);
    const variant = seed % 2;
    const receipts = [{ time: shiftProcurementTime(time, 8 + seed % 8), units: deliveredUnits, deliveryCount }];
    const completionDay = variant === 0 ? 18 + seed % 11 : [27, refurbishmentDeliveryDays, 38, null][Math.floor(seed / 2) % 4];
    if (completionDay !== null && deliveredUnits < purchasedUnits) {
      receipts.push({ time: shiftProcurementTime(time, completionDay), units: purchasedUnits - deliveredUnits, deliveryCount: 1 });
    }
    return { ...order, receipts };
  }

  function assessRefurbishmentPurchase(line, asOf) {
    const deadlineDate = q(line.time.slice(0, 10), refurbishmentDeliveryDays);
    const receipts = line.receipts.filter(({ time }) => time >= line.time && time <= asOf)
      .sort((a, b) => a.time.localeCompare(b.time));
    let delivered = 0;
    let completedAt = "";
    for (const receipt of receipts) {
      delivered += receipt.units;
      if (!completedAt && delivered >= line.purchasedUnits) completedAt = receipt.time;
    }
    const completedDate = completedAt.slice(0, 10);
    const assessmentDate = completedDate || asOf.slice(0, 10);
    const deliveredUnits = Math.min(line.purchasedUnits, delivered);
    return {
      ...line, deadlineDate, completedAt, deliveredUnits,
      undeliveredUnits: line.purchasedUnits - deliveredUnits,
      deliveryCount: Di(receipts, "deliveryCount"),
      onTime: Boolean(completedDate && completedDate <= deadlineDate),
      overdueDays: Math.max(0, dayNumber(assessmentDate) - dayNumber(deadlineDate))
    };
  }

  function summarizeRefurbishmentCycle(purchases, asOf) {
    const asOfDate = asOf.slice(0, 10);
    const purchaseSkuLines = new Map();
    for (const purchase of purchases) {
      const key = JSON.stringify([purchase.number, purchase.sku]);
      const previous = purchaseSkuLines.get(key);
      if (previous) {
        previous.purchasedUnits += purchase.purchasedUnits;
        previous.receipts.push(...purchase.receipts);
      } else {
        purchaseSkuLines.set(key, { ...purchase, receipts: [...purchase.receipts] });
      }
    }
    const detailGroups = new Map();
    const purchaseSkuAssessments = [];
    let onTimePurchaseSkuCount = 0;
    for (const purchase of purchaseSkuLines.values()) {
      const line = assessRefurbishmentPurchase(purchase, asOf);
      purchaseSkuAssessments.push(line);
      if (line.onTime) onTimePurchaseSkuCount++;
      const key = JSON.stringify([line.sku, line.time]);
      if (!detailGroups.has(key)) detailGroups.set(key, []);
      detailGroups.get(key).push(line);
    }
    const rows = [...detailGroups.values()].map((lines) => {
      const [{ sku, product, time, deadlineDate }] = lines;
      const completedAt = lines.every((line) => line.completedAt)
        ? lines.reduce((latest, line) => line.completedAt > latest ? line.completedAt : latest, "")
        : "";
      const onTime = lines.every((line) => line.onTime);
      const status = onTime ? ["green", "按时交齐"]
        : completedAt ? ["red", "超期交齐"]
        : asOfDate <= deadlineDate ? ["orange", "未到期"] : ["red", "超期未交齐"];
      return {
        sku, product, time, deadlineDate, completedAt, status,
        orders: lines,
        orderNumbers: lines.map((line) => line.number),
        purchasedUnits: Di(lines, "purchasedUnits"),
        deliveredUnits: Di(lines, "deliveredUnits")
      };
    }).sort((a, b) => b.time.localeCompare(a.time) || a.sku.localeCompare(b.sku));
    return {
      rows,
      purchaseSkuAssessments,
      duePurchaseSkuCount: purchaseSkuLines.size,
      onTimePurchaseSkuCount
    };
  }

  function getRefurbishmentCycle(bounds) {
    const asOf = planDataClock.format(new Date());
    // Shift the entire assessment window back to find purchases with deadlines in the selected period.
    const firstPurchaseDate = q(bounds.start, -refurbishmentDeliveryDays);
    const purchaseBounds = {
      start: firstPurchaseDate < firstDate ? firstDate : firstPurchaseDate,
      cutoff: minimum(q(bounds.end, -refurbishmentDeliveryDays), asOf.slice(0, 10))
    };
    const purchases = collectRefurbishmentOrders(purchaseBounds).flatMap(({ orders }) =>
      orders.filter((order) => order.time <= asOf).map(sampleRefurbishmentCycleLine)
    );
    return summarizeRefurbishmentCycle(purchases, asOf);
  }
  Object.assign(window.__PB_MANAGEMENT_RUNTIME__, { getRefurbishmentCycle, refurbishmentDeliveryDays });

  const refurbishmentCycleSort = {};

  function renderRefurbishmentCycle() {
    const panel = board.querySelector("#ps-refurbishment-cycle");
    const controls = board.querySelector("[data-ps-refurbishment-cycle-time]");
    const { mode, anchor } = refurbishmentCycleFilters;
    const { rows, duePurchaseSkuCount, onTimePurchaseSkuCount } = getRefurbishmentCycle(periodBounds(mode, anchor));

    controls.querySelectorAll("[data-ps-refurbishment-cycle-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psRefurbishmentCycleMode === mode));
    });
    const field = controls.querySelector("[data-ps-refurbishment-cycle-period]");
    const year = anchor.slice(0, 4);
    if (field.dataset.mode !== mode || field.dataset.year !== year) {
      const focusedYear = field.querySelector("[data-ps-year]") === document.activeElement;
      field.innerHTML = periodDropdowns(mode, anchor);
      field.dataset.mode = mode;
      field.dataset.year = year;
      if (focusedYear) field.querySelector("[data-ps-year]").focus({ preventScroll: true });
    }

    const indicators = [
      ["应交付SKU采购单数", planQuantity(duePurchaseSkuCount, "个")],
      ["已交付SKU采购单数", planQuantity(onTimePurchaseSkuCount, "个")],
      ["翻新闭环率", duePurchaseSkuCount ? planQuantity(onTimePurchaseSkuCount / duePurchaseSkuCount * 100, "%", metricNumber) : "—"]
    ];
    panel.querySelector(".ps-kpis").innerHTML = indicators.map(([label, value]) =>
      `<article class="ps-kpi"><span class="ps-kpi-label">${label}</span><strong class="num">${value}</strong></article>`
    ).join("");
    const headers = [
      ["SKU", "ps-identity"], ["采购时间"],
      ["采购下单量", "ps-number", "", "purchasedUnits"],
      ["已交付", "ps-number", "", "deliveredUnits"],
      ["未交付", "ps-number", "", "undeliveredUnits"],
      ["考核交付时间", "", `采购日期加 ${refurbishmentDeliveryDays} 个自然日。截止日当天交齐计为按时。`],
      ["交付完成时间"], ["交付状态"], ["操作", "pb-spu-operation"]
    ];
    const timeCell = (time, label = time) => time ? `<time datetime="${h(time.replace(" ", "T") + "+08:00")}">${h(label)}</time>` : "—";
    const results = panel.querySelector("[data-ps-refurbishment-cycle-results]");
    function renderPage(page = 1) {
      const size = E("ps-refurbishment-cycle-pages", 10);
      const current = Math.max(1, Math.min(page, Math.ceil(rows.length / size)));
      const start = (current - 1) * size;
      const ordered = _r(rows, refurbishmentCycleSort, (row, key) =>
        key === "undeliveredUnits" ? row.purchasedUnits - row.deliveredUnits : row[key]);
      const pageRows = ordered.slice(start, start + size).map((row) => {
        const [tone, status] = row.status;
        const orderCodes = row.orderNumbers.map((number) => `<small>${planPurchaseCode(number)}</small>`).join("");
        const view = refurbishmentOrderButton(`${row.sku}的翻新采购单明细`,
          `data-ps-refurbishment-cycle-order-time="${h(row.time)}" data-ps-refurbishment-cycle-sku="${h(row.sku)}"`);
        return `<tr><td class="ps-identity">${planOrderProduct({ ...row.product, code: row.sku }, "SKU码")}</td>
          <td>${timeCell(row.time, row.time.slice(0, 10))}${orderCodes}</td>
          <td class="ps-number">${planQuantity(row.purchasedUnits, "件")}</td>
          <td class="ps-number">${planQuantity(row.deliveredUnits, "件")}</td>
          <td class="ps-number">${planQuantity(row.purchasedUnits - row.deliveredUnits, "件")}</td>
          <td><time datetime="${h(row.deadlineDate)}">${h(row.deadlineDate)}</time></td>
          <td>${timeCell(row.completedAt)}</td>
          <td><span class="tag ${tone}">${status}</span></td>${planSpuActionCell(null, "operating", view)}</tr>`;
      });
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      results.innerHTML = table(headers, pageRows, "ps-refurbishment-cycle-table", "当前考核期暂无应交付的翻新采购单。",
        planTableHeader(headers, refurbishmentCycleSort)) + (rows.length ? tt(rows.length, current, size) : "");
      const list = results.querySelector(".ps-table-wrap");
      list.scrollLeft = horizontal;
      Gs(results, refurbishmentCycleSort);
      vr(results, (nextPage) => {
        const focused = results.querySelector(".list-pagination").contains(document.activeElement);
        renderPage(nextPage);
        const nextList = results.querySelector(".ps-table-wrap");
        window.scrollBy({ top: nextList.getBoundingClientRect().top - planningHeaderBottom() - 8, behavior: "instant" });
        if (focused) nextList.focus({ preventScroll: true });
      }, "ps-refurbishment-cycle-pages");
    }
    results.onclick = (event) => {
      if (handleSupplyChainTableSort(event, results, refurbishmentCycleSort, renderPage)) return;
      const button = event.target.closest("[data-ps-refurbishment-cycle-order-time]");
      if (!button) return;
      const { psRefurbishmentCycleOrderTime: time, psRefurbishmentCycleSku: sku } = button.dataset;
      const row = rows.find((entry) => entry.time === time && entry.sku === sku);
      if (row) openPlanOrderDetails(button, row.orders, "purchase", { skuCode: sku });
    };
    renderPage();
  }

  function renderActiveRefurbishment() {
    const view = board.querySelector('[data-ps-refurbishment-tab][aria-selected="true"]').dataset.psRefurbishmentTab;
    if (view === "cycle") {
      renderRefurbishmentCycle();
      return;
    }
    const { mode, anchor, ranges } = refurbishmentFilters;
    const bounds = periodBounds(mode, anchor, ranges[mode]);
    const entries = collectRefurbishmentOrders(bounds);
    const visibleEntries = view === "purchase" ? entries.filter(({ orders }) => orders.length) : entries;
    const rows = filterPlanCategory("refurbishment", visibleEntries);
    if (view === "purchase") renderRefurbishmentPurchaseLedger(rows);
    else renderRefurbishmentRequisitionLedger(rows);
    renderRefurbishmentLedgerPeriod(mode, anchor, bounds);
  }

  function selectRefurbishmentTab(activeTab) {
    if (activeTab.getAttribute("aria-selected") === "true") return;
    calendar?.close(false);
    const module = activeTab.closest(".ps-refurbishment");
    for (const tab of activeTab.parentElement.querySelectorAll("[data-ps-refurbishment-tab]")) {
      const selected = tab === activeTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    }
    const view = activeTab.dataset.psRefurbishmentTab;
    const showCycle = view === "cycle";
    module.querySelector("[data-ps-refurbishment-time]").hidden = showCycle;
    module.querySelector('[data-ps-category-group="refurbishment"]').hidden = showCycle;
    module.querySelector("[data-ps-refurbishment-help]").innerHTML =
      planRuleHelp(view === "ledger" ? "ps-refurbishment-help" : `ps-refurbishment-${view}-help`);
    module.querySelector("[data-ps-refurbishment-cycle-time]").hidden = !showCycle;
    renderActiveRefurbishment();
    schedulePlanModuleSync();
  }

  function showPlanOrderDetails(button) {
    const { psOrderMetric: field, psOrderPerson: personId } = button.dataset;
    const { config, key, byPerson } = getReport();
    if (key !== "management") return;
    const group = planningOrderGroups.find((item) => item.requisitionField === field || item.purchaseField === field);
    if (!group) return;
    const people = config.people.filter((person) => personId === "all" || person.id === personId);
    if (!people.length) return;
    const orders = people.flatMap((person) =>
      byPerson.get(person.id).flatMap(({ ordersByMachine }) => ordersByMachine.all));
    openPlanOrderDetails(button, orders, field === group.requisitionField ? "requisition" : "purchase", {
      initialMachineType: group.machineCode || "all",
      showRequisitionMachineType: true
    });
  }

  function openPlanOrderDetails(button, orders, initialTab, {
    skuCode = "", initialMachineType = "", showRequisitionMachineType = false
  } = {}) {
    let machineType = initialMachineType || "all";
    const searchLabel = skuCode ? "搜索产品名称 / SPU码 / SKU码" : "搜索产品名称 / SPU码";
    const purchases = [...orders].sort((left, right) => right.time.localeCompare(left.time));
    const requisitions = purchases.flatMap((purchase) => purchase.linkedRequisitions)
      .sort((left, right) => right.time.localeCompare(left.time));
    const views = {
      requisition: { rows: requisitions, sort: {}, page: 1, dateRange: { start: "", end: "" } },
      purchase: { rows: purchases, sort: {}, page: 1, dateRange: { start: "", end: "" } }
    };
    let active = initialTab;

    board.querySelector("[data-ps-order-selected]")?.removeAttribute("data-ps-order-selected");
    button.setAttribute("data-ps-order-selected", "");
    button.focus({ preventScroll: true });
    V("单据明细", `<div class="ps-drawer ps-order-drawer" data-preserve-terms data-metric-help-disabled data-date-raw>
      <div class="ps-order-filters" role="group" aria-label="单据筛选">
        <div class="ui-search-field unified-input-group">
          <input type="search" class="ui-search-input" data-ps-order-search placeholder="${searchLabel}"
            aria-label="${searchLabel}" autocomplete="off">
          <button type="button" class="ui-search-clear" data-ps-order-search-clear aria-label="清空产品搜索" hidden>×</button>
        </div>
        ${initialMachineType ? `<label class="ps-order-machine-filter">
          <span>产品类型</span>
          <select data-ps-order-machine>
            ${fulfillmentMachineTypes.map(([type, label]) =>
              `<option value="${type}"${type === machineType ? " selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>` : ""}
        <div class="ps-order-date-field">
          <button type="button" class="ps-order-date-trigger" data-ps-order-date
            aria-haspopup="dialog" aria-expanded="false" aria-controls="ps-order-date-popover">
            <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="2"/><path d="M3 7h14M7 10h.01m3 0h.01m3 0h.01M7 13h.01m3 0h.01m3 0h.01"/></svg>
            <span data-ps-order-date-label aria-hidden="true"></span>
            <span data-ps-order-date-start></span>
            <span aria-hidden="true">~</span>
            <span data-ps-order-date-end></span>
          </button>
          <button type="button" class="ps-order-date-clear" data-ps-order-date-clear hidden>
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="m8 8 4 4m0-4-4 4"/></svg>
          </button>
        </div>
      </div>
      <div id="ps-order-details" class="ps-drawer-list"></div>
    </div>`, true);
    const results = b("#ps-order-details");
    const drawer = results.parentElement;
    const search = drawer.querySelector("[data-ps-order-search]");
    const searchClear = drawer.querySelector("[data-ps-order-search-clear]");
    const machineFilter = drawer.querySelector("[data-ps-order-machine]");
    const dateTrigger = drawer.querySelector("[data-ps-order-date]");
    const dateFieldLabel = dateTrigger.querySelector("[data-ps-order-date-label]");
    const dateStart = dateTrigger.querySelector("[data-ps-order-date-start]");
    const dateEnd = dateTrigger.querySelector("[data-ps-order-date-end]");
    const dateClear = drawer.querySelector("[data-ps-order-date-clear]");
    const dateLabel = () => planOrderColumns[active].find(([field]) => field === "time")[1];
    const earliestDate = minimum(firstDate, requisitions.at(-1)?.time.slice(0, 10) ?? firstDate);
    let query = "";
    let searchTimer;
    let datePicker;

    function renderDateFilter() {
      const { start, end } = views[active].dateRange;
      const label = dateLabel();
      dateFieldLabel.textContent = label;
      dateStart.textContent = start || "开始日期";
      dateEnd.textContent = end || "结束日期";
      dateClear.hidden = !start;
      dateTrigger.classList.toggle("has-range", Boolean(start));
      dateTrigger.setAttribute("aria-label", start ? `${label} ${start} 至 ${end}` : `选择${label}范围`);
      dateClear.setAttribute("aria-label", `清空${label}`);
      dateClear.title = `清空${label}`;
    }

    function applyDateRange(start, end) {
      views[active].dateRange = { start, end };
      renderDateFilter();
      renderPage(1);
    }

    function renderPage(page = views[active].page) {
      const view = views[active];
      const columns = showRequisitionMachineType && active === "requisition"
        ? personnelRequisitionColumns
        : planOrderColumns[active];
      const { start: from, end: to } = view.dateRange;
      const matchingProducts = query ? new Set(products.filter(({ label, code }) =>
        normalizeOrderSearch(label).includes(query) || normalizeOrderSearch(code).includes(query)
      )) : null;
      const isFiltered = query || from || machineType !== "all";
      const filtered = isFiltered ? view.rows.filter(({ product, time, machineCode, sku }) => {
        const date = time.slice(0, 10);
        return (machineType === "all" || machineCode === machineType)
          && (!matchingProducts || matchingProducts.has(product) || (skuCode && normalizeOrderSearch(sku || skuCode).includes(query)))
          && (!from || (from <= date && date <= to));
      }) : view.rows;
      const ordered = _r(filtered, view.sort, (row, field) => row[field]);
      const size = E("ps-order-details", 10);
      view.page = Math.min(page, Math.ceil(ordered.length / size) || 1);
      const start = (view.page - 1) * size;
      const rows = ordered.slice(start, start + size).map((row) => `<tr>${columns.map(([field, , unit]) => {
        if (unit) return `<td class="ps-number">${planQuantity(row[field], unit)}</td>`;
        if (field === "product") {
          const identity = skuCode
            ? planOrderProduct({ ...row.product, code: row.sku || skuCode }, "SKU码")
            : planOrderProduct(row.product);
          return `<td class="ps-order-spu-cell">${identity}</td>`;
        }
        if (field === "linkedRequisitions") {
          const numbers = row[field].map(({ number }) => `<span>${h(number)}</span>`).join("");
          return `<td class="ps-document-number">${numbers || "—"}</td>`;
        }
        if (field === "machineCode") {
          const label = fulfillmentMachineTypes.find(([type]) => type === row.machineCode)?.[1];
          return `<td>${h(label ?? "—")}</td>`;
        }
        if (field === "time") {
          const time = active === "purchase" ? row.time.slice(0, 10) : row.time;
          return `<td><time datetime="${h(time.replace(" ", "T"))}">${h(time)}</time></td>`;
        }
        if (field === "number") {
          return `<td class="ps-document-number">${active === "purchase" ? planPurchaseCode(row.number) : h(row.number)}</td>`;
        }
        return `<td>${h(row[field])}</td>`;
      }).join("")}${skuCode ? "" : planSpuActionCell(row.product)}</tr>`);
      const header = `<thead><tr>${columns.map(([field, label, unit]) => {
        if (field === "product") return `<th scope="col" class="ps-order-spu-cell">${h(skuCode ? "SKU名称" : label)}</th>`;
        if (!unit) return `<th scope="col">${h(label)}</th>`;
        return `<th scope="col" class="ps-number">${qd(field, label, view.sort)}</th>`;
      }).join("")}${skuCode ? "" : '<th scope="col" class="pb-spu-operation">操作</th>'}</tr></thead>`;
      const horizontal = results.querySelector(".ps-table-wrap")?.scrollLeft ?? 0;
      const empty = isFiltered ? "暂无符合筛选条件的单据。" : "当前考核期暂无符合条件的单据。";
      const tableColumns = skuCode ? columns : [...columns, ["spuDetail", "操作"]];
      results.innerHTML = table(tableColumns, rows, "ps-order-detail-table", empty, header)
        + tt(ordered.length, view.page, size);
      results.querySelector(".ps-table-wrap").scrollLeft = horizontal;
      Gs(results, view.sort);
      vr(results, renderPage, "ps-order-details");
    }

    function applySearch() {
      clearTimeout(searchTimer);
      if (!drawer.isConnected || b("#overlay").hidden) return;
      searchClear.hidden = !search.value;
      const next = normalizeOrderSearch(search.value);
      if (query === next) return;
      query = next;
      Object.values(views).forEach((view) => { view.page = 1; });
      renderPage(1);
    }
    function queueSearch(event) {
      clearTimeout(searchTimer);
      searchClear.hidden = !search.value;
      if (!event.isComposing) searchTimer = setTimeout(applySearch, 200);
    }
    search.addEventListener("input", queueSearch);
    search.addEventListener("compositionstart", () => clearTimeout(searchTimer));
    search.addEventListener("compositionend", queueSearch);
    searchClear.onclick = () => {
      search.value = "";
      applySearch();
      search.focus({ preventScroll: true });
    };
    machineFilter?.addEventListener("change", () => {
      machineType = machineFilter.value;
      Object.values(views).forEach((view) => { view.page = 1; });
      renderPage(1);
    });
    dateTrigger.onclick = () => {
      if (datePicker) {
        datePicker.close();
        return;
      }
      datePicker = cd(dateTrigger, views[active].dateRange, applyDateRange, {
        id: "ps-order-date-popover", label: `选择${dateLabel()}范围`,
        min: earliestDate, max: cutoff, compact: true, clearable: true,
        onClose: () => { datePicker = null; }
      });
    };
    dateClear.onclick = () => {
      datePicker?.close(false);
      applyDateRange("", "");
      dateTrigger.focus({ preventScroll: true });
    };
    results.onclick = (event) => {
      const { psPurchaseCode, rpSort: field } = event.target.closest("button")?.dataset ?? {};
      if (psPurchaseCode) {
        showPlanPurchaseDetails(psPurchaseCode);
        return;
      }
      if (!field) return;
      Mn(views[active].sort, field);
      renderPage(1);
      results.querySelector(`[data-rp-sort="${field}"]`)?.focus({ preventScroll: true });
    };
    drawer.selectOrderTab = (type, focus) => {
      if (type !== active) {
        datePicker?.close(false);
        active = type;
        drawer.dataset.psOrderTab = type;
        renderDateFilter();
        renderPage();
        b("#dialogbody").scrollTop = 0;
        hd();
      }
      if (focus) it.querySelector(`[data-drawer-tab="${type}"]`)?.focus({ preventScroll: true });
    };
    drawer.dataset.psOrderTab = active;
    renderDateFilter();
    renderPage();
  }

  function showRules(data) {
    const shipping = data.key === "shipping";
    const note = shipping
      ? "日、周指标按所选日期区间汇总，包含起止日。周趋势按周一至周日分组。人工和混合指标按表内日期汇总，入库及时率按同日数据配对。月度汇总优先使用日表，空缺月份使用月表数据。分母为 0 时显示「-」。审单与发货业务日采用北京时间 18:00 切日。"
      : "比例按汇总分子和分母计算。分母为 0 时显示「—」。";
    V(data.config.label + " · 指标口径", `<div class="ps-drawer" data-drawer-no-tabs data-preserve-terms data-metric-help-disabled><p class="ps-note">${note}</p>
      ${table([["指标"], ["定义 / 公式", "ps-description"], ["取数来源"]], data.config.metrics.map((metric) =>
        `<tr><td>${metric.label}</td><td class="ps-description">${h(metric.rule)}</td><td>${h(metric.source)}</td></tr>`))}
    </div>`, true);
  }

  let calendar;
