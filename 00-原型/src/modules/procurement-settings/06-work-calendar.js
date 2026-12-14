async function readWorkCalendarImportRecords() {
  const database = await openWorkCalendarDatabase();
  return new Promise((resolve, reject) => {
    const range = IDBKeyRange.bound(workCalendarImportKeyPrefix, workCalendarImportKeyPrefix + "\uffff");
    const request = database.transaction("settings").objectStore("settings").getAll(range);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveWorkCalendar(patch, importRecord) {
  const database = await openWorkCalendarDatabase();
  const { next, changed } = await new Promise((resolve, reject) => {
    const transaction = database.transaction("settings", "readwrite");
    const store = transaction.objectStore("settings");
    if (importRecord) store.add(importRecord, workCalendarImportKeyPrefix + importRecord.id);
    const request = patch.length ? store.get("dates") : null;
    let next;
    const changed = [];
    if (request) request.onsuccess = () => {
      next = cleanWorkCalendarOverrides(request.result);
      for (const [date, value] of patch) {
        const baseline = workCalendarDefaultType(date);
        const type = value || baseline;
        if (type !== workCalendarType(date, next)) changed.push(date);
        if (type === baseline) delete next[date];
        else next[date] = type;
      }
      store.put(next, "dates");
    };
    transaction.oncomplete = () => resolve({ next, changed });
    transaction.onabort = () => reject(transaction.error || request?.error || Error("工作日历保存失败"));
  });
  if (next) {
    ++workCalendarReadVersion;
    applyWorkCalendarOverrides(next);
    if (changed.length) workCalendarChannel?.postMessage("updated");
  }
  return changed;
}
(() => {
  const route = "#system-work-calendar";
  const title = "工作日历维护";
  let month = dashboardToday().slice(0, 7);
  let activeDate = month + "-01";
  let anchor = "";
  const selected = new Set();
  let calendarReady = false;
  let loading = false;
  let saving = false;
  let importPreview = null;
  let importPage = 0;
  let reading = false;
  let fileRevision = 0;

  const pane = smRegisterPage({
    route,
    id: "work-calendar-page",
    markup: `<header class="lt-page-head sm-target-head wc-page-head">
      <h2 class="sm-page-title">${title}</h2>
      <div class="wc-page-actions" role="group" aria-label="工作日历数据操作">
        ${smDataAction("import", "导入日历", 'data-wc-open-import aria-haspopup="dialog"')}
        <button type="button" class="link" data-wc-history aria-haspopup="dialog" aria-controls="ui-import-history">导入记录</button>
      </div>
    </header>
    <section class="lt-panel wc-panel" aria-label="按月维护工作日">
      <div class="wc-toolbar">
        <div class="wc-month-control" aria-label="日历月份">
          <button type="button" class="btn wc-arrow" data-wc-step="-1" aria-label="上个月">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg>
          </button>
          <button type="button" class="btn wc-month-trigger" data-wc-month aria-haspopup="dialog"
            aria-expanded="false" aria-controls="work-calendar-month-picker">
            <span></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10v9H3zM5 2v4m6-4v4M3 7h10"/></svg>
          </button>
          <div id="work-calendar-month-picker" class="nsp-period-panel" popover="auto" role="dialog" aria-label="选择工作日历月份"></div>
          <button type="button" class="btn wc-arrow" data-wc-step="1" aria-label="下个月">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>
          </button>
          <button type="button" class="btn" data-wc-today>本月</button>
        </div>
        <div class="wc-totals" data-wc-totals aria-label="本月日期统计"></div>
      </div>
      <p class="wc-guide">日报应交按已到期的工作日统计，个人请假免交。选中日期后可批量调整，按住 Shift 可连选。</p>
      <div class="wc-shell">
        <div class="wc-selection">
          <span class="wc-selected-count" data-wc-selection-count aria-live="polite"></span>
          <div class="wc-bulk" role="group" aria-label="日历操作">
            <button type="button" class="btn primary" data-wc-set="work">设为工作日</button>
            <button type="button" class="btn" data-wc-set="rest">设为休息日</button>
            <button type="button" class="btn" data-wc-set="default">恢复默认</button>
            <button type="button" class="btn wc-clear" data-wc-clear>清空选择</button>
          </div>
        </div>
        <div class="wc-weekdays" aria-hidden="true">${["一","二","三","四","五","六","日"].map(day => "<span>周" + day + "</span>").join("")}</div>
        <ol class="wc-days" data-wc-days></ol>
      </div>
      <div class="wc-page-feedback">
        <p data-wc-status role="status" aria-live="polite"></p>
        <button type="button" class="btn link" data-wc-retry hidden>重新加载</button>
      </div>
    </section>`,
    onShow() {
      renderMonth();
      if (!calendarReady) loadCalendar();
    }
  });

  const daysGrid = pane.querySelector("[data-wc-days]");
  const pageStatus = pane.querySelector("[data-wc-status]");
  const monthControl = pane.querySelector("[data-wc-month]");
  const monthPicker = pane.querySelector("#work-calendar-month-picker");
  const importTrigger = pane.querySelector("[data-wc-open-import]");
  const historyTrigger = pane.querySelector("[data-wc-history]");
  const resetButton = pane.querySelector('[data-wc-set="default"]');
  const retry = pane.querySelector("[data-wc-retry]");

  function monthDates() {
    const [year, number] = month.split("-").map(Number);
    const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
    return Array.from({ length }, (_, index) => month + "-" + String(index + 1).padStart(2, "0"));
  }

  function setPageStatus(message, error = false) {
    pageStatus.textContent = message;
    pageStatus.classList.toggle("is-error", error);
  }

  function renderMonth(focusDate = "") {
    const dates = monthDates();
    const today = dashboardToday();
    const leading = (new Date(dates[0] + "T00:00:00Z").getUTCDay() + 6) % 7;
    const trailing = (7 - (leading + dates.length) % 7) % 7;
    const workdays = dates.filter(date => workCalendarType(date) === "work").length;
    const overrides = dates.filter(date => Object.hasOwn(workCalendarOverrides, date)).length;
    const empty = '<li class="wc-blank" aria-hidden="true"></li>';
    const canEdit = calendarReady && !saving;
    const [year, monthNumber] = month.split("-").map(Number);
    monthControl.firstElementChild.textContent = `${year}年${monthNumber}月`;
    monthControl.setAttribute("aria-label", "选择工作日历月份，当前 " + monthControl.firstElementChild.textContent);
    daysGrid.setAttribute("aria-label", month + " 工作日历");
    daysGrid.innerHTML = empty.repeat(leading) + dates.map(date => {
      const type = workCalendarType(date);
      const modified = Object.hasOwn(workCalendarOverrides, date);
      const day = Number(date.slice(8));
      const isToday = date === today;
      return `<li><button class="wc-day" type="button" data-wc-date="${date}" data-type="${type}" data-today="${isToday}"
        aria-label="${date} ${workCalendarTypes[type]}${modified ? "，已调整" : ""}"${isToday ? ' aria-current="date"' : ""}
        aria-pressed="${selected.has(date)}" tabindex="${date === activeDate ? 0 : -1}"${canEdit ? "" : " disabled"}>
        <span class="wc-day-top"><b>${day}</b><span class="wc-day-markers" aria-hidden="true">
          ${modified ? '<span class="wc-adjusted">已调整</span>' : ""}${isToday ? '<span class="wc-today-label">今天</span>' : ""}
        </span></span>
        <span class="wc-day-type"><i aria-hidden="true"></i><span class="wc-type-full">${workCalendarTypes[type]}</span><span class="wc-type-compact" aria-hidden="true">${type === "work" ? "班" : "休"}</span></span>
      </button></li>`;
    }).join("") + empty.repeat(trailing);
    pane.querySelector("[data-wc-totals]").innerHTML = `
      <span class="wc-total" data-kind="work"><span>工作日</span><b>${workdays}</b></span>
      <span class="wc-total" data-kind="rest"><span>休息日</span><b>${dates.length - workdays}</b></span>
      <span class="wc-total" data-kind="adjusted"><span>已调整</span><b>${overrides}</b></span>`;
    pane.querySelector("[data-wc-selection-count]").textContent = "已选 " + selected.size + " 天";
    for (const button of pane.querySelectorAll("[data-wc-set], [data-wc-clear]")) {
      button.disabled = !canEdit || (button !== resetButton && !selected.size);
    }
    resetButton.title = selected.size ? "恢复所选日期的默认设置" : "恢复当前月的默认设置";
    importTrigger.disabled = !canEdit;
    pane.querySelector('[data-wc-step="-1"]').disabled = month <= "1000-01";
    pane.querySelector('[data-wc-step="1"]').disabled = month >= "9999-12";
    if (focusDate) daysGrid.querySelector(`[data-wc-date="${focusDate}"]`)?.focus({ preventScroll: true });
  }

  function selectMonth(value) {
    if (!/^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/.test(value)) return;
    if (monthPicker.matches(":popover-open")) monthPicker.hidePopover();
    month = value;
    const today = dashboardToday();
    activeDate = today.startsWith(month) ? today : month + "-01";
    selected.clear();
    anchor = "";
    renderMonth();
  }

  async function loadCalendar() {
    if (loading) return;
    loading = true;
    retry.hidden = true;
    if (!calendarReady) setPageStatus("正在读取工作日历…");
    try {
      await readWorkCalendar();
      calendarReady = true;
      setPageStatus("");
    } catch {
      setPageStatus("工作日历读取失败，请重新加载。", true);
      retry.hidden = false;
    } finally {
      loading = false;
      renderMonth();
    }
  }

  function restoreMonth() {
    if (!calendarReady || saving) return;
    const dates = monthDates();
    if (!dates.some(date => Object.hasOwn(workCalendarOverrides, date))) {
      setPageStatus("当前月已是默认工作日历。");
      return;
    }
    const review = document.createElement("dialog");
    review.id = "work-calendar-reset";
    review.className = "cec-dialog";
    review.setAttribute("role", "alertdialog");
    review.setAttribute("aria-labelledby", "work-calendar-reset-title");
    review.setAttribute("aria-describedby", "work-calendar-reset-description");
    review.innerHTML = `<form method="dialog">
      <h2 id="work-calendar-reset-title">恢复整月默认设置</h2>
      <p id="work-calendar-reset-description">将清除 ${monthControl.firstElementChild.textContent}的日期调整，恢复该月的默认日历。</p>
      <footer>
        <button type="submit" class="btn" value="cancel" autofocus>取消</button>
        <button type="submit" class="btn primary" value="restore">确认恢复</button>
      </footer>
    </form>`;
    review.addEventListener("close", () => {
      review.remove();
      if (review.returnValue === "restore") applyCalendarDates(dates, "default", resetButton);
      else resetButton.focus({ preventScroll: true });
    }, { once: true });
    document.body.append(review);
    review.showModal();
  }

  async function applyCalendarDates(dates, type, trigger) {
    if (saving || !calendarReady || !dates.length) return;
    saving = true;
    const patch = dates.map(date => [date, type === "default" ? "" : type]);
    renderMonth();
    try {
      const changed = await saveWorkCalendar(patch);
      selected.clear();
      anchor = "";
      if (type === "default") {
        setPageStatus(changed.length ? "已恢复 " + changed.length + " 天的默认设置。" : "日期已是默认设置。");
      } else {
        setPageStatus(changed.length ? "已更新 " + changed.length + " 天的工作日历。" : "所选日期已是该设置。");
      }
    } catch {
      setPageStatus("工作日历保存失败，请重试。", true);
    } finally {
      saving = false;
      renderMonth();
      if (!trigger.disabled) trigger.focus();
      else daysGrid.querySelector(`[data-wc-date="${activeDate}"]`)?.focus({ preventScroll: true });
    }
  }


  const importDayLimit = 3660;
  const importPageSize = 12;

  function importCalendarDate(value) {
    const text = String(value ?? "").trim().normalize("NFKC");
    const digits = /^([1-9]\d{3})(\d{2})(\d{2})$/.exec(text);
    const parts = digits || /^([1-9]\d{3})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ]\d{2}:\d{2}.*)?$/.exec(text);
    if (!parts) return "";
    const date = `${parts[1]}-${parts[2].padStart(2, "0")}-${parts[3].padStart(2, "0")}`;
    return riskValidDate(date) ? date : "";
  }

  function parseCalendarSheet(rows) {
    const headerIndex = rows.findIndex(row => {
      const labels = row.map(uiImportHeaderName);
      return labels.includes("日期") && labels.includes("日类型");
    });
    if (headerIndex < 0) throw Error("表格需要包含「日期」「日类型」两列。");
    const labels = rows[headerIndex].map(uiImportHeaderName);
    const dateIndex = labels.indexOf("日期");
    const typeIndex = labels.indexOf("日类型");
    if (dateIndex !== labels.lastIndexOf("日期") || typeIndex !== labels.lastIndexOf("日类型")) {
      throw Error("表格的「日期」或「日类型」列重复。");
    }
    const entries = [], issues = [];
    let skippedCount = 0;
    for (const [index, row] of rows.slice(headerIndex + 1).entries()) {
      if (!row.some(value => String(value ?? "").trim())) {
        skippedCount++;
        continue;
      }
      if (String(row[dateIndex] ?? "").startsWith("【示例】")) continue;
      const source = "第 " + (row.sourceRow || headerIndex + index + 2) + " 行";
      const inputDate = String(row[dateIndex] ?? "");
      const inputType = String(row[typeIndex] ?? "").trim();
      const date = importCalendarDate(row[dateIndex]);
      const type = Object.keys(workCalendarTypes).find(key => workCalendarTypes[key] === inputType);
      if (!date || !type) {
        issues.push({
          row: source,
          values: [inputDate, inputType],
          reason: !date ? "日期无效，请填写年月日" : "日类型应为工作日或休息日"
        });
        continue;
      }
      entries.push({ date, type, source });
    }
    return { entries, issues, skippedCount };
  }

  function parseICalendar(text) {
    const lines = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").replace(/^\uFEFF/, "").split("\n");
    if (!lines.some(line => line.trim().toUpperCase() === "BEGIN:VCALENDAR")) {
      throw Error("文件内容不是有效的 iCalendar 日历。");
    }
    const entries = [], issues = [];
    let event, number = 0, nested = 0;
    for (const line of lines) {
      const property = /^([^;:]+)(?:;(?:[^":]|"[^"]*")*)?:(.*)$/.exec(line.trimEnd());
      if (!property) continue;
      const key = property[1].toUpperCase();
      const value = property[2];
      if (!event) {
        if (key === "BEGIN" && value.toUpperCase() === "VEVENT") {
          event = new Map();
          number++;
          nested = 0;
        }
        continue;
      }
      if (key === "BEGIN") {
        nested++;
        continue;
      }
      if (key === "END") {
        if (nested) {
          nested--;
          continue;
        }
        if (value.toUpperCase() !== "VEVENT") continue;
        const subject = (event.get("SUMMARY") || "全天事件").replace(/\\[nN]/g, " ").replace(/\\([,;\\])/g, "$1").trim().slice(0, 140);
        const source = "事件 " + number + " · " + subject;
        const issue = reason => issues.push({ row: source, values: [event.get("DTSTART") || "", ""], reason });
        const start = /^\d{8}$/.test(event.get("DTSTART") ?? "") ? importCalendarDate(event.get("DTSTART")) : "";
        const endField = event.get("DTEND");
        const duration = event.get("DURATION");
        const durationMatch = /^P(\d+)(D|W)$/i.exec(duration ?? "");
        const durationDays = durationMatch ? Number(durationMatch[1]) * (durationMatch[2].toUpperCase() === "W" ? 7 : 1) : 1;
        if (event.get("STATUS")?.toUpperCase() === "CANCELLED" || ["RRULE","RDATE","EXDATE","RECURRENCE-ID"].some(field => event.has(field))) {
          issue("已跳过取消或重复事件");
        } else if (!start || (endField && !/^\d{8}$/.test(endField)) || (duration && !durationMatch)) {
          issue("仅导入有明确日期的全天事件");
        } else {
          const end = endField ? importCalendarDate(endField)
            : durationDays > 0 && durationDays <= importDayLimit ? shiftDate(start, durationDays) : "";
          const length = end ? pwwDayDiff(start, end) : 0;
          if (!end || !riskValidDate(end) || length < 1 || length > importDayLimit) {
            issue("事件的日期区间无效或过长");
          } else {
            if (entries.length + length > importDayLimit * 3) throw Error("日历事件展开后超过处理范围，请拆分文件后导入。");
            const type = /补班|上班|工作日|调班|[（(]班[）)]/u.test(subject) ? "work"
              : /休息|放假|假期|假日|元旦|春节|清明|劳动节|端午|中秋|国庆|[（(]休[）)]/u.test(subject) ? "rest" : "";
            for (let date = start; date < end; date = shiftDate(date, 1)) entries.push({ date, type, source });
          }
        }
        event = undefined;
        continue;
      }
      if (!nested) event.set(key, value);
    }
    if (event) issues.push({ row: "事件 " + number, values: [event.get("DTSTART") || "", ""], reason: "缺少结束标记" });
    return { entries, issues };
  }

  async function readImportFile(file) {
    if (file.size > 5 * 1024 * 1024) throw Error("单次文件不能超过 5 MB。");
    if (!/\.(?:ics|xlsx|csv)$/i.test(file.name)) throw Error("请选择 .ics、.xlsx 或 .csv 文件。");
    const { entries, issues, skippedCount = 0 } = /\.ics$/i.test(file.name)
      ? parseICalendar(await file.text()) : parseCalendarSheet(await cwReadFile(file));
    const groups = new Map();
    for (const { date, type, source } of entries) {
      const row = groups.get(date) ?? { date, types: new Set(), records: [] };
      if (type) row.types.add(type);
      row.records.push({ source, type });
      groups.set(date, row);
    }
    if (groups.size > importDayLimit) throw Error("单次最多导入 3,660 个日期，请拆分文件。");
    const rows = [...groups.values()].sort((a, b) => a.date.localeCompare(b.date)).map(({ date, types, records }) => ({
      date, type: types.size === 1 ? [...types][0] : "",
      source: [...new Set(records.map(record => record.source))].slice(0, 3).join("、"),
      conflict: types.size > 1,
      records
    }));
    return { rows, issues, skippedCount };
  }


  const dialog = document.createElement("dialog");
  dialog.id = "work-calendar-import";
  dialog.dataset.uiImportPrepared = "true";
  dialog.setAttribute("aria-labelledby", "wc-import-title");
  dialog.innerHTML = `<header class="wc-import-head">
      <h3 id="wc-import-title">导入工作日历</h3>
      <button type="button" class="iconbtn" data-wc-import-close aria-label="关闭导入弹窗">×</button>
    </header>
    <div class="wc-import-body">
      <div class="wc-import-guide ui-import-template">
        <div><p>支持 .ics、.xlsx、.csv。表格填写日期（YYYY-MM-DD）和日类型（工作日或休息日）。</p>
        <p>ICS 读取全天事件。请核对日期类型，定时或重复事件会在校验结果中列出。</p></div>
        <button type="button" class="link" data-wc-template>下载模板</button>
      </div>
      <label><input id="wc-calendar-file" type="file" accept=".ics,.xlsx,.csv"
        aria-label="添加日历文件" data-upload-hint="支持 .ics、.xlsx、.csv，单次不超过 5 MB"></label>
      <p data-wc-import-status role="status" aria-live="polite"></p>
      <section data-wc-preview hidden aria-label="导入预览">
        <div class="wc-import-summary" data-wc-import-summary></div>
        <div class="wc-preview-actions" data-wc-preview-actions hidden>
          <span>待确认日期默认跳过</span>
          <button type="button" class="btn small" data-wc-import-fill="work">设为工作日</button>
          <button type="button" class="btn small" data-wc-import-fill="rest">设为休息日</button>
        </div>
        <div class="wc-preview-table" data-wc-preview-table></div>
        <div class="wc-preview-pages" data-wc-preview-pages></div>
        <details class="wc-import-issues" data-wc-issues hidden></details>
      </section>
    </div>
    <footer class="wc-import-foot">
      <button type="button" class="btn" data-wc-import-close>取消</button>
      <button type="button" class="btn primary" data-wc-confirm disabled>确认导入</button>
    </footer>`;
  const fileInput = dialog.querySelector("input[type=file]");
  uiUploadMount(fileInput);
  document.body.append(dialog);
  const importStatus = dialog.querySelector("[data-wc-import-status]");
  const confirm = dialog.querySelector("[data-wc-confirm]");
  const preview = dialog.querySelector("[data-wc-preview]");

  function setImportStatus(message, error = false) {
    importStatus.textContent = message;
    importStatus.classList.toggle("is-error", error);
  }

  function renderImportPreview(focusDate = "") {
    if (!importPreview) {
      preview.hidden = true;
      confirm.disabled = true;
      return;
    }
    preview.hidden = false;
    const { rows, issues } = importPreview;
    const pending = rows.filter(row => !row.type).length;
    const changed = rows.filter(row => row.type && row.type !== workCalendarType(row.date));
    const existing = changed.filter(row => Object.hasOwn(workCalendarOverrides, row.date)).length;
    const unchanged = rows.length - pending - changed.length;
    const start = importPage * importPageSize;
    const end = Math.min(start + importPageSize, rows.length);
    preview.querySelector("[data-wc-import-summary]").innerHTML = `<span>新增调整 <b>${changed.length - existing}</b> 天</span>
      <span>更新 <b>${existing}</b> 天</span><span>无变化 <b>${unchanged}</b> 天</span>
      <span>待确认 <b>${pending}</b> 天</span>`;
    preview.querySelector("[data-wc-preview-actions]").hidden = !pending;
    preview.querySelector("[data-wc-preview-table]").innerHTML = rows.length ? `<table aria-label="日历导入预览">
      <thead><tr><th scope="col">日期</th><th scope="col">文件记录</th><th scope="col">当前类型</th><th scope="col">导入类型</th></tr></thead>
      <tbody>${rows.slice(start, end).map(row => `<tr>
        <td>${row.date}</td><td>${esc(row.source)}${row.conflict ? '<span class="wc-conflict">类型冲突</span>' : ""}</td>
        <td>${workCalendarTypes[workCalendarType(row.date)]}</td>
        <td><select data-wc-import-date="${row.date}" aria-label="${row.date} 导入类型"${saving ? " disabled" : ""}>
          <option value="">跳过</option>
          ${Object.entries(workCalendarTypes).map(([type, label]) => `<option value="${type}"${row.type === type ? " selected" : ""}>${label}</option>`).join("")}
        </select></td>
      </tr>`).join("")}</tbody>
    </table>` : '<p class="wc-empty">文件中暂无可导入的日期。</p>';
    preview.querySelector("[data-wc-preview-pages]").innerHTML = rows.length > importPageSize ? `
      <span>${start + 1}–${end} / ${rows.length} 天</span>
      <button type="button" class="btn small" data-wc-preview-step="-1"${start ? "" : " disabled"}>上一页</button>
      <button type="button" class="btn small" data-wc-preview-step="1"${end < rows.length ? "" : " disabled"}>下一页</button>` : "";
    const problemList = preview.querySelector("[data-wc-issues]");
    problemList.hidden = !issues.length;
    problemList.innerHTML = issues.length ? `<summary>校验提示 ${issues.length} 条</summary>
      <ul>${issues.slice(0, 30).map(issue => "<li>" + esc(issue.row) + " · " + esc(issue.reason) + "</li>").join("")}</ul>
      ${issues.length > 30 ? '<p>已展示前 30 条提示。</p>' : ""}` : "";
    confirm.disabled = reading || saving || !changed.length;
    confirm.textContent = saving ? "保存中…" : changed.length ? "确认导入（" + changed.length + " 天）" : "确认导入";
    if (focusDate) preview.querySelector(`[data-wc-import-date="${focusDate}"]`)?.focus({ preventScroll: true });
  }

  function buildCalendarImportRecord(file, { rows = [], issues = [], skippedCount = 0, fileError = "" }) {
    const failedRows = [...issues];
    let successCount = 0;
    for (const row of rows) {
      if (row.type) {
        successCount += row.records.length;
        continue;
      }
      for (const record of row.records) {
        failedRows.push({
          row: record.source,
          values: [row.date, workCalendarTypes[record.type] || ""],
          reason: row.conflict ? "日期类型冲突，未确认导入类型" : "未确认导入类型，已跳过"
        });
      }
    }
    const totalRows = successCount + failedRows.length;
    if (fileError) failedRows.push({ row: "—", values: [], reason: fileError });
    return {
      id: crypto.randomUUID(),
      module: workCalendarImportModule,
      file: file.name,
      at: new Date().toISOString(),
      actor: "管理员",
      status: failedRows.length ? (successCount ? "部分失败" : "导入失败") : "导入成功",
      rows: totalRows,
      totalRows,
      successCount,
      failureCount: failedRows.length,
      skippedCount,
      headers: ["日期", "日类型"],
      failedRows
    };
  }

  async function loadImportPreview() {
    const revision = ++fileRevision;
    const file = fileInput.files?.[0];
    importPreview = null;
    importPage = 0;
    reading = !!file;
    setImportStatus(file ? "正在校验日历文件…" : "");
    renderImportPreview();
    if (!file) return;
    let rejection;
    try {
      const parsed = await readImportFile(file);
      if (!dialog.open || revision !== fileRevision) return;
      importPreview = parsed;
      if (parsed.rows.length) {
        setImportStatus("请核对日期类型，确认后更新工作日历。");
      } else {
        const fileError = parsed.issues.length ? "" : "文件中暂无可导入的日期。";
        setImportStatus(fileError || "请查看校验提示。", !!fileError);
        rejection = buildCalendarImportRecord(file, { ...parsed, fileError });
      }
    } catch (error) {
      if (!dialog.open || revision !== fileRevision) return;
      const fileError = error.message || "文件读取失败，请重新选择。";
      setImportStatus(fileError, true);
      rejection = buildCalendarImportRecord(file, { fileError });
    } finally {
      if (revision === fileRevision) {
        reading = false;
        renderImportPreview();
      }
    }
    if (rejection) {
      try {
        await saveWorkCalendar([], rejection);
      } catch {
        if (dialog.open && revision === fileRevision) {
          setImportStatus(importStatus.textContent + " 导入记录保存失败。", true);
        }
      }
    }
  }

  async function confirmImport() {
    const file = fileInput.files?.[0];
    if (!file || !importPreview || saving || reading) return;
    const patch = importPreview.rows.filter(row => row.type && row.type !== workCalendarType(row.date)).map(row => [row.date, row.type]);
    if (!patch.length) return;
    saving = true;
    fileInput.disabled = true;
    renderImportPreview();
    try {
      const changed = await saveWorkCalendar(patch, buildCalendarImportRecord(file, importPreview));
      const first = changed[0];
      if (first && !changed.some(date => date.startsWith(month))) selectMonth(first.slice(0, 7));
      selected.clear();
      anchor = "";
      setPageStatus(changed.length ? "已导入 " + changed.length + " 天的工作日历。" : "相关日期已是本次导入设置。");
      dialog.close();
    } catch {
      setImportStatus("导入保存失败，请重试。", true);
    } finally {
      saving = false;
      fileInput.disabled = false;
      renderMonth();
      if (dialog.open) renderImportPreview();
    }
  }

  function downloadCalendarTemplate() {
    const url = URL.createObjectURL(new Blob(["\uFEFF日期,日类型\r\n"], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "工作日历导入模板.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  uiBindNaturalPeriod({
    trigger: monthControl,
    panel: monthPicker,
    modes: ["month"],
    getSelection: () => {
      const [year, value] = month.split("-").map(Number);
      return { mode: "month", year, value };
    },
    getMinDate: () => "1000-01-01",
    getMaxDate: () => "9999-12-31",
    onApply: ({ year, value }) => selectMonth(`${year}-${String(value).padStart(2, "0")}`)
  });
  monthPicker.addEventListener("toggle", () => {
    if (!monthPicker.matches(":popover-open")) return;
    (monthPicker.querySelector('[data-natural-value][aria-pressed="true"]') ??
      monthPicker.querySelector("[data-natural-value]:not(:disabled)"))?.focus({ preventScroll: true });
  });
  monthPicker.addEventListener("keydown", event => {
    const button = event.target.closest("[data-natural-value]");
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (!button || !offset) return;
    event.preventDefault();
    const next = Number(button.dataset.naturalValue) + offset;
    monthPicker.querySelector(`[data-natural-value="${next}"]:not(:disabled)`)?.focus({ preventScroll: true });
  });
  daysGrid.addEventListener("click", event => {
    const button = event.target.closest("[data-wc-date]");
    if (!button || saving) return;
    const date = button.dataset.wcDate;
    activeDate = date;
    if (event.shiftKey && anchor) {
      const [first, last] = [date, anchor].sort();
      monthDates().filter(day => day >= first && day <= last).forEach(day => selected.add(day));
    } else if (selected.has(date)) selected.delete(date);
    else selected.add(date);
    anchor = date;
    renderMonth(date);
  });
  daysGrid.addEventListener("keydown", event => {
    const button = event.target.closest("[data-wc-date]");
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!button || !Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    const target = shiftDate(button.dataset.wcDate, moves[event.key]);
    const next = daysGrid.querySelector(`[data-wc-date="${target}"]`);
    if (!next) return;
    button.tabIndex = -1;
    next.tabIndex = 0;
    activeDate = target;
    next.focus();
  });
  pane.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-wc-step")) selectMonth(dateRangeMonthShift(month, Number(button.dataset.wcStep)));
    else if (button.hasAttribute("data-wc-today")) selectMonth(dashboardToday().slice(0, 7));
    else if (button.hasAttribute("data-wc-clear")) {
      selected.clear();
      anchor = "";
      renderMonth();
    } else if (button === resetButton && !selected.size) restoreMonth();
    else if (button.hasAttribute("data-wc-set")) applyCalendarDates([...selected], button.dataset.wcSet, button);
    else if (button.hasAttribute("data-wc-retry")) loadCalendar();
    else if (button.hasAttribute("data-wc-open-import")) {
      fileInput.value = "";
      uiUploadPaint(fileInput);
      importPreview = null;
      reading = false;
      setImportStatus("");
      renderImportPreview();
      dialog.showModal();
    }
  });

  historyTrigger.addEventListener("click", async () => {
    historyTrigger.disabled = true;
    try {
      workCalendarImportRecords = await readWorkCalendarImportRecords();
    } catch {
      setPageStatus("导入记录读取失败，请重试。", true);
      return;
    } finally {
      historyTrigger.disabled = false;
    }
    if (!pane.hidden) {
      historyTrigger.focus({ preventScroll: true });
      uiImportHistory(workCalendarImportModule);
    }
  });
  fileInput.addEventListener("change", loadImportPreview);
  dialog.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || saving) return;
    if (button.hasAttribute("data-wc-import-close")) dialog.close();
    else if (button.hasAttribute("data-wc-template")) downloadCalendarTemplate();
    else if (button.hasAttribute("data-wc-confirm")) confirmImport();
    else if (button.hasAttribute("data-wc-preview-step")) {
      importPage += Number(button.dataset.wcPreviewStep);
      renderImportPreview();
    } else if (button.hasAttribute("data-wc-import-fill")) {
      importPreview.rows.forEach(row => { if (!row.type) row.type = button.dataset.wcImportFill; });
      renderImportPreview();
    }
  });
  dialog.addEventListener("change", event => {
    const control = event.target.closest("[data-wc-import-date]");
    if (!control || saving) return;
    const row = importPreview?.rows.find(row => row.date === control.dataset.wcImportDate);
    if (row) {
      row.type = control.value;
      renderImportPreview(row.date);
    }
  });
  dialog.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
  dialog.addEventListener("close", () => {
    ++fileRevision;
    if (!pane.hidden && !importTrigger.disabled) importTrigger.focus();
  });
  document.addEventListener(workCalendarChangedEvent, () => {
    if (!pane.hidden) renderMonth();
    if (dialog.open) renderImportPreview();
  });
  window.addEventListener("focus", () => {
    if (calendarReady && !saving) readWorkCalendar().catch(() => {});
  });
})();
