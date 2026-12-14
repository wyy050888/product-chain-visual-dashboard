  function defaultTurnoverRange(mode) {
    const { months, rangeSize } = turnoverGrains[mode];
    const end = periodBounds(mode, cutoff).start;
    const from = kn(end.slice(0, 7), months * (1 - rangeSize)) + "-01";
    const firstPeriod = periodBounds(mode, firstDate).start;
    return { start: from < firstPeriod ? firstPeriod : from, end };
  }

  const turnoverState = {
    mode: "month",
    ranges: Object.fromEntries(Object.keys(turnoverGrains).map(mode => [mode, defaultTurnoverRange(mode)])),
    season: "all"
  };
  const turnoverSeasons = [
    { key: "all", label: "全部" },
    ...ce.seasons.map((season) => ({ key: season, label: season }))
  ];
  let renderedTurnover = "";

  function rollingPeriodBounds({ mode, ranges }) {
    const range = ranges[mode];
    const last = periodBounds(mode, range.end);
    return { start: range.start < firstDate ? firstDate : range.start, end: last.end, cutoff: last.cutoff };
  }

  function turnoverPeriods(mode, range, scopeProducts, targets) {
    const { months: step, targetLabel } = turnoverGrains[mode];
    if (!scopeProducts.length && !targetLabel) return [];
    const firstPeriod = periodBounds(mode, range.start).start.slice(0, 7);
    const lastPeriod = range.cutoff.slice(0, 7);
    const periods = [];
    for (let month = firstPeriod; month <= lastPeriod; month = kn(month, step)) {
      const bounds = periodBounds(mode, month + "-01");
      const start = bounds.start < range.start ? range.start : bounds.start;
      const end = minimum(bounds.end, range.cutoff);
      const facts = [];
      for (let date = start; date <= end; date = q(date, 1)) {
        for (const product of scopeProducts) facts.push(planningFacts(date, product));
      }
      const summary = summarize(facts, [inventoryTurnover, endingStock]);
      const year = month.slice(0, 4);
      const targetKey = mode === "quarter" ? year + "-Q" + Math.ceil(Number(month.slice(5)) / 3) : year;
      const label = mode === "year" ? year + " 年" : mode === "quarter" ? targetKey.replace("-", " ") : month.replace("-", "/");
      periods.push({
        start, end, label, partial: end < bounds.end, target: targetLabel ? targets[targetKey] ?? null : null,
        turnover: measure(inventoryTurnover, summary, true),
        stock: measure(endingStock, summary, true)
      });
    }
    return periods;
  }

  function turnoverTickStep(maximum, intervals) {
    if (!maximum) return 1;
    const roughStep = maximum / intervals;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const increment = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((multiple) => multiple * magnitude >= roughStep) ?? 10;
    return increment * magnitude;
  }

  function trendRuns(samples) {
    const runs = [];
    let run;
    for (const point of samples) {
      if (!point) {
        run = null;
        continue;
      }
      if (!run) {
        run = [];
        runs.push(run);
      }
      run.push(point);
    }
    return runs;
  }

  const turnoverComparisonNumber = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const turnoverDeviationNumber = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

  function turnoverComparison({ turnover, target }) {
    const hasTarget = Number.isFinite(target);
    const targetText = hasTarget ? turnoverComparisonNumber.format(target) + " " + inventoryTurnover.unit : "未配置";
    const targetMarkup = hasTarget ? planQuantity(target, inventoryTurnover.unit, turnoverComparisonNumber) : targetText;
    const difference = hasTarget && Number.isFinite(turnover.value) ? turnover.value - target : null;
    const parts = difference === null ? [] : turnoverDeviationNumber.formatToParts(difference);
    const sign = parts[0]?.type;
    const tone = difference === null ? "missing" : sign === "plusSign" ? "above" : sign === "minusSign" ? "below" : "even";
    const formatted = parts.map(part => part.value).join("");
    const deviationText = difference === null ? "—" : formatted + " " + inventoryTurnover.unit;
    const deviationMarkup = difference === null ? "—" : formatted + planUnit(inventoryTurnover.unit);
    return { targetText, targetMarkup, deviationText, deviationMarkup, tone };
  }

  const turnoverPlotHeight = 196;
  const turnoverLabelHeight = 18;

  function turnoverLabelTop(y, labelHeight, preferBelow, blocked) {
    const gap = 8;
    const below = y + gap;
    const above = y - gap - labelHeight;
    const candidates = preferBelow ? [below, above] : [above, below];
    const fits = top => top >= 0 && top + labelHeight <= turnoverPlotHeight;
    const fallback = candidates.find(fits);
    if (!blocked) return fallback;

    const shiftedBelow = Math.max(below, blocked.bottom);
    const shiftedAbove = Math.min(above, blocked.top - labelHeight);
    if (shiftedBelow - below <= above - shiftedAbove) candidates.push(shiftedBelow, shiftedAbove);
    else candidates.push(shiftedAbove, shiftedBelow);
    return candidates.find(top => fits(top) &&
      (top + labelHeight <= blocked.top || top >= blocked.bottom)) ?? fallback;
  }

  function turnoverChartHtml(rows, targetLabel) {
    const intervals = 5;
    const width = 1000;
    const height = turnoverPlotHeight;
    const rates = rows.map((row) => row.turnover.value).filter(Number.isFinite);
    const targetValues = targetLabel ? rows.map(row => row.target) : [];
    const targets = targetValues.filter(Number.isFinite);
    const rateStep = turnoverTickStep(Math.max(0, ...rates, ...targets), intervals);
    const rateFormatter = targetLabel ? turnoverComparisonNumber : metricNumber;
    const stockMaximum = Math.max(0, ...rows.map((row) => row.stock.value ?? 0));
    const lowestRate = Math.min(...rates.filter((value) => value > 0));
    // Extend the stock axis so even the tallest bar leaves clearance below the curve.
    const stockHeightLimit = Math.min(.48, .82 * lowestRate / (intervals * rateStep));
    const stockStep = Math.max(1, turnoverTickStep(stockMaximum / stockHeightLimit, intervals));
    const xAt = (index) => (index + .5) * width / rows.length;
    const yAt = (value, step) => height * (1 - value / (intervals * step));
    const axis = (step, formatter = qty) => Array.from({ length: intervals + 1 }, (_, tick) =>
      `<span style="--ps-tick-top:${100 * (1 - tick / intervals)}%">${formatter.format(tick * step)}</span>`
    ).join("");
    const grid = Array.from({ length: intervals + 1 }, (_, tick) => {
      const y = yAt(tick, 1);
      return `<line class="ps-turnover-grid ${tick === 0 ? "is-zero" : ""}" x1="0" x2="${width}" y1="${y}" y2="${y}" vector-effect="non-scaling-stroke"/>`;
    }).join("");
    const barWidth = Math.min(37, width / rows.length * .43);
    const bars = rows.map((row, index) => {
      if (!Number.isFinite(row.stock.value)) return "";
      const y = yAt(row.stock.value, stockStep);
      return `<rect class="ps-turnover-stock" x="${xAt(index) - barWidth / 2}" y="${y}" width="${barWidth}" height="${height - y}" rx="4"/>`;
    }).join("");
    const samples = rows.map((row, index) => Number.isFinite(row.turnover.value)
      ? { x: xAt(index), y: yAt(row.turnover.value, rateStep) } : null);
    const curves = trendRuns(samples).map((points) => {
      const line = smoothTrendPath(points);
      const area = points.length > 1 ? `${line} L${points.at(-1).x} ${height} L${points[0].x} ${height} Z` : "";
      return { line, area };
    });
    const line = curves.map((curve) => curve.line).join(" ");
    const area = curves.map((curve) => curve.area).join(" ");
    const targetPoints = targetValues.map((target, index) => Number.isFinite(target)
      ? { x: xAt(index), y: yAt(target, rateStep) } : null);
    const targetHalfWidth = Math.min(48, width / rows.length * .28);
    const targetLine = trendRuns(targetPoints).map(run => {
      if (run.length > 1) return smoothTrendPath(run, { flatEndpoints: true });
      const { x, y } = run[0];
      return `M${x - targetHalfWidth} ${y} H${x + targetHalfWidth}`;
    }).join(" ");
    const points = rows.map((row, index) => {
      const point = samples[index];
      const label = row.label + (row.partial ? ` · 截至 ${shortDate(row.end)}` : "");
      const rate = planQuantity(row.turnover.value, inventoryTurnover.unit, rateFormatter);
      const stock = planQuantity(row.stock.value, endingStock.unit);
      const comparison = targetLabel ? turnoverComparison(row) : null;
      const targetPoint = targetPoints[index];
      const rateText = Number.isFinite(row.turnover.value) ? rateFormatter.format(row.turnover.value) + " " + inventoryTurnover.unit : "—";
      const baseLabel = `${label}，库存周转率 ${rateText}，${endingStock.label} ${metricValue(endingStock, row.stock)}`;
      const ariaLabel = comparison ? baseLabel + "，" + targetLabel + " " + comparison.targetText + "，偏差 " + comparison.deviationText : baseLabel;
      const pointBelow = point && point.y < height * .18;
      const positionStyles = [];
      if (point) positionStyles.push(`--ps-point-ratio:${point.y / height}`);
      let targetMarkup = "";
      const pointClasses = ["ps-turnover-value"];
      if (pointBelow) pointClasses.push("is-below");
      if (targetPoint) {
        const targetY = targetPoint.y;
        let occupied;
        if (point) {
          const actualLabelHeight = turnoverLabelHeight + (index === rows.length - 1 ? 4 : 0);
          const actualTop = turnoverLabelTop(point.y, actualLabelHeight, pointBelow, { top: targetY - 9, bottom: targetY + 9 });
          positionStyles.push(`--ps-actual-label-top:${actualTop}px`);
          pointClasses.push("is-positioned");
          occupied = {
            top: Math.min(point.y - 9, actualTop - 4),
            bottom: Math.max(point.y + 9, actualTop + actualLabelHeight + 4)
          };
        }
        const targetTop = turnoverLabelTop(targetY, turnoverLabelHeight, true, occupied);
        positionStyles.push(`--ps-target-ratio:${targetY / height}`, `--ps-target-label-top:${targetTop}px`);
        targetMarkup = `<span class="ps-turnover-target-dot" aria-hidden="true"></span>
          <span class="ps-turnover-target-label" aria-hidden="true">目标 ${comparison.targetMarkup}</span>`;
      }
      const tooltipComparison = comparison ? `
          <span class="ps-turnover-tooltip-comparison">${targetLabel} <b>${comparison.targetMarkup}</b></span>
          <span class="ps-turnover-tooltip-comparison">偏差 <b class="ps-turnover-deviation-chip" data-tone="${comparison.tone}">${comparison.deviationMarkup}</b></span>` : "";
      const pointValue = point
        ? `<span class="${pointClasses.join(" ")}" aria-hidden="true">${rate}</span>`
        : "";
      return `<button type="button" class="ps-turnover-point${point && point.y < height / 2 ? " is-high" : ""}"
        ${positionStyles.length ? `style="${positionStyles.join(";")}"` : ""}
        aria-label="${h(ariaLabel)}">
        ${point ? '<span class="ps-turnover-dot" aria-hidden="true"></span>' : ""}${pointValue}${targetMarkup}
        <span class="ps-turnover-tooltip" aria-hidden="true"><strong>${h(label)}</strong>
          <span>库存周转率 <b>${rate}</b></span>${tooltipComparison}<span>${endingStock.label} <b>${stock}</b></span>
        </span>
      </button>`;
    }).join("");
    const minWidth = 106 + rows.length * (targetLabel ? 124 : 53);
    return `<div class="ps-turnover-chart" style="--ps-chart-points:${rows.length};--ps-chart-width:${minWidth}px">
      <div class="ps-turnover-axis-title is-rate" aria-hidden="true">库存周转率<span class="ps-value-unit">（${inventoryTurnover.unit}）</span></div>
      <div class="ps-turnover-axis-title is-stock" aria-hidden="true">${endingStock.label}<span class="ps-value-unit">（${endingStock.unit}）</span></div>
      <div class="ps-turnover-scale is-rate" aria-hidden="true">${axis(rateStep, targetLabel ? turnoverComparisonNumber : qty)}</div>
      <div class="ps-turnover-scale is-stock" aria-hidden="true">${axis(stockStep)}</div>
      <div class="ps-turnover-plot">
        <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="ps-turnover-fill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-opacity=".16"/><stop offset="100%" stop-opacity=".015"/>
            </linearGradient>
            <linearGradient id="ps-turnover-bars" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%"/><stop offset="100%"/>
            </linearGradient>
          </defs>
          ${grid}<path class="ps-turnover-area" d="${area}"/>${bars}
          <path class="ps-turnover-line" d="${line}" vector-effect="non-scaling-stroke"/>
          ${targetLine ? `<path class="ps-turnover-target-line" d="${targetLine}" vector-effect="non-scaling-stroke"/>` : ""}
        </svg>
      </div>
      <div class="ps-turnover-points">${points}</div>
      <div class="ps-turnover-labels" aria-hidden="true">${rows.map((row) => `<span>${h(row.label)}</span>`).join("")}</div>
    </div>`;
  }

  function renderRollingPeriod(period, range = rollingPeriodBounds(period)) {
    const controls = board.querySelector("[data-ps-turnover-period]");
    controls.querySelectorAll("[data-ps-turnover-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.psTurnoverMode === period.mode));
    });
    const dates = `${range.start.replaceAll("-", "/")} — ${range.cutoff.replaceAll("-", "/")}`;
    controls.querySelector("[data-ps-turnover-window]").textContent = dates;
    return dates;
  }

  function renderTurnover() {
    if (state.department !== "management") return;
    const { mode, season } = turnoverState;
    const { targetLabel } = turnoverGrains[mode];
    const range = rollingPeriodBounds(turnoverState);
    const dates = renderRollingPeriod(turnoverState, range);
    const targets = targetLabel ? loadInventoryTurnoverTargets() : {};
    const key = [mode, range.start, range.cutoff, season, JSON.stringify(targets)].join("|");
    if (renderedTurnover === key) return;
    const scopeProducts = season === "all" ? products : products.filter(product => product.season === season);
    const rows = turnoverPeriods(mode, range, scopeProducts, targets);
    board.querySelectorAll("[data-ps-turnover-season]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.psTurnoverSeason === season));
    });
    const hasTarget = !!targetLabel && rows.some(row => Number.isFinite(row.target));
    const legend = board.querySelector("[data-ps-turnover-target-legend]");
    legend.textContent = targetLabel || "";
    legend.hidden = !hasTarget;
    board.querySelector("[data-ps-turnover-target-note]").hidden = !targetLabel || !rows.length || hasTarget;
    const chart = board.querySelector("[data-ps-turnover-chart]");
    const seasonLabel = season === "all" ? "全部季品" : season;
    chart.setAttribute("aria-label", rows.length
      ? seasonLabel + "库存周转率与期末库存数，" + dates + (hasTarget ? "，含" + targetLabel + "和偏差" : "")
      : seasonLabel + "暂无库存台账");
    chart.innerHTML = rows.length
      ? turnoverChartHtml(rows, targetLabel) : '<div class="ps-turnover-empty">当前范围暂无库存台账</div>';
    renderedTurnover = key;
  }

  function refreshTurnoverTargets() {
    if (!board.hidden && turnoverGrains[turnoverState.mode].targetLabel) renderTurnover();
  }
  document.addEventListener("pb:turnover-targets-updated", refreshTurnoverTargets);

  let turnoverPicker;

  function openTurnoverPicker(trigger, period) {
    if (turnoverPicker?.trigger === trigger) {
      turnoverPicker.close(true);
      return;
    }
    turnoverPicker?.close();
    const mode = trigger.dataset.psTurnoverMode;
    const yearly = mode === "year";
    const { unit, months } = turnoverGrains[mode];
    const labels = mode === "quarter" ? ["Q1", "Q2", "Q3", "Q4"]
      : ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
    const range = period.ranges[mode];
    const firstSlot = periodBounds(mode, firstDate).start;
    const lastSlot = periodBounds(mode, cutoff).start;
    const pageSize = yearly ? 10 : 1;
    const pageStart = date => Math.floor(Number(date.slice(0, 4)) / pageSize) * pageSize;
    const firstYear = pageStart(firstSlot);
    const lastYear = pageStart(lastSlot);
    let year = pageStart(range.end);
    let endpoint = "";
    const controller = new AbortController();
    const signal = controller.signal;
    const panel = document.createElement("div");
    panel.id = "ps-turnover-range-picker";
    panel.className = "risk-date-popover ps-turnover-range-picker";
    panel.classList.toggle("is-year", yearly);
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", `选择${unit}范围`);

    function close(refocus = false) {
      controller.abort();
      panel.remove();
      trigger.setAttribute("aria-expanded", "false");
      turnoverPicker = null;
      if (refocus && trigger.checkVisibility()) trigger.focus({ preventScroll: true });
    }

    function position() {
      const bounds = trigger.getBoundingClientRect();
      const headerBottom = state.department === "management" ? planningHeaderBottom() : navigation.getBoundingClientRect().bottom;
      if (!trigger.checkVisibility() || bounds.bottom <= headerBottom || bounds.top >= innerHeight) {
        close();
        return;
      }
      const width = document.documentElement.clientWidth;
      const below = bounds.bottom + 8;
      const top = below + panel.offsetHeight <= innerHeight - 8 ? below : bounds.top - panel.offsetHeight - 8;
      panel.style.left = `${Math.max(8, Math.min(bounds.left, width - panel.offsetWidth - 8))}px`;
      panel.style.top = `${Math.max(8, top)}px`;
    }

    function highlight(other = endpoint) {
      const [start, end] = endpoint ? [endpoint, other].sort() : [range.start, range.end];
      panel.querySelectorAll("[data-ps-turnover-slot]").forEach((button) => {
        const slot = button.dataset.psTurnoverSlot;
        const selected = !button.disabled && slot >= start && slot <= end;
        button.classList.toggle("is-in-range", selected);
        const emphasis = yearly ? slot === (endpoint || end) : slot === start || slot === end;
        button.classList.toggle("is-edge", selected && emphasis);
        button.setAttribute("aria-pressed", String(selected));
      });
    }

    function draw(focusSelector) {
      const choices = yearly
        ? Array.from({ length: pageSize }, (_, index) => {
          const optionYear = year + index;
          return { value: `${optionYear}-01-01`, label: String(optionYear), title: `${optionYear} 年` };
        })
        : labels.map((label, index) => {
          const month = String(index * months + 1).padStart(2, "0");
          return { value: `${year}-${month}-01`, label, title: `${year} 年 ${label}` };
        });
      const slots = choices.map(({ value, label, title }) => {
        const disabled = value < firstSlot || value > lastSlot;
        return `<button type="button" data-ps-turnover-slot="${value}" aria-label="${title}" ${disabled ? "disabled" : ""}>${label}</button>`;
      }).join("");
      const heading = yearly ? `${year} 年 - ${year + pageSize - 1} 年` : `${year} 年`;
      panel.innerHTML = `<div class="ps-turnover-range-nav">
          <button type="button" data-ps-turnover-year-step="-1" aria-label="${yearly ? "上一个十年" : "上一年"}"
            ${year <= firstYear ? "disabled" : ""}>«</button>
          <strong aria-live="polite">${heading}</strong>
          <button type="button" data-ps-turnover-year-step="1" aria-label="${yearly ? "下一个十年" : "下一年"}"
            ${year >= lastYear ? "disabled" : ""}>»</button>
        </div>
        <div class="ps-turnover-range-grid">${slots}</div>`;
      highlight();
      position();
      if (panel.isConnected) {
        (panel.querySelector(focusSelector) || panel.querySelector("[data-ps-turnover-slot]:not(:disabled)"))
          ?.focus({ preventScroll: true });
      }
    }

    panel.addEventListener("click", (event) => {
      const button = event.target.closest("button:not(:disabled)");
      if (!button) return;
      const offset = Number(button.dataset.psTurnoverYearStep);
      if (offset) {
        year += offset * pageSize;
        draw(`[data-ps-turnover-year-step="${offset}"]:not(:disabled)`);
        return;
      }
      const slot = button.dataset.psTurnoverSlot;
      if (!slot) return;
      if (!endpoint) {
        endpoint = slot;
        highlight();
        return;
      }
      const [start, end] = [endpoint, slot].sort();
      period.ranges[mode] = { start, end };
      close(true);
      renderTurnover();
    }, { signal });

    function preview(event) {
      const slot = event.target.closest?.("[data-ps-turnover-slot]:not(:disabled)")?.dataset.psTurnoverSlot;
      if (endpoint && slot) highlight(slot);
    }
    panel.addEventListener("pointerover", preview, { signal });
    panel.addEventListener("focusin", preview, { signal });
    panel.addEventListener("pointerleave", () => { if (endpoint) highlight(); }, { signal });
    document.addEventListener("pointerdown", (event) => {
      if (!panel.contains(event.target) && !event.target.closest?.("[data-ps-turnover-mode]")) close();
    }, { signal });
    document.addEventListener("focusin", (event) => {
      if (!panel.contains(event.target) && event.target !== trigger) close();
    }, { signal });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close(true);
        return;
      }
      if (!panel.contains(event.target) || !event.target.matches("[data-ps-turnover-slot]")) return;
      const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key];
      if (offset === undefined) return;
      const slots = [...panel.querySelectorAll("[data-ps-turnover-slot]")];
      const next = slots[slots.indexOf(event.target) + offset];
      event.preventDefault();
      if (next && !next.disabled) next.focus({ preventScroll: true });
    }, { capture: true, signal });
    window.addEventListener("resize", position, { signal });
    window.addEventListener("scroll", (event) => {
      if (!panel.contains(event.target)) position();
    }, { capture: true, signal });

    turnoverPicker = { trigger, close };
    document.body.append(panel);
    trigger.setAttribute("aria-expanded", "true");
    draw(`[data-ps-turnover-slot="${range.end}"]:not(:disabled)`);
  }

  function tableMetricHelp(label, formula) {
    return formula ? `<span class="metric-help" role="button" tabindex="0" aria-label="查看${h(label)}计算口径"
      data-manual-metric-help data-preserve-terms data-metric-rule="${h(formula)}"></span>` : "";
  }

  function planTableHeader(headers, sort, defaultSort = null, firstColumnAction = "") {
    return `<thead><tr>${headers.map(([label, style = "", formula, key], index) =>
      `<th scope="col" class="${style}">${key ? qd(key, label, sort, 4, defaultSort) : h(label)}
        ${tableMetricHelp(label, formula)}${index === 0 ? firstColumnAction : ""}</th>`).join("")}</tr></thead>`;
  }

  function table(headers, rows, className = "", emptyText = "当前范围暂无记录，请切换统计周期查看。", headerMarkup = "") {
    if (!headerMarkup) headerMarkup = planTableHeader(headers);
    return `<div class="ps-table-wrap" tabindex="0" aria-label="指标表格，可横向滚动">
      <table class="ps-table ${className}">${headerMarkup}
      <tbody>${rows.length ? rows.join("") : `<tr><td colspan="${headers.length}" class="empty">${h(emptyText)}</td></tr>`}</tbody></table>
    </div>`;
  }

  const planRiskFilters = { mode: "month", anchor: cutoff, season: "all" };
  const planRiskStockoutRule = "非C级品、非清仓品、非下市品，且近15天日均净销＞0、我司可售天数＜1天。\n我司可售天数＝当日我司可售库存÷截至当日的近15天日均净销。\n同一SPU每日最多计1天。缺少所选周期的页面库存快照时显示「—」。";
  const planRiskStockColumns = [
    ["totalStock", "总库存", "我司可售库存＋在途库存＋工厂可售库存＋未产订单＋未翻新"],
    ["sellableUnits", "可售库存", "我司可售库存＋工厂可售库存＋在途库存"],
    ["warehouse", "我司可售库存", "聚量实体仓库存＋京东自营现货库存"],
    ["factoryAvailable", "工厂可售库存", "新机良品库存＋翻新机良品库存"]
  ];
  const planRiskHeaders = [
    ["序号", "ps-risk-rank"], ["SPU名称", "ps-identity", "", "name"],
    ...planRiskStockColumns.map(([key, label, formula]) => [label, "ps-number", formula, key]),
    [planRiskStockoutLabel, "ps-number", planRiskStockoutRule, "stockoutDays"],
    [planRiskWarningLabel, "ps-number", "", "warnings"], ["操作", "pb-spu-operation"]
  ];
  const planRiskSortFields = new Set(planRiskHeaders.map(([, , , field]) => field).filter(Boolean));
  const defaultPlanRiskSort = { key: "stockoutDays", direction: "desc" };
  const planRiskSort = { ...defaultPlanRiskSort };
  const planRiskStoreKey = "plan-shipping-risk-records-v1";
  const planRiskCatalog = new Map(yt.filter((product) => product.spuCode).map((product) => [product.spuCode, product]));
  for (const { code, label, season, chain } of products) {
    if (planRiskCatalog.has(code)) continue;
    const archived = uv.get(label.replace(/[\s\-（）()]/g, ""));
    planRiskCatalog.set(code, { spuCode: code, spuId: archived?.spuId, name: label, attribute: season, chain, image: archived?.image });
  }
  const planRiskExamples = [["夏季品", 2], ["冬季品", 3], ["四季品", 5]]
    .flatMap(([season, limit]) => yt.filter((product) => product.spuCode && product.image && or(product).attribute === season).slice(0, limit))
    .map(({ spuCode }, index) => ({
      spuCode, date: q(cutoff, -Math.min(index % 4, Number(cutoff.slice(8)) - 1)), type: planRiskWarningType, count: (index + 1) % 3
    }));

  const planRiskDateMatches = ({ date }, bounds) => date >= bounds.start && date <= bounds.cutoff;

  const planRiskMonthKey = ({ date, spuCode }) => JSON.stringify([date.slice(0, 7), spuCode]);

  function summarizePlanRiskRows(records, bounds, stockout) {
    const warningsByCode = new Map();
    for (const record of records) {
      if (record.type !== planRiskWarningType || !record.count || !planRiskCatalog.has(record.spuCode)
        || !planRiskDateMatches(record, bounds)) continue;
      warningsByCode.set(record.spuCode, (warningsByCode.get(record.spuCode) ?? 0) + record.count);
    }
    const stockoutByCode = new Map(stockout.rows.map(({ spuCode, count }) => [spuCode, count]));
    const codes = new Set([...warningsByCode.keys(), ...stockoutByCode.keys()]);
    return [...codes].flatMap((code) => {
      const product = planRiskCatalog.get(code);
      if (!product) return [];
      return {
        product,
        season: or(product).attribute,
        warnings: warningsByCode.get(code) ?? 0,
        stockoutDays: stockoutByCode.get(code) ?? (stockout.sampledSpuIds.has(product.spuId) ? 0 : null)
      };
    });
  }

