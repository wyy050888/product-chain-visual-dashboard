  function renderFulfillmentPurchase(data = getReport()) {
    const panel = board.querySelector("#ps-personnel-panel");
    const facts = [...data.byPerson.values()].flat();
    renderFulfillmentPurchaseSummary(panel.querySelector("[data-ps-table]"), facts);
  }

  function renderStats() {
    if (state.department === "shipping"
 && departmentManagementTabs.shipping !== "metrics") {
      shippingTrendResize?.disconnect();
      return;
    }
    const data = getReport();
    if (data.key !== "shipping") shippingTrendResize?.disconnect();
    const panel = board.querySelector("#ps-personnel-panel");
    if (data.key === "fulfillment") {
      renderFulfillmentPurchase(data);
      renderFulfillmentDelivery();
    } else if (data.key === "shipping") {
      renderShippingSummary(panel, data);
    } else {
      renderPlanningPersonnelStats(panel, data);
    }
  }

  const shippingSampleFields = scopeConfig.shipping.metrics
    .filter(({ collection }) => collection !== "manual")
    .map((metric) => metric.collection === "mixed" ? { field: metric.field } : metric);
  const shippingPastMonths = new Map();

  function shippingMonthSnapshot(month, facts) {
    const bounds = periodBounds("month", month + "-01");
    const { totals, days } = summarize(facts, shippingSampleFields);
    return {
      month, totals, cutoff: bounds.cutoff,
      throughCutoff: days === Number(bounds.cutoff.slice(-2)),
      complete: days === Number(bounds.end.slice(-2))
    };
  }

  function shippingMonthSnapshots(data) {
    const factsByMonth = new Map();
    for (const fact of data.shippingRecords) {
      const month = fact.date.slice(0, 7);
      if (!factsByMonth.has(month)) factsByMonth.set(month, []);
      factsByMonth.get(month).push(fact);
    }
    const months = [];
    for (let month = data.bounds.start.slice(0, 7); month <= data.bounds.cutoff.slice(0, 7); month = kn(month, 1)) {
      months.push(shippingMonthSnapshot(month, factsByMonth.get(month) ?? []));
    }
    return months;
  }

  function shippingFactsInRange({ start, cutoff: end }) {
    const facts = [];
    for (let date = start; date <= end; date = q(date, 1)) {
      facts.push(...shippingFactsForDay(date));
    }
    return facts;
  }

  function shippingPastMonth(month) {
    if (!shippingPastMonths.has(month)) {
      const bounds = periodBounds("month", month + "-01");
      shippingPastMonths.set(month, shippingMonthSnapshot(month, shippingFactsInRange(bounds)));
    }
    return shippingPastMonths.get(month);
  }

  function readShippingImportData() {
    let monthly = new Map();
    let monthError = false;
    let dayError = false;
    const days = new Map();
    const daysByMonth = new Map();
    try {
      monthly = readShippingMonthlyMetrics().records;
    } catch {
      monthError = true;
    }
    try {
      for (const record of readShippingDailyMetrics().records.values()) {
        const { date } = record;
        if (date < firstDate || date > cutoff) continue;
        const month = date.slice(0, 7);
        const inboundOnTime = Di(shippingFactsForDay(date), "inboundOnTime");
        const fact = { ...record, inboundOnTime };
        days.set(date, fact);
        if (!daysByMonth.has(month)) daysByMonth.set(month, []);
        daysByMonth.get(month).push(fact);
      }
    } catch {
      dayError = true;
    }
    const dailyMonths = new Map([...daysByMonth].map(([month, facts]) => [month, summarize(facts, shippingImportMetrics)]));
    return { monthly, days, dailyMonths, monthError, dayError };
  }

  function summarizeShippingDailyImport({ start, cutoff: end }, days) {
    const facts = [];
    if (days.size) {
      for (let date = start; date <= end; date = q(date, 1)) {
        const record = days.get(date);
        if (record) facts.push(record);
      }
    }
    return summarize(facts, shippingImportMetrics);
  }

  function shippingMetricCoverage(metric, months, imported) {
    const automatic = metric.collection === "automatic";
    const needsImport = !automatic;
    const needsAutomatic = automatic || metric.collection === "mixed";
    const covered = [];
    const pendingImport = [];
    const pendingSync = [];
    const dailyCoverage = new Map();
    let numerator = 0;
    let denominator = 0;
    for (const snapshot of months) {
      const { month, totals } = snapshot;
      const daily = needsImport && imported.dailyMonths.get(month);
      if (daily) {
        numerator += daily.totals[metric.field];
        denominator += daily.totals[metric.denominator];
        dailyCoverage.set(month, daily.days);
        covered.push(month);
        continue;
      }
      const record = imported.monthly.get(shippingMonthlyRecordKey(month, metric.field));
      const automaticReady = automatic ? snapshot.throughCutoff : snapshot.complete;
      const left = needsAutomatic ? (automaticReady ? totals[metric.field] : undefined) : record?.numerator;
      const right = needsImport ? record?.denominator : automaticReady ? totals[metric.denominator] : undefined;
      if (needsImport && !record) pendingImport.push(month);
      if (needsAutomatic && (!automaticReady || !Number.isFinite(left) || (!needsImport && !Number.isFinite(right)))) {
        pendingSync.push(month);
      }
      if (!Number.isFinite(left) || !Number.isFinite(right)) continue;
      covered.push(month);
      numerator += left;
      denominator += right;
    }
    return {
      value: covered.length && denominator > 0 ? numerator / denominator * 100 : null,
      covered, pendingImport, pendingSync, dailyCoverage
    };
  }

  function shippingCoverageStatus(metric, coverage, months, monthView, imported) {
    if ((imported.dayError || imported.monthError) && metric.collection !== "automatic" && !coverage.covered.length) {
      return { label: "导入台账读取失败", details: [], pending: true };
    }
    if (metric.collection === "automatic" && coverage.value !== null) {
      return { label: "", details: [], pending: false };
    }
    const { covered, pendingImport, pendingSync, dailyCoverage } = coverage;
    const pending = pendingImport.length > 0 || pendingSync.length > 0;
    const details = [];
    const monthLabel = (month) => Number(month.slice(5)) + " 月";
    const monthList = (values) => values.map((month) => Number(month.slice(5))).join("、") + " 月";
    let label = "";
    if (monthView && months.length) {
      const snapshot = months[0];
      const month = monthLabel(snapshot.month);
      const days = dailyCoverage.get(snapshot.month);
      if (days) label = "已导入 " + days + " 天";
      else if (pendingImport.length) label = "待导入 · " + month;
      else if (pendingSync.length) label = "待同步 · " + month;
      else if (metric.collection === "automatic") label = "同步数据截至 " + shortDate(snapshot.cutoff);
      else label = month + (metric.collection === "mixed" ? "数据已齐" : "已导入");
      if (metric.collection === "mixed" && pendingSync.length) {
        details.push(snapshot.throughCutoff ? "自动侧截至 " + shortDate(snapshot.cutoff) + "，待整月数据齐全" : "自动侧待同步");
      }
      if (metric.collection === "mixed" && !pendingImport.length && pendingSync.length) details.push("人工侧已导入");
    } else {
      if (covered.length) details.push("覆盖月份 " + monthList(covered));
      if (dailyCoverage.size) details.push("日表覆盖 " + [...dailyCoverage.values()].reduce((sum, days) => sum + days, 0) + " 天");
      const missing = [
        pendingImport.length ? "待导入 " + monthList(pendingImport) : "",
        pendingSync.length ? "待同步 " + monthList(pendingSync) : ""
      ].filter(Boolean);
      if (missing.length) details.push("缺失月份 · " + missing.join(" · "));
    }
    return { label, details, pending };
  }

  const shippingTrendPeriods = {
    day: { span: 1, count: 7, label: "日度走势" },
    week: { span: 7, count: 6, label: "周度走势" },
    month: { span: 1, count: 6, label: "月度走势" },
    quarter: { span: 3, count: 4, label: "季度走势" },
    year: { span: 12, count: 3, label: "年度走势" }
  };
  const shippingTrendStyles = [
    { color: "#1677ff", dash: [] },
    { color: "#8072f9", dash: [7, 4] },
    { color: "#279cc9", dash: [] },
    { color: "#009a29", dash: [3, 3] },
    { color: "#c88908", dash: [7, 4] },
    { color: "#e56570", dash: [] },
    { color: "#63748d", dash: [8, 3, 2, 3] }
  ];
  const shippingVisibleMetrics = new Set(scopeConfig.shipping.metrics.map(({ field }) => field));
  let shippingTrendResize;

  function shippingTrendBuckets(data, grain) {
    const { span, count } = shippingTrendPeriods[grain];
    const buckets = [];
    if (!data.monthly) {
      if (personnelPeriods.shipping.ranges[grain]) {
        const groups = new Map();
        for (const fact of data.shippingRecords) {
          const start = grain === "day" ? fact.date : weekMonday(fact.date);
          if (!groups.has(start)) groups.set(start, []);
          groups.get(start).push(fact);
        }
        for (const [periodStart, facts] of groups) {
          const start = periodStart < data.bounds.start ? data.bounds.start : periodStart;
          const end = minimum(q(periodStart, span - 1), data.bounds.cutoff);
          const bounds = { start, cutoff: end };
          buckets.push({
            label: shortDate(start).slice(3), title: rangeLabel(bounds), current: end === data.bounds.cutoff,
            bounds, summary: summarize(facts, shippingSampleFields)
          });
        }
        return buckets;
      }
      for (let offset = count - 1; offset >= 0; offset--) {
        const anchor = q(data.bounds.cutoff, -offset * span);
        if (anchor < firstDate) continue;
        const bounds = offset ? periodBounds(grain, anchor) : data.bounds;
        const label = bounds.start.slice(5).replace("-", "/");
        const summary = offset ? summarize(shippingFactsInRange(bounds), shippingSampleFields) : null;
        buckets.push({ label, title: rangeLabel(bounds), current: offset === 0, bounds, summary });
      }
      return buckets;
    }

    const start = data.bounds.start.slice(0, 7);
    const currentYear = start.slice(0, 4);
    for (let offset = count - 1; offset >= 0; offset--) {
      const periodMonth = kn(start, -offset * span);
      if (periodMonth < firstDate.slice(0, 7)) continue;
      const [year, month] = periodMonth.split("-");
      const label = grain === "year" ? year + " 年"
        : grain === "quarter" ? year.slice(2) + "年 Q" + Math.ceil(Number(month) / 3)
        : year === currentYear ? Number(month) + " 月" : year.slice(2) + "/" + month;
      const bounds = offset ? periodBounds(grain, periodMonth + "-01") : data.bounds;
      const months = offset ? Array.from({ length: span }, (_, index) => shippingPastMonth(kn(periodMonth, index))) : [];
      buckets.push({ label, title: rangeLabel(bounds), current: offset === 0, months });
    }
    return buckets;
  }

  function shippingTrendSeries(entries, buckets, monthly, imported) {
    const dailySummaries = monthly ? [] :
      buckets.map(({ bounds }) => summarizeShippingDailyImport(bounds, imported.days));
    return entries.map(({ metric, result }, index) => {
      const values = buckets.map((bucket, point) => {
        if (!monthly && metric.collection !== "automatic") return measure(metric, dailySummaries[point], false).value;
        if (bucket.summary) return measure(metric, bucket.summary, false).value;
        if (bucket.current) return result.value;
        return shippingMetricCoverage(metric, bucket.months, imported).value;
      });
      return { metric, values, ...shippingTrendStyles[index] };
    });
  }

  function shippingTrendTicks(series) {
    const values = series.flatMap((item) => item.values).filter(Number.isFinite);
    if (!values.length) return [];
    const low = Math.min(...values);
    const high = Math.max(...values);
    const desiredStep = Math.max(2, high - low) / 4;
    const magnitude = 10 ** Math.floor(Math.log10(desiredStep));
    const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= desiredStep);
    const lower = Math.max(0, Math.floor((low - step / 2) / step));
    const upper = Math.max(lower + 3, Math.ceil((high + step / 2) / step));
    return Array.from({ length: upper - lower + 1 }, (_, index) => (upper - index) * step);
  }

  function drawShippingTrend(canvas, series, count, ticks, focusIndex) {
    const { width, height } = canvas.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(scale, scale);
    const styles = getComputedStyle(canvas);
    const gridColor = styles.getPropertyValue("--ps-line").trim() || "#e5eaf2";
    const low = ticks.at(-1);
    const high = ticks[0];
    const gridY = (value) => (high - value) / (high - low) * (height - 2) + 1;
    const gridX = (index) => width * (index + .5) / count;
    context.strokeStyle = gridColor;
    for (const tick of ticks) {
      const y = gridY(tick);
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    const highlighted = focusIndex ?? count - 1;
    const selectedX = gridX(highlighted);
    context.setLineDash([4, 4]);
    context.strokeStyle = "#9aabc1";
    context.beginPath();
    context.moveTo(selectedX, 0);
    context.lineTo(selectedX, height);
    context.stroke();

    context.lineCap = "round";
    context.lineJoin = "round";
    for (const { color, dash, values } of series) {
      const points = values.map((value, index) => Number.isFinite(value)
        ? { x: gridX(index), y: gridY(value) } : null);
      const path = trendRuns(points).map(smoothTrendPath).join(" ");
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.setLineDash(dash);
      if (path) context.stroke(new Path2D(path));
      context.setLineDash([]);
      points.forEach((point, index) => {
        if (!point) return;
        const highlightedPoint = index === highlighted;
        if (!highlightedPoint && count > 14 && (points[index - 1] || points[index + 1])) return;
        context.beginPath();
        context.arc(point.x, point.y, highlightedPoint ? 4.5 : 2.5, 0, Math.PI * 2);
        context.fillStyle = highlightedPoint ? color : "#fff";
        context.fill();
        context.lineWidth = 1.5;
        context.strokeStyle = highlightedPoint ? "#fff" : color;
        context.stroke();
      });
    }
  }

  function shippingSeriesSwatch({ color, dash }) {
    return `<span class="ps-shipping-swatch${dash.length ? " is-dashed" : ""}" style="--series-color:${color}" aria-hidden="true"></span>`;
  }

  function renderShippingTrend(trend, buckets, series) {
    const chart = trend.querySelector("#ps-shipping-chart");
    const legend = trend.querySelector(".ps-shipping-legend");
    function paint() {
      shippingTrendResize?.disconnect();
      const selected = series.filter(({ metric }) => shippingVisibleMetrics.has(metric.field));
      for (const button of legend.querySelectorAll("[data-ps-trend-metric]")) {
        button.setAttribute("aria-pressed", String(shippingVisibleMetrics.has(button.dataset.psTrendMetric)));
      }
      const notes = [];
      const missing = selected.filter(({ values }) => values.every((value) => value === null));
      if (missing.length) notes.push(missing.map(({ metric }) => metric.label).join("、") + "暂无趋势数据");
      const note = notes.length ? `<p class="ps-shipping-trend-note">${notes.map(h).join(" · ")}</p>` : "";
      const ticks = shippingTrendTicks(selected);
      if (!ticks.length) {
        chart.innerHTML = `<div class="ps-shipping-trend-empty">${selected.length ? "所选指标暂无趋势数据" : "选择指标标签查看走势"}</div>${note}`;
        return;
      }
      const valuesAt = (index) => selected.map(({ metric, values }) =>
        metric.label + " " + (values[index] === null ? "暂无数据" : metricValue(metric, { value: values[index] })));
      const tickCount = Math.min(7, buckets.length);
      const sampled = tickCount < buckets.length;
      const tickIndices = Array.from({ length: tickCount }, (_, index) =>
        sampled ? Math.round(index * (buckets.length - 1) / (tickCount - 1)) : index);
      chart.innerHTML = `<div class="ps-shipping-chart-frame">
        <div class="ps-shipping-plot-scroll"><div class="ps-shipping-plot" style="--ps-period-count:${tickCount}">
          <div class="ps-shipping-axis" aria-label="纵轴 ${qty.format(ticks.at(-1))}% 至 ${qty.format(ticks[0])}%">
            ${ticks.map((tick, index) =>
              `<span style="--ps-axis-position:${index / (ticks.length - 1) * 100}%">${qty.format(tick)}%</span>`).join("")}
          </div>
          <div class="ps-shipping-chart-area"><canvas aria-hidden="true"></canvas></div>
          <ol class="ps-shipping-period-points${sampled ? " is-sampled" : ""}" aria-label="各期指标值">
            ${tickIndices.map((index) => {
              const { label, title, current } = buckets[index];
              return `<li style="--ps-tick-position:${(index + .5) / buckets.length * 100}%">
                <button type="button" data-ps-trend-point="${index}" data-current="${current}"
                  aria-label="${h([title, ...valuesAt(index)].join("，"))}">${h(label)}</button></li>`;
            }).join("")}
          </ol>
        </div></div>
        <div class="ps-shipping-chart-tooltip" aria-hidden="true" hidden></div>
      </div>${note}`;
      const frame = chart.querySelector(".ps-shipping-chart-frame");
      const viewport = frame.querySelector(".ps-shipping-plot-scroll");
      const canvas = frame.querySelector("canvas");
      const axis = frame.querySelector(".ps-shipping-period-points");
      const tooltip = frame.querySelector(".ps-shipping-chart-tooltip");
      let activeIndex = null;
      let activeTick;
      const draw = () => drawShippingTrend(canvas, selected, buckets.length, ticks, activeIndex);
      const placeTip = () => {
        if (activeIndex === null) return;
        const { left, width } = canvas.getBoundingClientRect();
        const x = left - frame.getBoundingClientRect().left + width * (activeIndex + .5) / buckets.length;
        const tipWidth = tooltip.offsetWidth;
        const maxLeft = Math.max(0, frame.clientWidth - tipWidth);
        const side = x + tipWidth + 12 <= frame.clientWidth ? x + 12 : x - tipWidth - 12;
        tooltip.style.left = Math.max(0, Math.min(side, maxLeft)) + "px";
      };
      const showPoint = (index) => {
        if (activeIndex === index) return;
        activeIndex = index;
        activeTick?.classList.remove("is-active");
        activeTick = index === null ? null : axis.querySelector(`[data-ps-trend-point="${index}"]`);
        activeTick?.classList.add("is-active");
        tooltip.hidden = index === null;
        if (index !== null) {
          tooltip.innerHTML = `<strong>${h(buckets[index].title)}</strong><dl>${selected.map((item) =>
            `<div><dt>${shippingSeriesSwatch(item)}${h(item.metric.label)}</dt>
                 <dd>${metricValue(item.metric, { value: item.values[index] })}</dd></div>`).join("")}</dl>`;
          placeTip();
        }
        draw();
      };
      const showCursorPoint = (event) => {
        const { left, width } = canvas.getBoundingClientRect();
        const index = Math.floor((event.clientX - left) / width * buckets.length);
        showPoint(Math.max(0, Math.min(buckets.length - 1, index)));
      };
      canvas.onpointermove = showCursorPoint;
      canvas.onclick = showCursorPoint;
      canvas.onpointerleave = () => showPoint(null);
      const showTickPoint = (event) => {
        const tick = event.target.closest("[data-ps-trend-point]");
        if (tick) showPoint(Number(tick.dataset.psTrendPoint));
      };
      axis.addEventListener("focusin", showTickPoint);
      axis.addEventListener("focusout", (event) => {
        if (!axis.contains(event.relatedTarget)) showPoint(null);
      });
      axis.addEventListener("click", showTickPoint);
      frame.onkeydown = (event) => { if (event.key === "Escape") showPoint(null); };
      viewport.onscroll = placeTip;
      draw();
      shippingTrendResize = new ResizeObserver(() => { draw(); placeTip(); });
      shippingTrendResize.observe(canvas);
    }
    legend.onclick = (event) => {
      const field = event.target.closest("[data-ps-trend-metric]")?.dataset.psTrendMetric;
      if (!field) return;
      if (shippingVisibleMetrics.has(field)) shippingVisibleMetrics.delete(field);
      else shippingVisibleMetrics.add(field);
      paint();
    };
    paint();
  }

  function renderShippingSummary(panel, data) {
    const grain = personnelPeriods.shipping.mode;
    const months = data.monthly ? shippingMonthSnapshots(data) : [];
    const summary = data.monthly ? null : summarize(data.shippingRecords, shippingSampleFields);
    const imported = readShippingImportData();
    const daily = data.monthly ? null : summarizeShippingDailyImport(data.bounds, imported.days);
    const entries = data.config.metrics.map((metric) => {
      if (!data.monthly) {
        const automatic = metric.collection === "automatic";
        const label = automatic ? "" : daily.days ? "已导入 " + daily.days + " 天"
          : imported.dayError ? "导入台账读取失败" : "待导入";
        return {
          metric,
          result: measure(metric, automatic ? summary : daily, false),
          status: { label, details: [], pending: !automatic && !daily.days }
        };
      }
      const result = shippingMetricCoverage(metric, months, imported);
      const status = shippingCoverageStatus(metric, result, months, grain === "month", imported);
      return { metric, result, status };
    });
    const automaticUpdate = shippingSampleUpdatedAt ? `<span class="ps-shipping-status" title="数据更新时间（北京时间）">
      数据更新至：<time data-date-raw datetime="${shippingSampleUpdatedAt.toISOString()}">${planDataClock.format(shippingSampleUpdatedAt)}</time>
    </span>` : "";
    const rows = entries.map(({ metric, result, status }) => {
      const empty = result.value === null;
      const rate = Math.max(0, Math.min(100, result.value ?? 0));
      const statusLabel = status.label || (status.pending ? "待补数据" : "");
      return `<div class="ps-shipping-row" data-ps-shipping-metric="${h(metric.field)}" data-empty="${empty}">
        <span class="ps-shipping-row-copy">
          <span class="ps-kpi-label">${h(metric.label)}</span>
          ${metric.collection === "automatic" && !empty ? automaticUpdate : ""}
          ${statusLabel ? `<span class="ps-shipping-status" data-pending="${status.pending}"
            title="${h([status.label, ...status.details].filter(Boolean).join(" · "))}">${h(statusLabel)}</span>` : ""}
        </span>
        <span class="ps-shipping-readout">
          <strong class="num">${metricValue(metric, result, { card: true })}</strong>
          <span class="ps-shipping-meter" aria-hidden="true">${empty ? "" : `<span style="--ps-shipping-rate:${rate}%"></span>`}</span>
        </span>
      </div>`;
    }).join("");
    const buckets = shippingTrendBuckets(data, grain);
    const series = shippingTrendSeries(entries, buckets, data.monthly, imported);
    const displayPeriod = data.monthly ? buckets.at(-1)?.label ?? "" : rangeLabel(data.bounds, true);
    const host = panel.querySelector("[data-ps-table]");
    host.innerHTML = `<div class="ps-shipping-dashboard">
      <section class="ps-shipping-kpis" aria-label="发货关键指标">
        <header class="ps-shipping-overview-head">
          <button type="button" class="btn small" data-ps-rules>指标口径</button>
          <span class="ps-shipping-overview-period" data-date-raw>${h(displayPeriod)}</span>
        </header>
        <div class="ps-shipping-rows">${rows}</div>
      </section>
      <section class="ps-shipping-trend" id="ps-shipping-trend" aria-labelledby="ps-shipping-trend-title">
        <header class="ps-shipping-trend-head"><h4 id="ps-shipping-trend-title">${shippingTrendPeriods[grain].label}</h4></header>
        <div class="ps-shipping-legend" role="group" aria-label="显示指标">${series.map((item) =>
          `<button type="button" data-ps-trend-metric="${item.metric.field}" aria-controls="ps-shipping-chart"
              style="--series-color:${item.color}">${shippingSeriesSwatch(item)}${h(item.metric.label)}</button>`).join("")}
        </div>
        <div id="ps-shipping-chart"></div>
      </section>
    </div>`;
    renderShippingTrend(host.querySelector("#ps-shipping-trend"), buckets, series);
  }

  const planningPersonnelSort = {};

  function renderPlanningPersonnelStats(panel, data) {
    const { byPerson, config, monthly } = data;
    const { people: personnel, metrics } = config;
    const valuesFor = (records) => {
      const summary = summarize(records, metrics);
      return Object.fromEntries(metrics.map((metric) => [metric.field, measure(metric, summary, monthly)]));
    };
    const totals = valuesFor([...byPerson.values()].flat());
    const personnelRows = personnel.map((person) => ({ person, values: valuesFor(byPerson.get(person.id)) }));
    const headers = [["姓名/岗位", "ps-identity"], ...metrics.map((metric) => [metric.label, "ps-number"])];
    const cellMarkup = (values, person) => metrics.map((metric) => {
      const value = values[metric.field];
      const formatted = metricValue(metric, value, { showUnit: false });
      if (value.value != null) {
        const label = `查看${person?.name ?? "合计"}的${metric.label}明细，共 ${formatted} 单`;
        return `<td class="ps-number"><button type="button" class="link ps-order-number" aria-haspopup="dialog"
          data-ps-order-person="${person?.id ?? "all"}" data-ps-order-metric="${metric.field}" aria-label="${h(label)}">${formatted}</button>${planUnit(metric.unit)}</td>`;
      }
      return `<td class="ps-number">${formatted}</td>`;
    }).join("");
    const results = panel.querySelector("[data-ps-table]");
    function paint() {
      const rows = _r(personnelRows, planningPersonnelSort, (row, key) => row.values[key].value)
        .map(({ person, values }) => `<tr><td class="ps-identity"><strong>${h(person.name)}</strong><small>${h(person.role)}</small></td>
          ${cellMarkup(values, person)}</tr>`);
      if (personnel.length > 1) rows.push(`<tr class="ps-subtotal"><td class="ps-identity">合计</td>${cellMarkup(totals)}</tr>`);
      const groupedHeader = `<colgroup span="1"></colgroup>
        ${planningOrderGroups.map(({ metrics }) => `<colgroup span="${metrics.length}"></colgroup>`).join("")}
        <thead><tr><th scope="col" rowspan="2" class="ps-identity">姓名/岗位</th>
          ${planningOrderGroups.map(({ label, metrics }) => `<th scope="colgroup" colspan="${metrics.length}">${label}</th>`).join("")}</tr>
        <tr>${metrics.map(({ field, label }) => `<th scope="col" class="ps-number">${qd(field, label, planningPersonnelSort)}</th>`).join("")}</tr></thead>`;
      results.innerHTML = table(headers, rows, "ps-order-counts", undefined, groupedHeader);
      Gs(results, planningPersonnelSort);
      // 三个部门共用外层容器，排序事件随本部门的表格一起解绑。
      results.querySelector("table").onclick = (event) => handleSupplyChainTableSort(event, results, planningPersonnelSort, paint);
    }
    paint();
  }

  function periodDropdowns(mode, anchor, firstYear = Number(firstDate.slice(0, 4))) {
    const options = (values, selected, describe) => values.map((item) => `<option value="${item}" ${item === selected ? "selected" : ""}>${describe(item)}</option>`).join("");
    const year = Number(anchor.slice(0, 4));
    const month = Number(anchor.slice(5, 7));
    const quarter = mode === "quarter";
    const value = quarter ? Math.ceil(month / 3) : month;
    const years = Array.from({ length: Number(cutoff.slice(0, 4)) - firstYear + 1 }, (_, i) => Number(cutoff.slice(0, 4)) - i);
    const lastMonth = year === years[0] ? Number(cutoff.slice(5, 7)) : 12;
    const slots = Array.from({ length: quarter ? Math.ceil(lastMonth / 3) : lastMonth }, (_, i) => i + 1);
    return `<select data-ps-year aria-label="统计年份">${options(years, year, (number) => number + " 年")}</select>
      ${mode === "year" ? "" : `<select data-ps-period aria-label="${quarter ? "统计季度" : "统计月份"}">${options(slots, value, (number) => quarter ? "Q" + number : number + " 月")}</select>`}`;
  }

  function dropdownAnchor(field, mode, currentAnchor) {
    const [year, slot] = field.querySelectorAll("select");
    const month = mode === "year" ? Number(currentAnchor.slice(5, 7))
      : Number(slot.value) * (mode === "quarter" ? 3 : 1);
    return minimum(Kt(new Date(Date.UTC(Number(year.value), month, 0))), cutoff);
  }

  const rangeLabel = ({ start, cutoff: end }, showBothDates = false) =>
    shortDate(start) + (showBothDates || start !== end ? " — " + shortDate(end) : "");

  function planPeriodCalendarButton(scope, rangeId) {
    return `<button type="button" class="risk-date-trigger" data-ps-calendar="${scope}" aria-haspopup="dialog" aria-expanded="false"
      aria-controls="ps-calendar-panel" aria-label="选择统计日期范围" aria-describedby="${rangeId}">
      <span id="${rangeId}" data-ps-effective-range aria-live="polite"></span>
      <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14"/></svg>
    </button>`;
  }

  function renderPersonnelPeriod({ mode, anchor, ranges }) {
    const controls = board.querySelector("[data-ps-personnel-period]");
    const period = periodBounds(mode, anchor, ranges[mode]);
    const shipping = state.department === "shipping";
    controls.querySelector("[data-ps-shipping-import-actions]").hidden = !shipping;
    const monthBased = isMonthBasedPeriod(mode);
    controls.querySelectorAll("[data-ps-mode]").forEach((button) => {
      button.hidden = !shipping && button.dataset.psMode === "day";
      button.setAttribute("aria-pressed", String(button.dataset.psMode === mode));
    });
    const field = controls.querySelector("[data-ps-date-control]");
    controls.querySelector("[data-ps-calendar]").hidden = monthBased;
    controls.querySelector("[data-ps-effective-range]").textContent = rangeLabel(period, !monthBased);
    field.hidden = !monthBased;
    field.innerHTML = field.hidden ? "" : periodDropdowns(mode, anchor);
  }

  function applyPersonnelPeriod(filters) {
    calendar?.close(false);
    renderPersonnelPeriod(filters);
    renderStats();
  }

  function fulfillmentPeriodMarkup(scope, label) {
    const modes = scope === "purchase" ? periods : periods.slice(1);
    return `<div class="period-picker ps-period-actions" data-ps-fulfillment-period="${scope}" role="group" aria-label="${label}">
      <div class="period-segment ps-mode" role="group" aria-label="统计粒度">${modes.map(([mode, text]) =>
        `<button type="button" data-ps-fulfillment-mode="${mode}">${text}</button>`).join("")}</div>
      <div class="period-picker ps-date-control" data-ps-fulfillment-date></div>
      ${scope === "purchase" ? planPeriodCalendarButton("purchase", "ps-fulfillment-purchase-range") : ""}
    </div>`;
  }

  function renderFulfillmentPeriod(scope) {
    const { mode, anchor, ranges } = fulfillmentPeriods[scope];
    const controls = board.querySelector(`[data-ps-fulfillment-period="${scope}"]`);
    controls.querySelectorAll("[data-ps-fulfillment-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psFulfillmentMode === mode));
    });
    const weekly = mode === "week";
    const field = controls.querySelector("[data-ps-fulfillment-date]");
    field.hidden = weekly;
    field.innerHTML = weekly ? "" : periodDropdowns(mode, anchor);
    const calendarButton = controls.querySelector("[data-ps-calendar]");
    if (calendarButton) {
      calendarButton.hidden = !weekly;
      calendarButton.querySelector("[data-ps-effective-range]").textContent = weekly
        ? rangeLabel(periodBounds(mode, anchor, ranges.week), true) : "";
    }
  }

  function applyFulfillmentPeriod(scope) {
    if (scope === "purchase") calendar?.close(false);
    renderFulfillmentPeriod(scope);
    if (scope === "purchase") renderFulfillmentPurchase();
    else renderFulfillmentDelivery();
    schedulePlanModuleSync();
  }


  function activeDepartmentScorePeriod() {
    return personnelScorePeriod(departmentScoreMonths[state.department]);
  }

  function departmentScoreRows(period) {
    const { label, people } = scopeConfig[state.department];
    return monthlyPersonnelRows(people, label, period);
  }

  function renderDepartmentScoreTable(columns, rows = departmentScoreRows(activeDepartmentScorePeriod())) {
    const { label } = scopeConfig[state.department];
    const visibleColumns = departmentScoreVisibleColumns[state.department];
    return renderPersonnelScoreTable(rows, columns.filter(({ key }) => visibleColumns.has(key)), {
      label: label + "人员评分",
      operation: {
        heading: renderPersonnelScoreOperationHeading(departmentScorePickerId),
        cell: person => `<button type="button" class="link" data-ps-score-detail="${h(person.id)}"
          aria-label="查看${h(person.name)}明细">查看明细</button>`
      }
    });
  }

  function renderDepartmentScore() {
    const period = activeDepartmentScorePeriod();
    const columns = procurementScoreColumns(period);
    const rows = departmentScoreRows(period);
    const view = board.querySelector("#ps-department-score");
    view.innerHTML = renderPersonnelScoreOverview(rows)
      + `<div data-pb-score-table>${renderDepartmentScoreTable(columns, rows)}</div>`
      + renderPersonnelScoreColumnPicker(columns, departmentScoreVisibleColumns[state.department], departmentScorePickerId);
    renderPersonnelScorePeriod(board.querySelector("[data-ps-score-period]"), period, "ps-score-month-picker");
  }

  document.addEventListener(workCalendarChangedEvent, () => {
    if (!board.hidden && board.querySelector("#ps-department-score")?.checkVisibility()) renderDepartmentScore();
  });

  function showDepartmentScoreDetail(personId) {
    const { label } = scopeConfig[state.department];
    const period = activeDepartmentScorePeriod();
    const row = departmentScoreRows(period).find(({ person }) => person.id === personId);
    if (!row) return;
    board.querySelector("#ps-score-column-picker:popover-open")?.hidePopover();
    const context = label + " · " + row.person.role + " · " + procurementScorePeriodLabel(period);
    openPersonnelScoreDetail(row, { context });
  }

  function syncDepartmentManagementTabs() {
    const key = departmentManagementTabs[state.department] ?? "score";
    const hasMetrics = Object.hasOwn(departmentManagementTabs, state.department);
    const panel = board.querySelector("#ps-department-management");
    for (const tab of panel.querySelectorAll("[data-ps-department-management-tab]")) {
      const selected = tab.dataset.psDepartmentManagementTab === key;
      tab.hidden = tab.dataset.psDepartmentManagementTab === "metrics" && !hasMetrics;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.querySelector("#" + tab.getAttribute("aria-controls")).hidden = !selected;
    }
    const header = panel.querySelector(".ps-department-management-head");
    const showMetrics = key === "metrics";
    header.querySelector("[data-ps-department-metrics-help]").hidden = state.department !== "management" || !showMetrics;
    header.querySelector("[data-ps-score-period]").hidden = showMetrics;
    const period = header.querySelector("[data-ps-personnel-period]");
    if (period) period.hidden = !showMetrics;
    if (key === "score") renderDepartmentScore();
    else board.querySelector("#ps-score-column-picker:popover-open")?.hidePopover();
  }

  function renderDepartment() {
    calendar?.close(false);
    updateDepartmentControls();
    if (state.department === "management") {
      renderTurnover();
      renderPlanRisk();
      refreshPlanStagnant();
    }
    if (state.department !== "shipping") renderActiveRefurbishment();
    renderStats();
  }

  function updateDepartmentControls() {
    const { department } = state;
    const config = scopeConfig[department];
    const management = department === "management";
    const fulfillment = department === "fulfillment";
    navigation.querySelectorAll("[data-ps-dept]").forEach((button) => {
      const selected = button.dataset.psDept === department;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    board.setAttribute("aria-labelledby", "ps-tab-" + department);
    board.querySelector("#ps-board-title").textContent = config.label;
    const jumps = board.querySelector(".ps-module-jumps");
    if (jumps.dataset.department !== department) {
      const modules = departmentModules[department] ?? [];
      jumps.dataset.department = department;
      jumps.setAttribute("aria-label", config.label + "模块定位");
      jumps.hidden = !modules.length;
      jumps.innerHTML = modules.map(([id, label]) =>
        `<button type="button" data-ps-module-jump aria-controls="${id}">${label}</button>`).join("");
    }
    board.querySelectorAll(".ps-turnover, .ps-risk, .ps-stagnant").forEach((panel) => { panel.hidden = !management; });
    const personnelPanel = board.querySelector("#ps-personnel-panel");
    const refurbishmentPanel = board.querySelector("#ps-refurbishment-panel");
    refurbishmentPanel.hidden = !management && !fulfillment;
    board.querySelector("#ps-fulfillment-delivery-panel").hidden = !fulfillment;
    if (fulfillment) {
      if (refurbishmentPanel.previousElementSibling !== personnelPanel) refurbishmentPanel.before(personnelPanel);
    } else {
      const metrics = board.querySelector("#ps-department-metrics");
      if (personnelPanel.parentElement !== metrics) metrics.append(personnelPanel);
    }
    const personnelHeader = personnelPanel.querySelector(".ps-personnel-head");
    const periodHost = fulfillment ? personnelHeader : board.querySelector(".ps-department-management-head");
    const controls = board.querySelector("[data-ps-personnel-period]");
    if (controls.parentElement !== periodHost) periodHost.append(controls);
    personnelHeader.hidden = !fulfillment;
    const filters = personnelPeriods[department];
    controls.hidden = !filters;
    if (filters) renderPersonnelPeriod(filters);
    syncDepartmentManagementTabs();
    personnelPanel.querySelector('[data-ps-fulfillment-period="purchase"]').hidden = !fulfillment;
    personnelPanel.querySelector('[data-ps-category-group="purchase"]').hidden = !fulfillment;
    if (fulfillment) {
      renderFulfillmentPeriod("purchase");
      renderFulfillmentPeriod("delivery");
    }
    personnelPanel.querySelector("[data-ps-personnel-help]").hidden = !fulfillment;
    personnelPanel.querySelector("[data-ps-table-title]").textContent = fulfillment ? "采购单统计" : "关键指标";
    schedulePlanModuleSync();
  }

  const planOrderTabs = [{ key: "purchase", label: "采购单" }, { key: "requisition", label: "请购单" }];
  const normalizeOrderSearch = (value) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const planOrderColumns = {
    requisition: [
      ["product", "SPU名称"], ["number", "请购单号"], ["deliveryCount", "交付次数", "次"], ["requestedUnits", "请购总量", "件"],
      ["purchasedUnits", "已采购量", "件"], ["unpurchasedUnits", "未采购量", "件"], ["deliveredUnits", "已交付", "件"],
      ["undeliveredUnits", "未交付", "件"], ["time", "请购时间"], ["owner", "操作人"]
    ],
    purchase: [
      ["product", "SPU名称"], ["number", "采购单号"], ["deliveryCount", "交付次数", "次"], ["purchasedUnits", "采购总量", "件"],
      ["requestedUnits", "请购总量", "件"], ["deliveredUnits", "已交付", "件"], ["undeliveredUnits", "未交付", "件"],
      ["time", "采购时间"], ["owner", "操作人"], ["linkedRequisitions", "关联请购单号"]
    ]
  };

  const personnelRequisitionColumns = [
    ...planOrderColumns.requisition.slice(0, 2),
    ["machineCode", "产品类型"],
    ...planOrderColumns.requisition.slice(2)
  ];

  const originalOrderDrawerProfile = Fa;
  Fa = l(function (body, title) {
    const drawer = body.querySelector(":scope > .ps-order-drawer");
    if (!drawer) return originalOrderDrawerProfile(body, title);
    return {
      root: drawer,
      entries: [...drawer.children].map((node) => ({ node, key: "shared" })),
      tabs: planOrderTabs,
      activeKey: drawer.dataset.psOrderTab,
      onSelect: drawer.selectOrderTab
    };
  }, "drawerProfileWithPlanOrders");

  function sampleDocumentTime(date, minutes) {
    const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minute = String(minutes % 60).padStart(2, "0");
    return `${date} ${hour}:${minute}:00`;
  }

