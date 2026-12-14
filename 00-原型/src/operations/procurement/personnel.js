function assessMonthlyPersonnelScore(period, { reports = null, warnings = null, tasks = null }, asOf = Date.now()) {
  const inPeriod = date => date && date.slice(0, 10) >= period.start && date.slice(0, 10) <= period.cutoff;
  const toTime = date => typeof date === "string" && date.length === 10 ? Date.parse(wn(date)) : Date.parse(date);
  const reportDays = new Map();
  for (const row of reports ?? []) {
    if (!inPeriod(row.date) || !(toTime(row.deadline) <= asOf)) continue;
    if (row.exempt && row.exempt !== "休息日") continue;
    const scheduled = !row.exempt && workCalendarType(row.date.slice(0, 10)) === "work";
    const received = row.submitted && toTime(row.submitted) <= asOf;
    if (!scheduled && !received) continue;
    const day = reportDays.get(row.date) ?? { ...row, submitted: "", items: [], contentKnown: true, scheduled: false };
    if (scheduled) {
      day.scheduled = true;
      day.exempt = "";
    }
    if (received) {
      if (!day.submitted || toTime(row.submitted) < toTime(day.submitted)) day.submitted = row.submitted;
      if (Array.isArray(row.items)) day.items.push(...row.items);
      else day.contentKnown = false;
    }
    reportDays.set(row.date, day);
  }
  const reportEvidence = [...reportDays.values()].sort((left, right) => left.date.localeCompare(right.date));
  const daily = reportEvidence.filter(day => day.scheduled);
  const submission = reports?.length ? w2(daily, new Date(asOf).toISOString()) : null;
  const contentKnown = reportEvidence.length > 0 && reportEvidence.every(day => day.contentKnown);
  const coverageKnown = Array.isArray(warnings) && Array.isArray(tasks);

  const activeWarnings = new Map((warnings ?? []).filter(item => item.id && inPeriod(item.date)).map(item => [item.id, item]));
  const keyWork = new Map(activeWarnings);
  for (const task of tasks ?? []) {
    if (task.id && (inPeriod(task.date) || inPeriod(task.due))) keyWork.set(task.id, task);
  }
  const notes = new Map();
  for (const day of reportEvidence) {
    for (const item of day.items) {
      if (!item.id) continue;
      if (!notes.has(item.id)) notes.set(item.id, []);
      notes.get(item.id).push({ ...item, date: day.date });
    }
  }
  const work = [...keyWork.values()];
  const tasksDue = work.filter(item => inPeriod(item.due) && toTime(item.due) <= asOf);
  const states = {
    submission: { known: daily.length > 0, missing: "缺少到期日报的应交记录" },
    disclosure: { known: contentKnown && Array.isArray(warnings), missing: "待核对员工日报与系统预警清单" },
    followUp: { known: contentKnown && coverageKnown, missing: "待核对日报、预警及关键任务" },
    closure: { known: coverageKnown && (contentKnown || tasksDue.every(item => item.closedAt && toTime(item.closedAt) <= toTime(item.due))),
      missing: "待核对计划节点、实际闭环及延期说明" }
  };
  const deductions = Object.fromEntries(personnelScoreDimensions.map(({ key }) => [key, []]));
  const record = (key, item, points, label) => deductions[key].push({ points, label, title: item.title, date: item.date || item.due });
  const matchingNotes = item => (notes.get(item.id) ?? []).filter(note => !item.date || note.date >= item.date.slice(0, 10));
  for (const day of daily) {
    if (!day.submitted) record("submission", day, 4, "应交未交");
    else if (toTime(day.submitted) > toTime(day.deadline)) record("submission", day, 2, "迟交");
  }
  if (states.disclosure.known) {
    for (const warning of activeWarnings.values()) {
      const entries = matchingNotes(warning);
      if (!entries.length) record("disclosure", warning, 10, "预警事项未披露");
      else if (!entries.some(entry => entry.riskStatus)) record("disclosure", warning, 5, "仅写标题，未说明风险现状");
    }
  }
  if (states.followUp.known) {
    for (const item of work) {
      const entries = matchingNotes(item);
      const recorded = ["progress", "action", "coordination"].every(field => entries.some(entry => entry[field]));
      if (recorded) continue;
      if (entries.some(entry => entry.progress || entry.action || entry.coordination)) {
        states.followUp = { known: false, missing: "部分跟进记录待核对", pending: item.title };
      } else if (entries.some(entry => entry.result)) record("followUp", item, 5, "只写结果，缺少过程");
      else record("followUp", item, 10, "缺少跟进信息");
    }
  }
  if (states.closure.known) {
    for (const item of tasksDue) {
      if (item.closedAt && toTime(item.closedAt) <= toTime(item.due)) continue;
      const entries = matchingNotes(item);
      const hasReason = entries.some(entry => entry.delayReason);
      const hasPlan = entries.some(entry => entry.recoveryPlan);
      if (hasReason !== hasPlan) {
        states.closure = { known: false, missing: "延期说明待复核", pending: item.title };
      } else {
        record("closure", { ...item, date: item.due }, hasReason ? 5 : 10,
          hasReason ? "未按期闭环，已记录原因和补救计划" : "未按期闭环，无延期说明");
      }
    }
  }

  const dimensions = personnelScoreDimensions.map(rule => {
    const state = states[rule.key], entries = deductions[rule.key];
    const deducted = entries.reduce((sum, entry) => sum + entry.points, 0);
    return { ...rule, score: state.known ? Math.max(0, rule.weight - deducted) : null, entries,
      pending: state.known ? "" : state.missing + (state.pending ? " · " + state.pending : "") };
  });
  const flags = [];
  if (deductions.disclosure.filter(entry => entry.points === 10).length >= 2) flags.push("多次未披露预警");
  if (deductions.closure.filter(entry => entry.points === 10).length >= 2) flags.push("多次逾期无说明");
  return {
    dimensions, flags, daily, submission, work,
    total: dimensions.every(({ score }) => score !== null) ? Di(dimensions, "score") : null
  };
}

const personnelScoreCaseTopics = {
  "采购部": {
    risk: ["供应商资质有效性预警", "报价超目标成本预警"],
    work: ["确认备选供应商准入节点", "跟进报价复核与供应商整改"],
    status: "已汇总异常单据，待确认责任岗位反馈。",
    action: "逐笔核对供应商资料与报价依据，登记处理时限。",
    coordination: "已与供应商及责任采购确认下一次反馈时间。",
    reason: "供应商补交资料晚于约定时间。",
    plan: "确认资料补交清单，复核后安排验收。"
  },
  "计划管理部": {
    risk: ["爆款库存短缺预警", "翻新请购缺口预警"],
    work: ["核对重点 SPU 的库存和在途量", "确认补货及翻新请购排期"],
    status: "已核对可售库存，待锁定可提前到仓的批次。",
    action: "按渠道拆分补货量，核对在途单和工厂可发量。",
    coordination: "已与订单管理部核对交期并记录可承诺数量。",
    reason: "工厂尚未确认物料齐套日期。",
    plan: "先落实可发批次，后续批次按工厂承诺日期跟进。"
  },
  "订单管理部": {
    risk: ["新机交付延期预警", "翻新采购单临近考核交付日期"],
    work: ["核对采购单尾批交付计划", "确认翻新采购单分批补交"],
    status: "工厂已反馈可交付数量，尾批仍在排产。",
    action: "逐笔核对采购量和未交付数量，更新尾批交付计划。",
    coordination: "已与工厂及发货部确认可提货窗口。",
    reason: "尾批复验完成时间晚于原计划。",
    plan: "先安排合格批次提货，尾批复验后分批补交。"
  },
  "发货部": {
    risk: ["订单审核逾时预警", "云仓渠道锁定数量不足"],
    work: ["核对待审订单与揽收回传", "按渠道复核云仓锁定数量"],
    status: "已完成出库单核对，仍有面单待回传。",
    action: "核对聚水潭订单状态、揽收时间及云仓锁定记录。",
    coordination: "已向承运方与渠道库存人员确认差异及反馈时间。",
    reason: "承运方尚未回传部分面单轨迹。",
    plan: "先核对交接单，再按承运方补传结果更新台账。"
  }
};

function personnelScoreExampleEvidence(person, department, period, rosterIndex) {
  const generated = qC(person.name, rosterIndex, period.start, q(period.cutoff, 1));
  const reports = generated.daily.filter(report => report.date <= period.cutoff).map(report => ({ ...report, items: [] }));
  const matched = reports.filter(report => report.submitted && Date.parse(report.submitted) <= Date.now()
    && Date.parse(report.deadline) <= Date.now());
  const topic = personnelScoreCaseTopics[department];
  const firstReport = matched[0];
  const warnings = firstReport ? topic.risk.map((title, index) => ({
    id: "warning-" + index, title, date: firstReport.date
  })) : [];
  const tasks = generated.tasks.filter(task => task.due <= period.cutoff).slice(0, 2).map((task, index) => ({
    id: task.key, title: topic.work[index], date: period.start, due: task.due, closedAt: task.closedAt
  }));
  for (const [index, item] of [...warnings, ...tasks].entries()) {
    if (!firstReport) break;
    const mode = (rosterIndex + index) % 7;
    const report = matched[Math.min(index + 1, matched.length - 1)];
    if (mode === 0) continue;
    const note = { id: item.id, title: item.title };
    if (mode >= 2) note.riskStatus = topic.status;
    if (mode === 2) note.result = "已取得本批次核对结果。";
    if (mode >= 3) Object.assign(note, { progress: topic.status, action: topic.action, coordination: topic.coordination });
    if (mode >= 4 && item.due && (!item.closedAt || item.closedAt.slice(0, 10) > item.due)) {
      Object.assign(note, { delayReason: topic.reason, recoveryPlan: topic.plan });
    }
    report.items.push(note);
  }
  return { reports, warnings, tasks };
}

function personnelScoreTaskLedger(department) {
  Wre();
  return Object.values(te).filter(task => task.gdLedger && !task.deletedAt
    && yw(task.department, false) === department && !task.sample && !String(task.id).startsWith("manual|sample|"));
}

function monthlyPersonnelRows(roster, department, period) {
  const ledger = personnelScoreTaskLedger(department);
  const month = period.start.slice(0, 7);
  const current = Ma().slice(0, 7);
  const allowExamples = department === "采购部" || month === current || month === kn(current, -1);
  return roster.map((profile, index) => {
    const assigned = ledger.filter(task => bw(task.primaryOwner).includes(profile.name));
    const tasks = assigned.filter(task => [task.registrationDate, task.due].some(date => date >= period.start && date <= period.cutoff))
      .map(task => ({ id: task.id, title: task.title, date: task.registrationDate,
        due: task.due, closedAt: task.status === "done" ? task.completedAt : "" }));
    const example = allowExamples && tasks.length === 0;
    const evidence = example ? personnelScoreExampleEvidence(profile, department, period, index) : { tasks };
    const assessment = assessMonthlyPersonnelScore(period, evidence);
    const scoreKey = "score-month:" + period.start + ":" + profile.name;
    const override = department === "采购部" ? Ae.scores[scoreKey] : null;
    const base = assessment.total;
    const reviewed = Number.isFinite(override?.score);
    const score = reviewed ? override.score : base;
    const source = example ? "内置日报与业务台账" : "本地任务台账";
    const advice = assessment.dimensions.filter(({ entries }) => entries.length).map(({ key }) => ({
      submission: "核对应交日期和提交时限，及时补齐漏交日报。",
      disclosure: "逐条对照系统预警，在日报补充风险现状、卡点与协同需求。",
      followUp: "按事项记录实际进度、跟进动作及协同反馈。",
      closure: "逐项确认计划节点，逾期时同步记录原因和补救安排。"
    })[key]);
    const deviations = assessment.dimensions.flatMap(({ key, label, entries }) => {
      const count = key === "closure" ? entries.filter(entry => entry.points === 10).length : entries.length;
      return count ? [{ label: key === "closure" ? "缺少方案" : "工作遗漏",
        text: label + " · " + count + " 条待整改记录", count }] : [];
    });
    const work = assessment.work.slice(0, 4).map(({ title }) => title);
    const nextMonthEnd = q(kn(month, 2) + "-01", -1);
    const next = assigned.filter(task => task.due > period.end && task.due <= nextMonthEnd && task.status !== "done")
      .slice(0, 3).map(task => task.due + " · " + task.title);
    if (example && !next.length) next.push(personnelScoreCaseTopics[department].plan);
    const person = { ...profile, name: profile.name, owner: profile.name, department, role: profile.role, period,
      chain: index % 4, tier: js(index % 4, index).tier,
      key: "PERSON-" + scoreKey, kind: "person", scoreKey, score, base, override: reviewed ? override : null, assessment,
      source, example, reports: assessment.daily, date: period.cutoff, due: q(period.cutoff, 7),
      issue: deviations.map(row => row.text).join("。") || "核对日报、系统预警与任务节点的月度记录。",
      level: Number.isFinite(score) && score < 70 ? "高危" : "中风险",
      metric: Number.isFinite(score) ? formatProcurementScore(score) + " 分" : "待评分"
    };
    return { person, work, next, advice, deviations };
  });
}

const procurementScoreColumnStorage = "procurement-score-visible-columns-v2";
const procurementScoreDefaultColumns = ["advice", "work", "next", "deviations"];
const procurementScoreVisibleColumns = readPersonnelScoreColumns(procurementScoreColumnStorage);

function readPersonnelScoreColumns(storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) return new Set(saved.filter(key => procurementScoreDefaultColumns.includes(key)));
  } catch {}
  return new Set(procurementScoreDefaultColumns);
}

function setPersonnelScoreColumn(option, columns, storageKey) {
  const key = option.dataset.pbScoreColumnChoice;
  if (option.checked) columns.add(key);
  else columns.delete(key);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...columns]));
  } catch {}
}

function procurementScoreBand(score) {
  return procurementScoreBands.find(({ min }) => score >= min) ?? procurementScoreBands.at(-1);
}

function procurementScoreMonday(date) {
  return q(date, -((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7));
}

function procurementScorePeriod() {
  return personnelScorePeriod(procurementScoreMonth);
}

function personnelScorePeriod(selectedMonth) {
  const today = Ma();
  const month = selectedMonth || today.slice(0, 7);
  const end = q(kn(month, 1) + "-01", -1);
  return { mode: "month", start: month + "-01", end, cutoff: end < today ? end : today };
}

function procurementScorePeriodLabel({ start, cutoff }) {
  return [start, cutoff].map(date => date.slice(2).replaceAll("-", "/")).join(" — ");
}

const personnelScoreMonthPickers = new WeakMap();

function syncProcurementScorePeriod(header, active) {
  let toolbar = header.querySelector(":scope > .pb-week-score-period");
  if (!active) {
    personnelScoreMonthPickers.get(toolbar)?.destroy();
    toolbar?.remove();
    return;
  }
  if (!toolbar) {
    toolbar = document.createElement("div");
    toolbar.className = "pb-week-score-period";
    header.append(toolbar);
  }
  renderPersonnelScorePeriod(toolbar, procurementScorePeriod(), "pb-score-month-picker");
}

function bindPersonnelScoreMonthPicker(toolbar) {
  const field = toolbar.querySelector("[data-pb-score-month]");
  const trigger = toolbar.querySelector("[data-pb-score-month-trigger]");
  const panel = toolbar.querySelector(".pb-score-month-picker");
  const picker = R_({
    trigger, panel, modes: ["month"],
    getSelection: () => {
      const [year, month] = field.value.split("-").map(Number);
      return { mode: "month", year, value: month };
    },
    getMinDate: () => field.min + "-01",
    getMaxDate: Ma,
    onApply: ({ year, value }) => {
      const month = `${year}-${String(value).padStart(2, "0")}`;
      if (month === field.value) return;
      field.value = month;
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  personnelScoreMonthPickers.set(toolbar, picker);
  panel.addEventListener("keydown", (event) => {
    const button = event.target.closest("[data-natural-value]");
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (!button || !offset) return;
    const next = Number(button.dataset.naturalValue) + offset;
    const target = panel.querySelector(`[data-natural-value="${next}"]:not(:disabled)`);
    event.preventDefault();
    target?.focus({ preventScroll: true });
  });
}

function renderPersonnelScorePeriod(toolbar, period, panelId) {
  if (!toolbar.querySelector("[data-pb-score-month]")) {
    personnelScoreMonthPickers.get(toolbar)?.destroy();
    const calendarIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="14" rx="2"></rect><path d="M8 3v6m8-6v6M4 11h16"></path></svg>';
    toolbar.innerHTML = `<button type="button" class="pm-week-range-trigger" data-pb-score-month-trigger aria-haspopup="dialog" aria-expanded="false" aria-controls="${panelId}"><span></span>${calendarIcon}</button>
      <input type="month" data-pb-score-month hidden>
      <div id="${panelId}" class="nsp-period-panel pb-score-month-picker" popover="auto" role="dialog" aria-label="选择人员评分月份"></div>`;
    bindPersonnelScoreMonthPicker(toolbar);
  }
  const field = toolbar.querySelector("[data-pb-score-month]");
  const trigger = toolbar.querySelector("[data-pb-score-month-trigger]");
  field.min = Vi.slice(0, 7);
  field.max = Ma().slice(0, 7);
  field.value = period.start.slice(0, 7);
  const [year, month] = field.value.split("-").map(Number);
  trigger.firstElementChild.textContent = `${year}年 ${month}月`;
  trigger.setAttribute("aria-label", "选择人员评分月份，当前 " + trigger.firstElementChild.textContent);
  trigger.title = "统计范围 " + procurementScorePeriodLabel(period);
}
window.__PB_SYNC_SCORE_PERIOD__ = syncProcurementScorePeriod;

function renderProcurementScoreBody() {
  const view = b("#pb-management > .pb-content > .pb-week-score");
  if (!view) return false;
  view.innerHTML = Xt("management", renderProcurementWeeklyScoreContent);
  return true;
}

document.addEventListener(workCalendarChangedEvent, renderProcurementScoreBody);

function refreshProcurementScore(header) {
  O.pages["management-score"] = 1;
  renderProcurementScoreBody();
  syncProcurementScorePeriod(header, true);
}

Ei.addEventListener("change", event => {
  const field = event.target.closest("#pb-management > .sectionhead [data-pb-score-month]");
  if (!field) return;
  const month = field.value;
  if (!month || month < field.min || month > field.max) {
    field.value = procurementScorePeriod().start.slice(0, 7);
    return;
  }
  procurementScoreMonth = month;
  refreshProcurementScore(field.closest(".sectionhead"));
});

function formatProcurementScore(score) {
  return Number.isFinite(score) ? $(score, 1) : "—";
}

function renderProcurementScoreNotes(items) {
  return items.length
    ? '<ol class="pb-score-notes">' + items.map(item => `<li>${h(item)}</li>`).join("") + "</ol>"
    : '<span class="pb-week-empty">—</span>';
}


let personnelScoreNoteId = 0;
const personnelScoreNoteObserver = new ResizeObserver(entries => {
  const changes = [];
  for (const { target } of entries) {
    const note = target.closest("pb-score-note");
    if (!note?.isConnected) continue;
    const hidden = note.toggleHidden();
    if (note.button.hidden !== hidden) changes.push([note.button, hidden]);
  }
  for (const [button, hidden] of changes) button.hidden = hidden;
});

class PersonnelScoreNote extends HTMLElement {
  connectedCallback() {
    this.preview = this.firstElementChild;
    this.button = this.lastElementChild;
    this.button.onclick = () => {
      const expanded = this.classList.toggle("is-expanded");
      const action = expanded ? "收起" : "展开";
      this.button.textContent = action;
      this.button.setAttribute("aria-label", action + this.dataset.label);
      this.button.setAttribute("aria-expanded", String(expanded));
      this.button.hidden = this.toggleHidden();
    };
    personnelScoreNoteObserver.observe(this.preview.firstElementChild);
  }

  disconnectedCallback() {
    personnelScoreNoteObserver.unobserve(this.preview.firstElementChild);
  }

  toggleHidden() {
    return !this.classList.contains("is-expanded")
      && this.preview.scrollHeight <= this.preview.clientHeight;
  }
}

customElements.define("pb-score-note", PersonnelScoreNote);

function renderPersonnelScoreNote(items, label) {
  const notes = renderProcurementScoreNotes(items);
  if (!items.length) return notes;
  const id = "pb-score-note-" + ++personnelScoreNoteId;
  return `<pb-score-note data-label="${h(label)}">
    <div id="${id}" class="pb-score-note-preview">${notes}</div>
    <button type="button" class="pb-score-note-toggle" aria-controls="${id}" aria-expanded="false"
        aria-label="展开${h(label)}" hidden>展开</button>
  </pb-score-note>`;
}

function procurementScoreColumns(period) {
  const unit = period.mode === "month" ? "月" : "周";
  return [
    { key: "advice", label: "整改建议", width: 286, notes: row => row.advice },
    { key: "work", label: unit + "重点工作", width: 220, notes: row => row.work },
    { key: "next", label: "下" + unit + "计划", width: 220, notes: row => row.next },
    { key: "deviations", label: unit + "工作偏差", width: 220,
      notes: row => row.deviations.map(({ label, text }) => label + " · " + text) }
  ];
}

function renderPersonnelScoreBreakdown(assessment) {
  const rows = assessment.dimensions.map(({ label, weight, score, pending, entries }) => {
    const points = score === null ? "待评分" : score + " / " + weight + " 分";
    const notes = entries.map(entry =>
      [entry.date, entry.title, entry.label, "扣 " + entry.points + " 分"].filter(Boolean).join(" · "));
    return [
      h(label),
      '<strong class="pb-week-points">' + h(points) + "</strong>"
        + (pending ? '<p class="pb-score-cell-note">' + h(pending) + "</p>" : ""),
      renderProcurementScoreNotes(notes)
    ];
  });
  return ze(["评分维度", "月度得分", "扣分依据"], rows);
}

function renderPersonnelScoreBands() {
  return '<ul class="pb-score-bands" aria-label="评分等级">' + procurementScoreBands.map(({ label, tone, range }) =>
    '<li data-tone="' + tone + '"><b>' + h(label) + '</b><span>' + h(range) + '</span></li>').join("") + "</ul>";
}

function renderPersonnelScoreEvidence(assessment) {
  const reports = assessment.daily;
  const textTime = stamp => h(stamp ? stamp.slice(0, 16).replace("T", " ") : "—");
  const reportTable = reports.length ? ze(["日报日期", "提交时限", "实际提交", "提交状态"], reports.map(day => [
    h(day.date), textTime(day.deadline), textTime(day.submitted),
    day.submitted ? (Date.parse(day.submitted) > Date.parse(day.deadline) ? "迟交" : "按时提交") : "未交"
  ])) : '<p class="pb-score-cell-note">当前月份暂无可核对的日报提交记录。</p>';
  const workTable = assessment.work.length ? ze(["预警 / 关键工作", "计划完成", "实际闭环", "关联日报"], assessment.work.map(item => {
    const entries = reports.flatMap(day => day.items.filter(note => note.id === item.id
      && (!item.date || day.date >= item.date.slice(0, 10))).map(note => {
      const parts = [["风险现状", note.riskStatus], ["进度", note.progress], ["动作", note.action],
        ["协同", note.coordination], ["结果", note.result], ["延期原因", note.delayReason], ["补救计划", note.recoveryPlan]];
      return day.date + " · " + (parts.filter(([, value]) => value).map(([label, value]) => label + " " + value).join(" · ") || "仅提及事项名称");
    }));
    return [h(item.title), textTime(item.due), textTime(item.closedAt), renderProcurementScoreNotes(entries)];
  })) : '<p class="pb-score-cell-note">当前月份暂无可核对的预警或关键任务。</p>';
  return '<details class="pb-score-proof"><summary>日报、预警与任务依据</summary><h4>日报提交</h4>' + reportTable
    + '<h4>系统预警和计划节点</h4>' + workTable + '</details>';
}

function personnelScoreFlags(person) {
  return person.assessment?.flags.map(label => '<small class="pb-score-cell-note red">' + h(label) + '</small>').join("") ?? "";
}

function openPersonnelScoreDetail(row, { procurement = false, context = "" } = {}) {
  const { person, advice, work, next, deviations } = row;
  const recorded = Number.isFinite(person.score);
  const score = formatProcurementScore(person.score);
  const band = recorded ? procurementScoreBand(person.score) : null;
  const reviewStatus = person.override ? "已复核" + (Number.isFinite(person.base) ? " · 规则得分 " + formatProcurementScore(person.base) + " 分" : "") : "";
  const status = [band?.label ?? "待评分", context, reviewStatus].filter(Boolean).join(" · ");
  const groupedDeviations = new Map();
  for (const { label, text } of deviations) {
    const items = groupedDeviations.get(label) ?? [];
    items.push(text);
    groupedDeviations.set(label, items);
  }
  const deviationNotes = groupedDeviations.size
    ? [...groupedDeviations].map(([label, items]) =>
        `<div class="pb-score-deviation"><b>【${h(label)}】</b>${renderProcurementScoreNotes(items)}</div>`).join("")
    : renderProcurementScoreNotes([]);
  const cards = [
    ["本月重点工作", "blue",
      '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12a15 15 0 0 0 18 0m-9 1v3"/>',
      renderProcurementScoreNotes(work)],
    ["下月计划", "green",
      '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/>',
      renderProcurementScoreNotes(next)],
    ["月工作偏差", "orange",
      '<path d="M10.3 4.5a2 2 0 0 1 3.4 0l7 12.5a2 2 0 0 1-1.7 3H5a2 2 0 0 1-1.7-3zM12 9v4m0 3.2h.01"/>',
      deviationNotes],
    ["整改建议", "purple",
      '<path d="M9 18h6m-5 3h4m-5-6a5.8 5.8 0 1 1 6 0v3H9z"/>',
      renderProcurementScoreNotes(advice)]
  ];
  V("人员评分", `<div class="pb-score-detail" data-drawer-no-tabs data-preserve-terms>
    <section class="pb-score-detail-summary" aria-label="人员评分概览">
      <div class="pb-score-ring" data-tone="${band?.tone ?? "muted"}" style="--pb-score-progress:${recorded ? person.score : 0}%"
        role="img" aria-label="${recorded ? "总分 " + score + " 分，" + band.label : "待评分"}"><strong>${score}</strong></div>
      <div class="pb-score-detail-summary-copy"><h3>${h(person.name)}</h3><p class="pb-score-cell-note">${h(status)}</p>
        ${personnelScoreFlags(person)}${renderPersonnelScoreBands()}</div>
    </section>
    <section class="pb-score-breakdown" aria-label="评分明细" data-metric-help-disabled>
      <h3>评分明细<button type="button" class="metric-help" aria-label="查看月度扣分规则"
        data-manual-metric-help data-preserve-terms data-personnel-score-rule-help data-metric-rule="月度扣分规则"></button></h3>
      ${renderPersonnelScoreBreakdown(person.assessment)}
    </section>
    <section class="pb-score-detail-grid" aria-label="工作明细">
      ${cards.map(([label, tone, icon, notes]) => `<article class="pb-score-detail-card" data-tone="${tone}">
        <h4><span class="pb-score-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${icon}</svg></span>${h(label)}</h4>
        ${notes}
      </article>`).join("")}
    </section>
    ${procurement ? "" : renderPersonnelScoreEvidence(person.assessment)}
  </div>`, true);
  b("#dialogsub").replaceChildren();
}

function procurementScoreTableRows(period) {
  return monthlyPersonnelRows(procurementProjectPeople, "采购部", period).filter(({ person }) => $t(person))
    .sort((left, right) => (left.person.score ?? Infinity) - (right.person.score ?? Infinity));
}

function renderPersonnelScoreOperationHeading(pickerId) {
  return `<span class="pb-score-operation-heading">
    <span>操作</span>
    <button type="button" class="pb-score-columns-trigger" popovertarget="${h(pickerId)}"
      aria-controls="${h(pickerId)}" aria-haspopup="dialog" aria-expanded="false" aria-label="指标配置" title="指标配置">
      <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">
        <path d="M2 5h5m4 0h3M2 11h2m4 0h6"/><circle cx="9" cy="5" r="2"/><circle cx="6" cy="11" r="2"/>
      </svg>
    </button>
  </span>`;
}

function renderProcurementScoreTable(rows, columns) {
  const visibleColumns = columns.filter(column => procurementScoreVisibleColumns.has(column.key));
  const operation = renderPersonnelScoreOperationHeading("pb-score-column-picker");

  return renderPersonnelScoreTable(rows, visibleColumns, {
    label: "采购部人员评分",
    pageKey: "management-score",
    showScoreNotes: false,
    operation: { heading: operation, cell: person => ve("查看明细", "person", gt(person)) }
  });
}

function renderPersonnelScoreTable(rows, columns, { label, pageKey, operation, showScoreNotes = true }) {
  const headings = ["姓名/岗位", "人员评分", ...columns.map(column =>
    `<span data-pb-score-heading="${column.key}">${h(column.label)}</span>`)];
  if (operation) headings.push(operation.heading);
  const cells = row => {
    const { person } = row;
    const band = Number.isFinite(person.score) ? procurementScoreBand(person.score) : null;
    let scoreLabel = band?.label ?? "待评分";
    let scoreFlags = "";
    if (showScoreNotes) {
      scoreLabel += person.override ? " · 已复核" : "";
      scoreFlags = personnelScoreFlags(person);
    }
    const values = [
      renderPersonnelIdentity(person.name, person.role),
      `<strong class="pb-week-points ${band?.tone ?? ""}">${formatProcurementScore(person.score)}</strong>
        <small class="pb-score-cell-note">${scoreLabel}</small>${scoreFlags}`,
      ...columns.map(({ notes, label }) => renderPersonnelScoreNote(notes(row), label))
    ];
    if (operation) values.push(operation.cell(person));
    return values;
  };
  const minWidth = (operation ? 312 : 208) + columns.reduce((total, column) => total + column.width, 0);
  const table = pageKey ? Ii(pageKey, rows, headings, cells, 10) : ze(headings, rows.map(cells));
  return table
    .replace('<div class="dp-table">', `<div class="dp-table" role="region" aria-label="${h(label)}表" tabindex="0">`)
    .replace("<table ", `<table data-rd-table="true" aria-label="${h(label)}" style="--pb-score-min-width:${minWidth}px" `);
}

function renderPersonnelScoreColumnPicker(columns, visibleColumns, pickerId) {
  return `<div id="${h(pickerId)}" class="pb-score-column-picker" popover="auto"
      role="dialog" aria-labelledby="${h(pickerId)}-title">
    <h4 id="${h(pickerId)}-title">指标配置</h4>
    ${columns.map(({ key, label }) => `<label><input type="checkbox" data-pb-score-column-choice="${key}"
      ${visibleColumns.has(key) ? "checked" : ""}><span>${h(label)}</span></label>`).join("")}
  </div>`;
}

function syncPersonnelScoreColumnPicker(menu) {
  if (!menu?.isConnected) return;
  const trigger = menu.parentElement.querySelector(".pb-score-columns-trigger");
  const open = menu.matches(":popover-open");
  trigger?.setAttribute("aria-expanded", String(open));
  if (!open || !trigger) return;

  const anchor = trigger.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const margin = 8;
  const gap = 6;
  const below = clientHeight - anchor.bottom - margin - gap;
  const above = anchor.top - margin - gap;
  const openBelow = menu.scrollHeight + 2 <= below || below >= above;
  const available = Math.min(clientHeight - 2 * margin, openBelow ? below : above);
  menu.style.maxHeight = Math.max(0, available) + "px";
  menu.style.left = Math.max(margin, Math.min(anchor.right - menu.offsetWidth, clientWidth - menu.offsetWidth - margin)) + "px";
  const top = openBelow ? anchor.bottom + gap : anchor.top - gap - menu.offsetHeight;
  menu.style.top = Math.max(margin, Math.min(top, clientHeight - menu.offsetHeight - margin)) + "px";
}

document.addEventListener("toggle", event => {
  if (event.target.matches?.(".pb-score-column-picker")) syncPersonnelScoreColumnPicker(event.target);
}, true);

function syncOpenPersonnelScoreColumnPickers() {
  document.querySelectorAll(".pb-score-column-picker:popover-open").forEach(syncPersonnelScoreColumnPicker);
}

document.addEventListener("scroll", event => {
  if (!event.target.closest?.(".pb-score-column-picker")) syncOpenPersonnelScoreColumnPickers();
}, { capture: true, passive: true });
window.addEventListener("resize", syncOpenPersonnelScoreColumnPickers);

function updatePersonnelScoreTable(table, markup) {
  const updated = document.createElement("template");
  updated.innerHTML = markup;
  const nextTable = updated.content.querySelector("table");
  // Keep the operation button connected so the column picker remains open.
  const headings = [...table.tHead.rows[0].cells];
  const nextHeadings = [...nextTable.tHead.rows[0].cells].slice(0, -1);
  for (const cell of headings.slice(0, -1)) cell.remove();
  headings.at(-1).before(...nextHeadings);
  table.tBodies[0].replaceWith(nextTable.tBodies[0]);
  table.querySelector(":scope > colgroup")?.remove();
  table.setAttribute("style", nextTable.getAttribute("style"));
  syncPersonnelScoreColumnPicker(table.closest(".pb-week-score").querySelector(".pb-score-column-picker"));
}

Ei.addEventListener("change", event => {
  const option = event.target.closest("#pb-score-column-picker [data-pb-score-column-choice]");
  if (!option) return;
  setPersonnelScoreColumn(option, procurementScoreVisibleColumns, procurementScoreColumnStorage);
  const table = option.closest(".pb-week-score").querySelector("[data-pb-score-table] table");
  const period = procurementScorePeriod();
  updatePersonnelScoreTable(table, Xt("management", () => renderProcurementScoreTable(
    procurementScoreTableRows(period), procurementScoreColumns(period)
  )));
});

function renderPersonnelScoreOverview(rows) {
  const people = rows.map(({ person }) => person);
  const scored = people.filter(person => Number.isFinite(person.score));
  const bands = Object.fromEntries(procurementScoreBands.map(({ label }) => [label, 0]));
  scored.forEach(({ score }) => bands[procurementScoreBand(score).label]++);
  const average = scored.length ? Di(scored, "score") / scored.length : null;
  const reports = people.map(person => person.assessment.submission).filter(Boolean);
  const deviationCounts = Object.fromEntries(procurementScoreDeviationTypes.map(label => [label, 0]));
  for (const { deviations } of rows) for (const { label, count } of deviations) deviationCounts[label] += count;
  const deviations = Object.values(deviationCounts).reduce((sum, count) => sum + count, 0);
  const hasScoreEvidence = people.some(person => person.assessment.dimensions.some(({ score }) => score !== null));
  return `<div class="pb-week-score-summary" role="group" aria-label="人员评分概览">
    <article>
      <h3>本月评分</h3>
      <p class="pb-week-score-value"><strong>${formatProcurementScore(average)}</strong>${average === null ? "" : "<span>分</span>"}</p>
      <p class="pb-week-score-meta"><span>已评分 ${scored.length} / ${people.length} 人</span>
        ${procurementScoreBands.map(({ label, tone }) => `<span class="${tone}">${label} ${bands[label]} 人</span>`).join("")}
      </p>
    </article>
    <article>
      <h3>日报提交</h3>
      ${reports.length ? `<p class="pb-week-score-value"><span>已交</span><strong>${Di(reports, "actual") + Di(reports, "late")}</strong>
        <span>应交</span><strong>${Di(reports, "expected")}</strong></p>
        <p class="pb-week-score-meta"><span>迟交 ${Di(reports, "late")}</span><span>未交 ${Di(reports, "missing")}</span></p>`
        : '<p class="pb-week-score-value"><strong>—</strong></p><p class="pb-week-score-meta">当前月份暂无日报提交记录</p>'}
    </article>
    <article>
      <h3>月工作偏差</h3>
      <p class="pb-week-score-value"><strong>${hasScoreEvidence ? deviations : "—"}</strong></p>
      <p class="pb-week-score-meta">${hasScoreEvidence
        ? procurementScoreDeviationTypes.map(label => `<span>${label} ${deviationCounts[label]}</span>`).join("")
        : "当前月份暂无可核对的工作偏差记录"}</p>
    </article>
  </div>`;
}

function renderProcurementWeeklyScoreContent() {
  const period = procurementScorePeriod();
  const rows = procurementScoreTableRows(period);
  const columns = procurementScoreColumns(period);
  return renderPersonnelScoreOverview(rows)
    + `<div data-pb-score-table>${renderProcurementScoreTable(rows, columns)}</div>`
    + renderPersonnelScoreColumnPicker(columns, procurementScoreVisibleColumns, "pb-score-column-picker");
}

function renderProcurementWeeklyScores() {
  const tabs = nr("management", [["score", "人员评分"], ["process", "关键指标大盘"]]);
  return tabs + `<div class="pb-week-score">${renderProcurementWeeklyScoreContent()}</div>`;
}

function syncSelectionControls(section) {
  const period = Ei.querySelector('.pm-selection-context-in-tabs [data-pb-period="selection"]')
    || section.querySelector(':scope > .sectionhead > [data-pb-period="selection"]');
  const selected = Ge("selection");
  const key = [selected.mode, selected.year, selected.value, pbSelectionWeekEnabled()].join("|");
  if (period && period.dataset.selectionPeriodKey !== key) {
    const markup = document.createElement("template");
    markup.innerHTML = m9("selection");
    period.replaceChildren(...markup.content.firstElementChild.childNodes);
    period.dataset.selectionPeriodKey = key;
  }
  const range = section.querySelector(":scope > .dp-range");
  if (range) range.textContent = `${Ne(selected)} · 截至 ${T(selected).cutoff}`;

  const chain = Ei.querySelector(".pm-selection-context-in-tabs .pm-selection-chain-in-tabs");
  if (!chain) return;
  const source = chain.querySelector("select");
  if (source) source.value = O.chain;
  chain.querySelectorAll("[data-selection-chain]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.selectionChain === O.chain));
  });
}

function renderSelectionContent(content, markup) {
  const currentTabs = content.firstElementChild;
  if (!currentTabs?.querySelector('[data-pb-tab="selection"]')) {
    content.innerHTML = markup;
    return;
  }

  const template = document.createElement("template");
  template.innerHTML = markup;
  const nextTabs = template.content.firstElementChild;
  const selected = nextTabs.querySelector('[aria-selected="true"]').dataset.value;
  for (const tab of currentTabs.children) {
    const active = tab.dataset.value === selected;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }

  const focusedTab = content.contains(document.activeElement)
    ? document.activeElement.closest("[data-pb-tab]")
    : null;
  nextTabs.remove();
  const oldPanel = document.createRange();
  oldPanel.setStartAfter(currentTabs);
  oldPanel.setEnd(content, content.childNodes.length);
  oldPanel.deleteContents();
  content.append(template.content);
  if (focusedTab && !focusedTab.isConnected) {
    const { pbTab, value } = focusedTab.dataset;
    content.querySelector(`[data-pb-tab="${pbTab}"][data-value="${value}"]`)?.focus({ preventScroll: true });
  }
}

let pbLocalSectionRenderVersion = 0;
window.__PB_RENDER_SECTION__ = l(function (key) {
  const section = document.getElementById("pb-" + key);
  const content = section?.querySelector(":scope > .pb-content");
  const render = gr[key];
  if (!section || !content || typeof render !== "function") return false;

  const token = String(++pbLocalSectionRenderVersion);
  section.dataset.pbSectionRenderToken = token;
  const commit = () => {
    if (section.dataset.pbSectionRenderToken !== token || !section.isConnected) return;
    const markup = Xt(key, render);
    if (section.dataset.pbSectionRenderToken !== token) return;
    if (key === "selection") {
      renderSelectionContent(content, markup);
      syncSelectionControls(section);
    } else {
      content.innerHTML = markup;
    }
    content.removeAttribute("aria-busy");
    section.dispatchEvent(new CustomEvent("pb:section-rendered", { bubbles: true, detail: { section: key } }));
  };
  if (key === "selection") commit();
  else {
    content.setAttribute("aria-busy", "true");
    requestAnimationFrame(commit);
  }
  return true;
}, "pbRenderSectionLatest");
let pbLocalRenderContext=null,pbLocalRenderToken=0;
function pbRememberLocalRenderContext(e){
  const section = e.target.closest?.("#purchasing-view [data-pb-section]");
  if (!section) return;
  const key = e.target.closest(".pm-selection-context-in-tabs") ? "selection" : section.dataset.pbSection;
  pbLocalRenderContext = key === "management" || typeof gr[key] === "function" ? key : null;
  const r=++pbLocalRenderToken;setTimeout(()=>{pbLocalRenderToken===r&&(pbLocalRenderContext=null)},0)
}l(pbRememberLocalRenderContext,"pbRememberLocalRenderContext");
Ei.addEventListener("click",pbRememberLocalRenderContext,!0),Ei.addEventListener("change",pbRememberLocalRenderContext,!0);
const pbPreviousFullPurchasingRender=Ke;
function pbRenderCurrentManagement(){
  const e=document.getElementById("pb-management");if(!e||typeof window.__PB_RENDER_MANAGEMENT__!=="function")return!1;
  const t=O.tabs.management||e.dataset.pmManagementTab||"score";return t==="process"?window.__PB_RENDER_MANAGEMENT__("process",O.tabs.process||e.dataset.pmProcessTab||"supplier",!0)!==!1:window.__PB_RENDER_MANAGEMENT__("management",t,!0)!==!1
}l(pbRenderCurrentManagement,"pbRenderCurrentManagement");
function pbOpenSelectionIntake() {
  const management = document.getElementById("pb-management");
  const selection = management?.querySelector("#pb-selection");
  O.tabs.selection = "intake";
  if (!selection?.checkVisibility()) {
    const switchManagement = window.__PB_SWITCH_MANAGEMENT__ || window.__PB_RENDER_MANAGEMENT__;
    if (!switchManagement("process", "selection")) return false;
  }
  return window.__PB_RENDER_SECTION__("selection");
}
Ke=l(function(...e){
  if(pbLocalRenderContext==="management"&&pbRenderCurrentManagement())return;
  if(pbLocalRenderContext&&window.__PB_RENDER_SECTION__(pbLocalRenderContext))return;
  const result = pbPreviousFullPurchasingRender.apply(this, e);
  document.getElementById("pb-selection")?.dispatchEvent(new CustomEvent("pb:section-rendered", {
    bubbles: true, detail: { section: "selection" }
  }));
  return result;
},"renderPurchasingLatest");
const salesUpliftCache = Xa(8);
let salesUpliftSources = null;
const salesUpliftMaxAgeDays = 90;
const salesUpliftMaxReturnRate = 60;
const salesUpliftRules = [
  { seasons: ["四季品"], gsvCents: 500_000_000, highGsvMaxProfit: 12, lowGsvMinProfit: 12, lowGsvProfitInclusive: false },
  { seasons: ["夏季品", "冬季品", "两季品"], gsvCents: 750_000_000, highGsvMaxProfit: 2, lowGsvMinProfit: 12, lowGsvProfitInclusive: true }
];
function nspFirstSalesOrderDate(product, earliest, cutoff) {
  if (!zr(earliest) || earliest > cutoff) return null;
  for (const { month, first, last } of mA(earliest, cutoff)) {
    const start = `${month}-${String(first).padStart(2, "0")}`;
    const end = last === null ? q(`${Bi(month, 1)}-01`, -1) : cutoff;
    const facts = re(product, start, end, "all");
    if (facts.orders > 0) return facts.points.find(point => point.orders > 0)?.date ?? null;
  }
  return null;
}
function matchesSalesUplift(season, { gsvCents, profitRate, returnRate }) {
  if (![gsvCents, profitRate, returnRate].every(Number.isFinite) || returnRate > salesUpliftMaxReturnRate) return false;
  const rule = salesUpliftRules.find(({ seasons }) => seasons.includes(season));
  if (!rule) return false;
  if (gsvCents >= rule.gsvCents) return profitRate < rule.highGsvMaxProfit;
  return rule.lowGsvProfitInclusive ? profitRate >= rule.lowGsvMinProfit : profitRate > rule.lowGsvMinProfit;
}
function getProcurementSalesUplift(period = Ge("selection")) {
  if (period.mode !== "quarter") return null;
  const { start: quarterStart, cutoff } = T(period);
  if (quarterStart > cutoff) return { rows: [], period, cutoff };
  const sources = [he, Ro, pe, Ki, r3];
  if (sources.some((source, index) => source !== salesUpliftSources?.[index])) {
    salesUpliftCache.clear();
    salesUpliftSources = sources;
  }
  const key = JSON.stringify([quarterStart, cutoff, O.chain]);
  const cached = salesUpliftCache.get(key);
  if (cached) return cached;

  const groups = new Map();
  for (const product of yt) {
    if (!product.spuCode?.trim() || (O.chain !== "all" && product.chain !== Number(O.chain))) continue;
    const catalogRow = We(product);
    const firstOrder = nspFirstSalesOrderDate(product, catalogRow.actualLaunch, cutoff);
    if (!firstOrder) continue;

    const series = Qq(catalogRow, cutoff);
    const shortName = series.shortName?.trim() || catalogRow.name?.trim();
    if (!shortName) continue;
    if (!groups.has(shortName)) groups.set(shortName, []);
    groups.get(shortName).push({
      ...catalogRow,
      actualLaunch: firstOrder,
      developmentType: series.developmentType
    });
  }

  const earliestOrder = q(cutoff, -salesUpliftMaxAgeDays);
  const rows = [];
  for (const [shortName, members] of groups) {
    members.sort((left, right) => left.actualLaunch.localeCompare(right.actualLaunch) || left.spuId.localeCompare(right.spuId));
    const first = members[0];
    if (first.actualLaunch < earliestOrder) continue;

    const start = first.actualLaunch > quarterStart ? first.actualLaunch : quarterStart;
    const facts = Vq({ members }, start, cutoff);
    if (!matchesSalesUplift(or(first).attribute, facts)) continue;

    const { gsvCents, profitRate, returnRate } = facts;
    rows.push({
      ...first,
      buyer: demoProcurementBuyer(first.owner, first.chain),
      shortName,
      members,
      successAssessment: { facts: { gsvCents, profitRate, returnRate } }
    });
  }
  return salesUpliftCache.set(key, { rows, period, cutoff });
}
const procurementMetricDrawerProfile = Fa;
Fa = l(function (body, title) {
  const drawer = body.querySelector(":scope > .pm-metric-detail");
  if (!drawer?.metricTabs) return procurementMetricDrawerProfile(body, title);
  return {
    root: drawer,
    entries: [{ node: drawer, key: "shared" }],
    tabs: drawer.metricTabs,
    activeKey: drawer.dataset.metricDetailTab,
    onSelect: drawer.selectMetricTab
  };
}, "drawerProfileWithProcurementMetrics");

function procurementWeekField(period, scope) {
  const { start, end } = T(period);
  const text = `${hr(start)} — ${hr(end)}`;
  return `<button type="button" class="risk-date-trigger pm-week-range-trigger" data-pm-week-picker="${scope}"
    aria-haspopup="dialog" aria-expanded="false" aria-controls="pm-week-calendar" aria-label="选择统计周，当前 ${text}">
    <span>${text}</span><svg viewBox="0 0 20 20" aria-hidden="true">
      <rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14"/>
    </svg></button>`;
}

function openProcurementWeekCalendar(trigger, period, years, select, maxDate) {
  if (trigger.getAttribute("aria-expanded") === "true") {
    $n?.close();
    return;
  }
  const reporting = window.__PB_MANAGEMENT_RUNTIME__.projectReporting;
  const firstYear = Math.min(...years);
  const lastYear = Math.max(...years);
  const min = T({ mode: "week", year: firstYear, value: 1 }).start;
  const max = maxDate ?? T({ mode: "week", year: lastYear, value: reporting.weeksInYear(lastYear) }).end;
  const { start, end } = T(period);
  cd(trigger, { start, end, focusDate: end < max ? end : max }, date => {
    const day = new Date(date + "T00:00:00Z");
    const year = reporting.isoWeekYear(day);
    const week = reporting.isoWeek(day);
    if (year !== period.year || week !== period.value) select(year, week);
  }, { id: "pm-week-calendar", label: "选择统计周（周一至周日）", presets: [], min, max, single: true });
}

function openProcurementMetricDetails({
  title, subtitle = "", tabs, initialTab, initialPeriod, periodYears = mr(0, initialPeriod.year),
  searchLabel = "搜索产品名称", showPeriodRange = true, includePlannedDates = false, includeWeek = false,
  filters, pageKey, getRows, renderTable
}) {
  V(title, `<div class="pm-metric-detail">
    <div class="ui-business-filters pm-metric-detail-filters" role="group" aria-label="明细筛选">
      <div class="ui-search-field unified-input-group ui-business-search">
        <input type="search" class="ui-search-input" data-pm-detail-search placeholder="${h(searchLabel)}" aria-label="${h(searchLabel)}" autocomplete="off">
        <button type="button" class="ui-search-clear" data-pm-detail-search-clear aria-label="清空搜索" hidden>×</button>
      </div>
      ${filters.map(({ key, label, values, value = "" }) => `<label class="unified-input-group">
        <span class="unified-field-name">${h(label)}</span>
        <select data-pm-detail-filter="${h(key)}" aria-label="${h(label)}">
          <option value="">全部</option>
          ${values.map(option => `<option value="${h(option)}" ${option === value ? "selected" : ""}>${h(option)}</option>`).join("")}
        </select>
      </label>`).join("")}
      <button type="button" class="link ui-filter-reset" data-pm-detail-filter-reset hidden>清空筛选</button>
      <div class="period-picker pm-metric-detail-period" data-pm-detail-period></div>
    </div>
    <div class="pm-metric-detail-table-wrap" role="region" tabindex="0" aria-label="明细列表，可横向滚动"></div>
    <div class="pm-metric-detail-pagination"></div>
  </div>`, true, subtitle);
  const drawer = b("#dialogbody > .pm-metric-detail");
  const tableWrap = drawer.querySelector(".pm-metric-detail-table-wrap");
  const pagination = drawer.querySelector(".pm-metric-detail-pagination");
  const search = drawer.querySelector("[data-pm-detail-search]");
  const searchClear = drawer.querySelector("[data-pm-detail-search-clear]");
  const filterReset = drawer.querySelector("[data-pm-detail-filter-reset]");
  const selects = [...drawer.querySelectorAll("[data-pm-detail-filter]")];
  const periodControls = drawer.querySelector("[data-pm-detail-period]");
  b("#dialogsub").hidden = false;
  const modes = [["month", "月"], ["quarter", "季"], ["year", "年"]];
  if (includeWeek) modes.unshift(["week", "周"]);
  let { mode, year } = initialPeriod;
  const availableMonth = () => Wc({ mode: "month", year });
  const monthLimit = () => includePlannedDates ? 12 : availableMonth();
  const reporting = window.__PB_MANAGEMENT_RUNTIME__.projectReporting;
  const weekLimit = () => includePlannedDates ? reporting.weeksInYear(year) : Wc({ mode: "week", year });
  let month = mode === "month" ? initialPeriod.value : mode === "quarter" ? initialPeriod.value * 3
    : initialPeriod.anchorMonth ?? availableMonth();
  month = Math.min(month, monthLimit());
  let week = mode === "week" ? initialPeriod.value
    : includeWeek ? Math.min(reporting.isoWeek(new Date(Date.UTC(year, month - 1, 15))), weekLimit()) : 1;
  let searchTimer = 0;

  function currentPeriod() {
    const values = { week, month, quarter: Math.ceil(month / 3), year: 1 };
    return { mode, year, value: values[mode] };
  }

  function renderPeriod() {
    const period = currentPeriod();
    const range = T(period);
    const last = includePlannedDates ? range.end : range.cutoff;
    const label = mode === "month" ? "月份" : "季度";
    const count = mode === "month" ? monthLimit() : Math.ceil(monthLimit() / 3);
    periodControls.innerHTML = `<div class="period-segment" role="group" aria-label="明细统计粒度">
      ${modes.map(([key, text]) => `<button type="button" data-pm-detail-mode="${key}" aria-pressed="${mode === key}">${text}</button>`).join("")}
    </div>
    ${mode === "week" ? procurementWeekField(period, "metric-detail") : `
      <select data-pm-detail-year aria-label="明细统计年份">
        ${periodYears.map(value => `<option value="${value}" ${year === value ? "selected" : ""}>${value} 年</option>`).join("")}
      </select>
      ${mode === "year" ? "" : `<select data-pm-detail-period-value aria-label="明细统计${label}">
        ${procurementPeriodOptions(period, count)}
      </select>`}
      ${showPeriodRange ? `<span class="period-range" data-pm-detail-period-range>${range.start} — ${!includePlannedDates && range.partial ? "截至 " : ""}${last}</span>` : ""}`}`;
  }

  function updatePeriod(focusSelector) {
    month = Math.min(month, monthLimit());
    if (includeWeek) week = Math.min(week, weekLimit());
    renderPeriod();
    renderPage();
    periodControls.querySelector(focusSelector)?.focus({ preventScroll: true });
  }

  periodControls.onclick = (event) => {
    const picker = event.target.closest("[data-pm-week-picker]");
    if (picker) {
      openProcurementWeekCalendar(picker, currentPeriod(), periodYears, (nextYear, nextWeek) => {
        year = nextYear;
        week = nextWeek;
        updatePeriod("[data-pm-week-picker]");
      }, includePlannedDates ? undefined : Ma());
      return;
    }
    const next = event.target.closest("[data-pm-detail-mode]")?.dataset.pmDetailMode;
    if (!next || mode === next) return;
    mode = next;
    updatePeriod(`[data-pm-detail-mode="${mode}"]`);
  };
  periodControls.onchange = (event) => {
    const control = event.target;
    if (control.matches("[data-pm-detail-year]")) {
      year = Number(control.value);
      updatePeriod("[data-pm-detail-year]");
    } else if (control.matches("[data-pm-detail-period-value]")) {
      month = Number(control.value) * (mode === "quarter" ? 3 : 1);
      updatePeriod("[data-pm-detail-period-value]");
    }
  };
  renderPeriod();

  function renderPage(page = 1) {
    clearTimeout(searchTimer);
    if (!drawer.isConnected || b("#overlay").hidden) return;
    const query = search.value.trim().toLocaleLowerCase("zh-CN");
    const values = Object.fromEntries(selects.map(select => [select.dataset.pmDetailFilter, select.value]));
    const isFiltered = Boolean(query) || selects.some(select => select.value);
    searchClear.hidden = !search.value;
    filterReset.hidden = !isFiltered;
    for (const select of selects) select.classList.toggle("ui-filter-active", Boolean(select.value));

    const key = drawer.dataset.metricDetailTab;
    const period = currentPeriod();
    const rows = getRows(key, query, values, period, T(period));
    const size = E(pageKey, 10);
    const current = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
    renderTable(tableWrap, key, rows.slice((current - 1) * size, current * size), renderPage, isFiltered, period);
    tableWrap.scrollTop = 0;
    pagination.innerHTML = tt(rows.length, current, size, { sizeKey: pageKey });
    vr(pagination, renderPage, pageKey);
  }

  function keepTabVisible(key, focus = false) {
    const tab = it.querySelector(`[data-drawer-tab="${key}"]`);
    tab?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    if (focus) tab?.focus({ preventScroll: true });
  }

  drawer.metricTabs = tabs;
  drawer.selectMetricTab = (key, focus) => {
    if (key !== drawer.dataset.metricDetailTab) {
      drawer.dataset.metricDetailTab = key;
      renderPage();
      tableWrap.scrollLeft = 0;
      hd();
    }
    keepTabVisible(key, focus);
  };
  drawer.selectMetricTab(initialTab);
  queueMicrotask(() => {
    if (drawer.isConnected && !b("#overlay").hidden) keepTabVisible(initialTab);
  });

  function queueSearch(event) {
    clearTimeout(searchTimer);
    searchClear.hidden = !search.value;
    if (!event.isComposing) searchTimer = setTimeout(renderPage, 220);
  }
  search.addEventListener("input", queueSearch);
  search.addEventListener("compositionstart", () => clearTimeout(searchTimer));
  search.addEventListener("compositionend", queueSearch);
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    renderPage();
  });
  searchClear.onclick = () => {
    search.value = "";
    renderPage();
    search.focus({ preventScroll: true });
  };
  for (const select of selects) select.onchange = () => renderPage();
  filterReset.onclick = () => {
    search.value = "";
    for (const select of selects) select.value = "";
    renderPage();
    search.focus({ preventScroll: true });
  };
}

function mountRiskPeriod(host, onChange, initial = Ge("risk"), {
  section = "交付预警", prefix = "pb-delivery-risk", years = [], allowAll = false
} = {}) {
  const today = Ma();
  const all = allowAll && initial?.mode === "all";
  const [cutoffYear, cutoffMonth] = (initial && !all ? T(initial).cutoff : today).split("-").map(Number);
  let year = initial?.anchorMonth ? initial.year : cutoffYear;
  let month = initial?.anchorMonth ?? cutoffMonth;
  let mode = all || ["month", "quarter", "year"].includes(initial?.mode) ? initial.mode : "month";

  host.innerHTML = m9(section, { mode: "month", year, value: month }, prefix);
  const segment = host.querySelector(".period-segment");
  segment.setAttribute("role", "group");
  segment.setAttribute("aria-label", "统计时间粒度");
  const modeAttribute = `data-${prefix}-mode`;
  if (allowAll) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "全部";
    button.setAttribute(modeAttribute, "all");
    segment.prepend(button);
  }
  const buttons = segment.querySelectorAll(`[${modeAttribute}]`);
  const yearSelect = host.querySelector(`[data-${prefix}-year]`);
  const valueSelect = host.querySelector(`[data-${prefix}-value]`);
  if (years.length) {
    const options = new Set([...Array.from(yearSelect.options, option => Number(option.value)), ...years]);
    yearSelect.replaceChildren(...[...options].sort((a, b) => b - a).map(y => new Option(y, y, false, y === year)));
  }

  function update() {
    month = Math.min(month, Wc({ mode: "month", year }));
    const value = mode === "year" ? 1 : mode === "quarter" ? Math.ceil(month / 3) : month;
    const period = { mode, year, value };
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.getAttribute(modeAttribute) === mode));
    }
    if (allowAll) yearSelect.hidden = mode === "all";
    valueSelect.hidden = mode === "year" || mode === "all";
    if (!valueSelect.hidden) {
      valueSelect.setAttribute("aria-label", section + (mode === "quarter" ? "统计季度" : "统计月份"));
      valueSelect.innerHTML = procurementPeriodOptions(period, Wc(period));
    }
    return { ...period, anchorMonth: month };
  }

  segment.addEventListener("click", event => {
    const next = event.target.closest(`[${modeAttribute}]`)?.getAttribute(modeAttribute);
    if (!next || next === mode) return;
    mode = next;
    onChange(update());
  });
  yearSelect.addEventListener("change", () => {
    year = Number(yearSelect.value);
    onChange(update());
  });
  valueSelect.addEventListener("change", () => {
    month = Number(valueSelect.value) * (mode === "quarter" ? 3 : 1);
    onChange(update());
  });
  return update();
}

// 各预警分别记住所选时间。查看全部时复制当前选择，明细内的调整仅作用于本次查看。
const warningDatePeriods = new Map();
function mountWarningDatePeriod(host, key, periods, onChange) {
  if (!key) {
    if (host.dataset.dateScope) {
      host.replaceChildren();
      delete host.dataset.dateScope;
    }
    host.hidden = true;
    return;
  }
  if (host.dataset.dateScope === key && periods.has(key)) return periods.get(key);
  host.hidden = false;
  host.dataset.dateScope = key;
  const section = key === "introduction" ? "计划结束时间" : key === "qualification" ? "到期时间" : "审核日期";
  const currentYear = Number(Ma().slice(0, 4));
  const years = !key.startsWith("cost-") ? [] : Uu.records
    .filter(row => (row.type === 0 || row.type === 3) && row.reviewedAt)
    .map(row => Number(refurbishmentReviewDay(row).slice(0, 4)))
    .filter(year => year > 0 && year <= currentYear);
  const initial = periods.get(key) || { mode: "year", year: currentYear, value: 1 };
  host.setAttribute("aria-label", section + "筛选");
  const period = mountRiskPeriod(host, value => {
    periods.set(key, value);
    onChange();
  }, initial, { section, prefix: "pb-warning-date", years });
  periods.set(key, period);
  return period;
}

const procurementSpuCodeKey = (value) => String(value ?? "").trim().toUpperCase();
const procurementSpuNameKey = (value) => String(value ?? "").normalize("NFKC").replace(/[\s()\-]/g, "");
const procurementSpusByCode = new Map(yt.filter(({ spuCode }) => spuCode)
  .map((product) => [procurementSpuCodeKey(product.spuCode), product]));
const procurementSpusByName = new Map();
for (const product of yt) {
  const name = procurementSpuNameKey(product.name);
  procurementSpusByName.set(name, procurementSpusByName.has(name) ? null : product);
}
const procurementSpuCodeAliases = new Map([
  ["KDD-CF-FSJ-02", "KDD-CF-FSJ-UNDEF"],
  ["SPU-KDD-FSJ02", "KDD-CF-FSJ-UNDEF"],
  ["SPU-KJ-KXCQ57", "KJ-QJ-JYSCX-KXCQ57"],
  ["SPU-KJ-KDYD108", "KJ-GH-ZHXHF-KDYD108"],
  ["KJ-GH-KDYD108", "KJ-GH-ZHXHF-KDYD108"],
  ["SPU-CW-A830", "CW-LJ-QNQ-A830"],
  ["CW-HJ-QNQ-A830", "CW-LJ-QNQ-A830"],
  ["SPU-KJ-0801S", "KJ-CF-PBJ-0801S"],
  ["KJ-CF-0801S", "KJ-CF-PBJ-0801S"],
  ["KJ-QJ-WXSCX-1911JC", "KJ-QJ-XCQ-1911JC"],
  ["SPU-KJ-WX-1911JC", "KJ-QJ-XCQ-1911JC"],
  ["SPU-JT-GR-YM329", "JTSK-ZBAMQ-YM329"],
  ["SPU-CW-A882", "CW-LJ-FYJXQNQ-A8821"],
  ["SPU-HR-HYY", "HE-GH-HERFR-DDHYY"],
  ["SPU-HR-JK-HYY", "HE-GH-HERFR-DDHYY"]
]);

function resolveProcurementSpu({ spuId, spuCode, name } = {}) {
  if (spuId) {
    const product = St.get(spuId);
    if (product) return product;
  }
  const code = procurementSpuCodeKey(spuCode);
  if (code && code !== "—" && code !== "–" && code !== "-") {
    return procurementSpusByCode.get(code) || procurementSpusByCode.get(procurementSpuCodeAliases.get(code))
      || (code.startsWith("SPU-") ? procurementSpusByCode.get(code.slice(4)) : undefined);
  }
  return procurementSpusByName.get(procurementSpuNameKey(name));
}

let procurementSpuPickerSequence = 0;
function procurementSpuAction(records, {
  module = "matrix", tab = "operating", platform = "all", supplyChainDrawer = false,
  hideUnavailable = false, actionLabel = "查看"
} = {}) {
  const source = Array.isArray(records) ? records : [records];
  const matches = source.filter(Boolean).map(resolveProcurementSpu).filter(Boolean);
  const products = [...new Map(matches.map((product) => [product.spuId, product])).values()];
  if (!products.length) return hideUnavailable ? "" : '<span class="pb-spu-unavailable" title="未找到对应的 SPU 档案">—</span>';
  const attrs = `data-pb-spu-action="${h(module)}" data-pb-spu-tab="${h(tab)}" data-pb-spu-platform="${h(platform)}"${supplyChainDrawer ? " data-pb-spu-supply-chain" : ""}`;
  const trigger = '<button type="button" class="link nsp-spu-trigger"';
  if (products.length === 1) {
    const { spuId, name } = products[0];
    return `<span ${attrs}>${trigger} data-nsp-open-spu="${h(spuId)}" aria-haspopup="dialog" aria-label="${h(`查看${name}的产品详情`)}">${h(actionLabel)}</button></span>`;
  }
  const id = `pb-spu-picker-${++procurementSpuPickerSequence}`;
  return `<span ${attrs}>${trigger} popovertarget="${id}" aria-label="选择要查看的 SPU"><span>${h(actionLabel)}</span>
    <svg aria-hidden="true" viewBox="0 0 12 12"><path d="m3 4.5 3 3 3-3"/></svg></button>
    <span class="nsp-spu-picker" id="${id}" popover aria-label="选择 SPU">${products.map(({ name, spuId }) =>
      `<button type="button" data-nsp-open-spu="${h(spuId)}">${h(name)}</button>`).join("")}</span></span>`;
}

document.addEventListener("click", (event) => {
  const action = event.target.closest?.("[data-pb-spu-action]");
  if (!action) return;
  pR(event, (spuId) => {
    const module = action.dataset.pbSpuAction;
    const supplyChainDrawer = action.hasAttribute("data-pb-spu-supply-chain");
    J$(module, () => Wi(spuId, module, action.dataset.pbSpuTab, action.dataset.pbSpuPlatform, { supplyChainDrawer }));
  });
});

window.__PB_MANAGEMENT_RUNTIME__={version:"20261117",spuDetailAction:procurementSpuAction,renderSection:window.__PB_RENDER_SECTION__,renderManagement:pbRenderCurrentManagement,getRiskRange:()=>T(Ge("risk")),getProductThumbnail:Zw,openSelectionIntake:pbOpenSelectionIntake,countsProcurementDocument,
  openDrawer: (title, markup) => V(title, markup, true),
  showToast: K,
  openDateRangePicker: cd,
  weekPicker: { markup: procurementWeekField, open: openProcurementWeekCalendar },
  warningDatePeriods, mountWarningDatePeriod,
  mountDeliveryRiskPeriod: mountRiskPeriod,
  mountProjectRiskPeriod: (host, onChange, initial, years) => mountRiskPeriod(host, onChange, initial, {
    section: "计划完成时间", prefix: "pb-project-plan", years
  }),
  getProjectPlanYear: () => Number(Ma().slice(0, 4)),
  listPagination: { pageSize: E, markup: tt, bind: vr },
  drawerNumericSort: { rows: _r, headers: mountDrawerNumericHeaders, readNumber: drawerDisplayedNumber },
  diagnosis: {
    register: (key, read) => procurementAiSourceReaders.set(key, read),
    registerClues: (key, read) => procurementAiClueReaders.set(key, read),
    registerWarning: (key, label, read) => procurementAiWarningReaders.set(key, { label, read })
  },
  getSelectionIntakeScope:()=>({...T(Ge("selection")),category:ce.chainByIndex[Number(O.chain)]||"all"}),
  getSelectionPeriodMode:()=>Ge("selection").mode,
  getSelectionPeriod() {
    const period = Ge("selection");
    if (["month", "quarter", "year"].includes(period.mode)) return { ...period };
    const { cutoff } = T(period);
    return { mode: "month", year: Number(cutoff.slice(0, 4)), value: Number(cutoff.slice(5, 7)) };
  },
  getMetricPeriodRange: (period) => T(period),
  projectRoleProfile: procurementProjectRoleProfile,
  getQualityProjectMilestones(period, { start, end }) {
    const inPeriod = date => Boolean(dr(date) && date >= start && date <= end);
    const records = [];
    for (const project of ER(period)) {
      if (ky(project.type) !== "品质整改" || ["已取消", "已暂停", "已暂停/取消"].includes(project.projectState)) continue;
      const initiated = inPeriod(project.started);
      const launched = inPeriod(project.actual);
      if (!initiated && !launched) continue;
      const buyer = project.buyer || procurementProjectRoleProfile(project.name, project.id).buyer;
      records.push({ buyer: demoProcurementBuyer(buyer), chain: qt(project), initiated, launched });
    }
    return records;
  },
  getProjectRiskClosures(period, range) {
    const recordedBuyer = (value, sample) => {
      const names = bw(value);
      if (names.length !== 1) return "";
      const buyer = sample ? demoProcurementBuyer(names[0]) : names[0];
      return procurementProjectRoles.has(buyer) ? buyer : "";
    };
    return D("projects", () => yX(Zr(period), range).flatMap(({ project, risk, kind }) => {
      if (kind !== "closed" || !RR(risk, "采购部")) return [];
      const buyer = recordedBuyer(risk.owner, risk.sample) || recordedBuyer(project.buyer, risk.sample)
        || (risk.sample ? demoProcurementBuyer(procurementProjectRoleProfile(project.name, project.id).buyer) : "");
      return buyer ? [{ buyer, chain: project.category, light: risk.light }] : [];
    }));
  },
  openMetricDetails: openProcurementMetricDetails,
  personnel: {
    people: procurementMetricPeople,
    includesOwner: isProcurementMetricOwner,
    rosterNameAt: procurementRosterNameAt,
    demoBuyer: demoProcurementBuyer,
    renderPerson: renderProcurementPerson,
    summarize: summarizeProcurementPersonnel,
    renderCards: renderProcurementPersonnelCards,
    renderPagedCards: renderPagedProcurementPersonnelCards
  },
  newProductAssessment:{
    metrics: procurementNewProductMetrics,
    getSalesUplift: getProcurementSalesUplift,
    firstPlatformSalesOrderDate(spu, cutoff) {
      const product = yt.find(({ spuCode }) => spuCode === spu);
      return product ? nspFirstSalesOrderDate(product, We(product).actualLaunch, cutoff) : undefined;
    },
    quarterTag:d_, formatMoney:Ze, formatRate:G, resultBadge:w3,
    sortRows:(rows, sort)=>_r(rows, sort, (row, key)=>row.successAssessment?.facts ? b3[key].value(row) : null),
    seriesIdentity(row, cutoff = T(Ge("selection")).cutoff) {
      const shortName = row.shortName?.trim();
      const spu = row.spu?.trim();
      const product = spu && yt.find(({ spuCode }) => spuCode === spu);
      if (!product) return { shortName, members: [row] };
      const series = Qq(We(product), cutoff);
      return {
        shortName: shortName || series.shortName,
        members: series.members.length ? series.members : [row]
      };
    }
  }
};


function procurementAiRange(scope = "diagnosis") {
  const today = Ma();
  const date = procurementAiState.dates[scope];
  if (!date.mode) return null;
  const anchor = date.anchor || today;
  if (date.mode === "day") {
    return date.range ?? { start: scope === "diagnosis" ? q(today, -29) : today, end: today };
  }
  const month = Number(anchor.slice(5, 7));
  const value = date.mode === "quarter" ? Math.ceil(month / 3) : month;
  const range = T({ mode: date.mode, year: Number(anchor.slice(0, 4)), value });
  return { start: range.start, end: range.cutoff };
}

function procurementAiShortDate(date) {
  return date.slice(2).replaceAll("-", "/");
}

function procurementAiDateLabel(range) {
  return range ? [range.start, range.end].map(procurementAiShortDate).join(" — ") : "请选择日期";
}

function syncProcurementAiHeader(section) {
  const header = section.querySelector(":scope > .sectionhead");
  if (!header) return;
  header.querySelector(":scope > .dp-period")?.remove();
  let actions = header.querySelector("[data-pai-header-actions]");
  const view = procurementAiState.view;
  if (view === "weekly") {
    actions?.remove();
    return;
  }
  const scope = view === "tasks" ? "tasks" : "diagnosis";
  const date = procurementAiState.dates[scope];
  const range = procurementAiRange(scope);
  const key = [scope, date.mode, range?.start, range?.end, range?.dayPreset ?? "default"].join("|");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "pai-header-actions";
    actions.dataset.paiHeaderActions = "";
    header.append(actions);
  }
  if (actions.dataset.periodKey === key) return;
  actions.dataset.periodKey = key;
  const calendarIcon = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" aria-hidden="true"><rect x="4" y="6" width="16" height="14" rx="2"></rect><path d="M8 3v6m8-6v6M4 11h16"></path></svg>';
  const dateText = scope === "tasks" ? "登记日期" : "诊断日期";
  const modeControls = procurementAiModes.map(([mode, label]) => `
    <button type="button" data-pai-time-mode="${mode}" aria-pressed="${date.mode === mode}">${scope === "diagnosis" && mode === "day" && date.mode === mode ? periodDayLabel(range, Ma(), q) : label}</button>`).join("");
  const current = date.anchor || Ma();
  const [year, month] = current.split("-").map(Number);
  const displayCalendar = !date.mode || date.mode === "day";
  let periodControls = `<button type="button" class="pai-date-range-trigger" data-pai-date-range
    aria-label="选择${dateText}范围，${h(procurementAiDateLabel(range))}" aria-haspopup="dialog" aria-expanded="false"
    aria-controls="pai-date-popover"><span>${h(procurementAiDateLabel(range))}</span>${range ? calendarIcon : '<i class="ui-dropdown-icon" aria-hidden="true"></i>'}</button>`;
  if (!displayCalendar) {
    const today = Ma();
    const currentYear = Number(today.slice(0, 4));
    const options = mr(0, year).filter(value => value <= currentYear).reverse()
      .map(value => `<option value="${value}" ${value === year ? "selected" : ""}>${value} 年</option>`).join("");
    const unit = date.mode === "quarter" ? Math.ceil(month / 3) : month;
    const maximum = date.mode === "quarter" ? (year < currentYear ? 4 : Math.ceil(Number(today.slice(5, 7)) / 3))
      : year < currentYear ? 12 : Number(today.slice(5, 7));
    const unitOptions = Array.from({ length: maximum }, (_, index) => {
      const value = index + 1;
      return `<option value="${value}" ${value === unit ? "selected" : ""}>${date.mode === "quarter" ? "Q" + value : value + " 月"}</option>`;
    }).join("");
    periodControls = `<select data-pai-time-year aria-label="${dateText}年份">${options}</select>
      ${date.mode === "year" ? "" : `<select data-pai-time-unit aria-label="${dateText}周期">${unitOptions}</select>`}
      <span class="pai-period-range">${h(procurementAiDateLabel(range))}</span>`;
  }
  actions.innerHTML = `<div class="pai-header-date">
    ${scope === "tasks" ? '<span class="pai-date-caption">登记日期</span>' : ""}
    <div class="period-segment" role="group" aria-label="${dateText}粒度">${modeControls}</div>${periodControls}
    ${scope === "tasks" && range ? '<button type="button" class="link pai-clear-date" data-pai-clear-registration aria-label="清空登记日期">×</button>' : ""}
  </div>${scope === "diagnosis" ? '<button type="button" class="link" data-pai-refresh>↻ 刷新诊断</button>' : ""}`;
}

function procurementAiSetMode(scope, mode) {
  if (!procurementAiModes.some(([key]) => key === mode)) return false;
  const date = procurementAiState.dates[scope];
  if (date.mode === mode) return true;
  date.anchor ||= date.range?.end || Ma();
  date.mode = mode;
  if (scope === "diagnosis") {
    procurementAiState.filters.work.page = 1;
    procurementAiState.filters.deviation.page = 1;
  } else {
    procurementAiState.filters.tasks.page = 1;
  }
  Rx();
  return true;
}

function procurementAiSetRange(scope, start, end, dayPreset = "") {
  if (!Zx(start) || !Zx(end) || start > end || (scope === "diagnosis" && end > Ma())) return false;
  const date = procurementAiState.dates[scope];
  Object.assign(date, { mode: "day", range: scope === "diagnosis" ? { start, end, dayPreset } : { start, end }, anchor: end });
  if (scope === "diagnosis") {
    procurementAiState.filters.work.page = 1;
    procurementAiState.filters.deviation.page = 1;
  } else {
    procurementAiState.filters.tasks.page = 1;
  }
  Rx();
  return true;
}

let procurementAiPicker = null;
function procurementAiOpenCalendar(trigger, scope) {
  if (trigger.getAttribute("aria-expanded") === "true") {
    procurementAiPicker?.close();
    return true;
  }
  const isDue = scope === "due";
  const filters = procurementAiState.filters.tasks;
  const range = isDue ? filters.due : procurementAiRange(scope);
  const min = isDue || scope === "tasks" ? "1900-01-01" : Vi;
  const max = isDue ? q(Ma(), 732) : Ma();
  procurementAiPicker = cd(trigger, range ?? {}, (start, end, preset) => {
    if (isDue) {
      filters.due = start ? { start, end } : null;
      filters.page = 1;
      Rx();
    } else if (!start && scope === "tasks") {
      procurementAiState.dates.tasks = { mode: "", range: null, anchor: "" };
      filters.page = 1;
      Rx();
    } else {
      procurementAiSetRange(scope, start, end, preset);
    }
  }, { id: "pai-date-popover", label: trigger.getAttribute("aria-label"), min, max,
    clearable: scope !== "diagnosis", onClose: () => { procurementAiPicker = null; } });
  return true;
}

window.__PROCUREMENT_AI_DATE_API__ = {
  getState: () => ({ mode: procurementAiState.dates.diagnosis.mode, range: procurementAiRange() }),
  setMode: mode => procurementAiSetMode("diagnosis", mode),
  setRange: (start, end) => procurementAiSetRange("diagnosis", start, end),
  openRange: trigger => trigger ? procurementAiOpenCalendar(trigger, "diagnosis") : false,
  closeRange: () => procurementAiPicker?.close()
};

const procurementAiSourceReaders = new Map();
function procurementAiChainMatches(value, chain) {
  const normalized = /^[0-3]$/.test(String(value)) ? ce.chainByIndex[Number(value)] : ce.normalizeChain(value);
  return chain === "all" || normalized === chain;
}

function procurementAiChain() {
  return O.chain === "all" ? "all" : ce.chainByIndex[Number(O.chain)] || "all";
}

function procurementAiMetric(label, value, unit = "") {
  return [label, Number.isFinite(value) ? value.toLocaleString("zh-CN") + unit : value ?? "待核"];
}

function procurementAiSourceRange(period) {
  const bounds = T(period);
  return { start: bounds.start, end: bounds.cutoff };
}

function procurementAiIsPurchasingDepartment(value) {
  return Array.isArray(value)
    ? value.some(procurementAiIsPurchasingDepartment)
    : String(value || "").split(/[、，,；;]+/).some(name => ce.normalizeDepartment(name.trim()) === "采购部");
}

function procurementAiReadProjects(today, chain) {
  const period = Cn({ start: today, end: today });
  return A2("projects", period, () => Zr()).filter(project => {
    const purchasing = procurementAiIsPurchasingDepartment(project.dept)
      || procurementAiIsPurchasingDepartment(project.departments)
      || project.ledger?.some(risk => procurementAiIsPurchasingDepartment(risk.department))
      || project.stageData?.some(stage => stage.tasks?.some(task => procurementAiIsPurchasingDepartment(task.dept)));
    return purchasing && procurementAiChainMatches(project.category || project.chain, chain);
  });
}

function procurementAiProjectTaskDelay(task, today) {
  if (task.done !== false || !task.name || !procurementAiIsPurchasingDepartment(task.dept)) return 0;
  if (Zx(task.actual) && task.actual <= today) return 0;
  const recorded = task.delay == null || task.delay === "" ? NaN : Number(task.delay);
  const delay = Number.isFinite(recorded) ? recorded : Zx(task.end) ? qe(task.end, today) : 0;
  return Math.max(0, delay);
}

function procurementAiProjectTaskOwner(task) {
  const name = String(task.owner ?? "").trim();
  return /^(?:[-–—]+|待指定|待分配|未填写)$/.test(name) ? "" : name;
}

function procurementAiProjectFindings(projects, range, today) {
  const scoped = projects.flatMap(project => {
    if (!Array.isArray(project.stageData) || project.projectState !== "进行中" || Mm(project) !== "红灯") return [];
    const stageData = project.stageData.map(stage => ({
      ...stage,
      tasks: (stage.tasks || []).flatMap(task => {
        const delay = procurementAiProjectTaskDelay(task, today);
        if (!delay || task.id == null) return [];
        return [{ ...task, delay, owner: procurementAiProjectTaskOwner(task) || "—" }];
      })
    }));
    return [{ ...project, owner: "", stageData }];
  });
  const types = new Map(projects.map(project => [String(project.id), ky(project.type)]));
  return ere({ by: () => ({ rows: scoped }) })
    .filter(row => row.discoveredAt >= range.start && row.discoveredAt <= range.end && !VE(row))
    .map(row => {
      const owner = procurementAiProjectTaskOwner(row);
      const action = "【核实" + row.projectTaskName + "卡点】" + row.action;
      return {
        ...row, date: row.discoveredAt, historyKnownAt: row.discoveredAt,
        projectType: types.get(String(row.projectId)), categories: [row.category].filter(Boolean),
        department: "采购部", owner, action, suggestion: owner ? owner + "：" + action : action,
        people: owner ? [owner] : [],
        participants: [{ assignee: owner || "—", department: owner ? "采购部" : "", primary: true, action }],
        lifecycle: { status: "" }, followUp: { firstAt: row.discoveredAt, updatedAt: row.discoveredAt }
      };
    });
}

function procurementAiProjectTaskExamples(projects, today) {
  const period = Cn({ start: today, end: today });
  return A2("projects", period, () => {
    const links = UE();
    return projects.flatMap(project => {
      if (Array.isArray(project.stageData) || project.projectState !== "进行中" || Mm(project) !== "红灯") return [];
      return Yae(project, Iv(project).stageData, links).flatMap(({ stage, task, stageId }) => {
        const delay = procurementAiProjectTaskDelay(task, today);
        if (!delay) return [];
        return [{
          clue: true, tab: "project", objectType: "project",
          id: ["project-task-example", project.id, stageId, task.id].join("|"), date: today,
          name: project.name, projectTaskName: task.name, reference: project.sourceKey || project.model,
          category: project.category || ce.chainByIndex[project.chain], projectType: ky(project.type),
          source: "项目进度 · 阶段任务", owner: procurementAiProjectTaskOwner(task),
          facts: [
            ["项目阶段", stage.name], ["卡点任务", task.name], ["任务状态", task.state],
            ["计划完成", task.end], ["延期天数", delay + " 天"], ["任务负责人", procurementAiProjectTaskOwner(task)]
          ],
          review: "核对「" + task.name + "」的延期原因和恢复计划。"
        }];
      });
    });
  });
}

const procurementAiProjectRule = HE.find(([name]) => name === "项目卡点")[1]
  + "\n• 采购部仅列出已延期未完成的采购任务，建议负责人取该任务的负责人。";

const procurementAiWarningReaders = new Map();
const procurementAiWarningStore = "procurement-ai-warning-observations-v1";
const procurementAiWarningTypes = new Set(["product", "contract", "supplier"]);
const procurementAiHighRiskRule = [
  "• 监测采购部风险预警的全部榜单及子榜，沿用各榜入榜条件。",
  "• 按警种、产品／合同／供应商及对应平台或订单归并。",
  "• 首次采集缺少连续历史时，建立观察基线。达到复核间隔后仍在榜的事项纳入复核。",
  "• " + LE
].join("\n");
const procurementAiWarningArchive = new Map();
let procurementAiWarningArchiveRevision = 0;
let procurementAiWarningDatabase;
let procurementAiWarningArchiveError = "";

function openProcurementAiWarningDatabase() {
  if (!procurementAiWarningDatabase) {
    procurementAiWarningDatabase = openProcurementAiDatabase("procurement-ai-warning-events-v1", "events", { keyPath: "id" })
      .catch(error => {
        procurementAiWarningDatabase = null;
        throw error;
      });
  }
  return procurementAiWarningDatabase;
}

async function loadProcurementAiWarningArchive() {
  const database = await openProcurementAiWarningDatabase();
  const records = await new Promise((resolve, reject) => {
    const request = database.transaction("events").objectStore("events").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let loaded = false;
  for (const record of records) {
    if (typeof record?.id !== "string" || !Zx(record.event?.date) || !Array.isArray(record.matches)) continue;
    procurementAiWarningArchive.set(record.id, record);
    loaded = true;
  }
  if (loaded) procurementAiWarningArchiveRevision++;
  return loaded;
}

async function saveProcurementAiWarningArchive(records) {
  const database = await openProcurementAiWarningDatabase();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction("events", "readwrite");
    const store = transaction.objectStore("events");
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
    for (const record of records) {
      const request = store.add(record);
      request.onerror = event => {
        if (request.error?.name === "ConstraintError") event.preventDefault();
      };
    }
  });
}

function procurementAiWarningArchiveFailed(message) {
  procurementAiWarningArchiveError = message;
  if (b("#pb-ai")?.checkVisibility()) Rx();
}

let procurementAiWarningHistory = { boards: {}, records: {} };
let procurementAiWarningSnapshot;

function procurementAiScanWarnings(today, refresh) {
  const key = [today, costWarningRevision, procurementAiWarningReaders.size].join("|");
  if (!refresh && procurementAiWarningSnapshot?.key === key) return procurementAiWarningSnapshot;
  try {
    const saved = JSON.parse(localStorage.getItem(procurementAiWarningStore));
    if (saved?.boards && saved.records) procurementAiWarningHistory = saved;
  } catch {
    // Continue monitoring in memory when browser storage is unavailable.
  }
  const { boards, records } = procurementAiWarningHistory;
  const [year, value] = today.split("-").map(Number);
  const period = { mode: "month", year, value };
  const bounds = T(period);
  const pending = [];
  const failed = [];
  const unavailable = [];
  const added = [];
  let changed = false;
  for (const [source, { label, read }] of procurementAiWarningReaders) {
    let rows;
    try {
      rows = read({ today, period, bounds });
      if (rows != null && !Array.isArray(rows)) throw new TypeError("Invalid risk source");
    } catch {
      failed.push(label);
      continue;
    }
    if (rows == null) {
      unavailable.push(label);
      continue;
    }
    const usable = rows.filter(row => row?.id != null && row.id !== "" && row.name
      && procurementAiWarningTypes.has(row.objectType) && Array.isArray(row.facts));
    const complete = usable.length === rows.length;
    const observed = rl(boards[source]);
    if (!complete) unavailable.push(label);
    if (complete && !observed.includes(today)) {
      boards[source] = rl([...observed, today]);
      changed = true;
    }
    const covered = complete && rq(today, observed);
    const groups = new Map();
    for (const row of usable) {
      const identity = JSON.stringify([source, row.objectType, row.id, row.platform || ""]);
      if (!groups.has(identity)) groups.set(identity, []);
      groups.get(identity).push(row);
    }
    for (const [identity, matches] of groups) {
      const previous = records[identity];
      const dates = rl(previous?.dates);
      const baseline = previous?.baseline ?? !covered;
      if (!dates.includes(today)) {
        dates.push(today);
        dates.sort();
        records[identity] = { ...previous, dates, baseline };
        changed = true;
      }
      const sourceEvent = matches.find(row => row.event?.date === today)?.event;
      const event = sourceEvent || Kae({ baseline }, true, today, dates, observed);
      if (event) {
        const id = "procurement-risk|" + identity + "|" + event.date;
        if (!procurementAiWarningArchive.has(id)) {
          const record = { id, identity, label, matches, event };
          procurementAiWarningArchive.set(id, record);
          added.push(record);
        }
      } else if (baseline && today < q(dates[0], fh)) {
        pending.push({ identity, label, matches, firstSeen: dates[0] });
      }
    }
  }
  if (changed) {
    try {
      localStorage.setItem(procurementAiWarningStore, JSON.stringify(procurementAiWarningHistory));
    } catch {
      // Preserve the in-memory monitoring history during this session.
    }
  }
  procurementAiWarningSnapshot = { key, pending, failed, unavailable };
  if (added.length) {
    procurementAiWarningArchiveRevision++;
    saveProcurementAiWarningArchive(added).catch(() =>
      procurementAiWarningArchiveFailed("本次风险复核记录未能保存到浏览器。"));
  }
  return procurementAiWarningSnapshot;
}

function procurementAiHighRiskFindings(range, chain, today, refresh) {
  const { pending, failed, unavailable } = procurementAiScanWarnings(today, refresh);
  const inRange = date => date >= range.start && date <= range.end;
  const matchScope = rows => chain === "all" ? rows : rows.filter(row =>
    (row.categories || [row.category]).some(category => procurementAiChainMatches(category, chain))
  );
  const clues = inRange(today) ? pending.flatMap(({ identity, label, matches, firstSeen }) => {
    const row = matchScope(matches)[0];
    return row ? [{
      ...row, id: "procurement-risk-baseline|" + identity, date: today, tab: "high-risk", clue: true,
      source: label, facts: [["首次观察", firstSeen], ...row.facts]
    }] : [];
  }) : [];
  const work = [];
  for (const { id, identity, label, matches, event } of procurementAiWarningArchive.values()) {
    if (!inRange(event.date)) continue;
    const scoped = matchScope(matches);
    const row = scoped[0];
    if (!row || !procurementAiWarningTypes.has(row.objectType)) continue;
    const { name, objectType, owner, review, reference } = row;
    const date = event.date;
    const facts = row.facts.filter(([, value]) => value != null && value !== "" && value !== "—");
    const factsText = facts.map(([label, value]) => label + " " + value);
    const categories = [...new Set(scoped.flatMap(item => item.categories || [item.category]).filter(Boolean))];
    const action = "【核对" + label + "】" + review;
    const sources = [{
      id, systemName: "采购部看板", moduleName: label, date,
      sourceName: [name, reference].filter(Boolean).join(" · "),
      content: [
        "本次监测日期 " + date, "事件 " + event.type, row.platform && "平台 " + row.platform,
        event.firstSeen && "首次观察 " + event.firstSeen, event.previousAppeared && "上次在榜 " + event.previousAppeared,
        event.previousReminder && "上次提醒或基线日期 " + event.previousReminder,
        scoped.length > 1 && "同榜记录 " + scoped.length + " 条", ...factsText, ...(row.evidenceNotes || [])
      ].filter(Boolean).join("\n")
    }];
    work.push({
      id, workKey: id, kind: "key-work", keyType: "high-risk",
      title: label + " · " + event.type, date, historyKnownAt: date, categories,
      riskBoardName: label, riskIdentity: identity,
      object: { type: objectType, name, id: row.id, ...(row.spuId ? { spuId: row.spuId } : {}) },
      objectName: name, owner, department: "采购部",
      problem: [event.type, row.platform && "平台 " + row.platform, ...factsText].filter(Boolean).join("。") + "。",
      action, suggestion: owner ? owner + "：" + action : action,
      participants: [{ assignee: owner || "—", department: owner ? "采购部" : "", primary: true, action }],
      sources
    });
  }
  return { work, clues, failed, unavailable };
}

function procurementAiLossWarnings(today) {
  const period = um(2, today);
  const history = new Map(_1().filter(record => record.kind === 2 && !record.sample && !record.baseline)
    .map(record => [Bae(record), record]));
  return Zo(2, () => mh(() => ["all", ...ne].flatMap(platform => Vs(2, platform).map(row => {
    const key = Bae({ kind: 2, objectId: row.spuId, platform });
    const prior = history.get(key);
    const totals = re(oe(row), period.start, period.end, platform);
    const net = dm(totals);
    return {
      id: row.spuId, spuId: row.spuId, objectType: "product", name: row.name, reference: row.spuCode,
      category: or(row).category, owner: procurementProjectPeople.some(person => person.name === row.owner) ? row.owner : "",
      platform: platform === "all" ? "全平台" : platform,
      facts: [["统计期间", period.start + " 至 " + period.end], ["测算净利率", G(net.profitRate)],
        ["测算净亏损", Ze(net.profitCents)], ["GSV", Ze(totals.gsvCents)]],
      review: "核对对应平台的供价、采购成本和亏损构成，按核实差额评估采购侧改善措施。",
      event: prior && Kae(prior, row, today)
    };
  }))), period);
}

function procurementAiWeeklyDeviations(range, chain) {
  const week = procurementAiWeek43;
  if (week.end < range.start || week.end > range.end) return [];
  const gs60 = Gt().find(project => project.id === 79 && project.model === "GS60" && project.brand === "苏泊尔");
  const findings = [
    {
      id: "gs60-supplier-handoff",
      object: gs60 ? { id: String(gs60.id), name: gs60.name, type: "project" } : null,
      category: gs60 ? qt(gs60) : "",
      priority: "P1",
      problem: "第 43 周周报记录，GS60 线路板供方确认与降本闭环从 10 月 24 日推迟到 10 月 26 日。指定板厂需重新打样验证，改用备选供方还需审厂，采购和研发的方案比选尚未完成。",
      suggestion: "【对比线路板供方】史毅、王淑琳沿用周报分工，与许教聪核对两条路径的成本及打样、验证、认证周期，提交对比结果供霍雪静决策。",
      actualParticipants: [{ assignee: "史毅", department: "采购部" }, { assignee: "王淑琳" }],
      excerpt: "第 3 页风险总览记录指定板厂增加成本且需重新打样验证，换厂还需审厂，方案 A 差 1.36 元。第 5 页史毅记录供方确认及降本闭环由 10/24 后移至 10/26，史毅与王淑琳共同跟进，方案已与谭总沟通。第 2 页安排许教聪协同核算，霍雪静决策。"
    },
    {
      id: "neck-fan-capacity-handoff",
      object: { id: "procurement-week-2026-43|neck-fan-capacity", name: "挂脖风扇", type: "product" },
      category: "",
      priority: "P2",
      problem: "第 43 周周报记录，挂脖风扇 ID 已交付，小黑工厂周初因产能紧张暂无法承接。周内已确认继续承接，仍需先完成挂腰风扇迭代及下单并释放产能，专线启用日期待核。",
      suggestion: "【确认挂脖风扇开线安排】王欣与协同方核对挂腰风扇下单及产能释放进度，向工厂确认专线启用日期并反馈项目组。",
      actualParticipants: [{ assignee: "王欣", department: "采购部" }],
      excerpt: "第 1 页本周工作总结确认小黑继续承接、先完成挂腰风扇迭代和下单再释放专线。第 3 页风险表列王欣跟进、周鹏翔协同，开线时间待核。第 5 页王欣工作偏差记录 ID 已交付，产能紧张导致承接一度受阻，周内已确认承接。周报未列可核对的 SPU 编码。"
    }
  ];
  return findings.filter(finding => finding.object && procurementAiChainMatches(finding.category, chain)).map(finding => {
    const id = ["procurement-weekly-deviation", week.start, finding.id].join("|");
    const sources = [{
      id: id + "|report", systemName: "采购部周报", moduleName: "工作总结与工作偏差",
      sourceName: week.name + " · 第 1 至 5 页相关事项", businessPeriod: { start: week.start, end: week.end },
      content: finding.excerpt
    }];
    return {
      ...finding, id, kind: "blocker", date: week.end, historyKnownAt: week.end,
      objectName: finding.object.name, categories: [finding.category].filter(Boolean),
      department: "采购部", people: finding.actualParticipants.map(person => person.assignee),
      participants: [{ action: finding.suggestion }],
      lifecycle: { status: "跟进中" }, sources,
      followUp: { firstAt: week.end, updatedAt: week.end, records: [{
        at: week.end, judgement: finding.problem, status: "跟进中", action: finding.suggestion, sources
      }] }
    };
  });
}

function procurementAiDataset(range, refresh = false) {
  const today = Ma();
  const chain = procurementAiChain();
  const key = [range.start, range.end, today, chain, costWarningRevision, procurementAiWarningReaders.size, procurementAiWarningArchiveRevision].join("|");
  const cached = procurementAiDataCache.get(key);
  if (cached && !refresh) return cached;
  const projects = procurementAiReadProjects(today, chain);
  const projectWork = procurementAiProjectFindings(projects, range, today);
  const warnings = procurementAiHighRiskFindings(range, chain, today, refresh);
  const data = {
    work: [...projectWork, ...warnings.work], warningClues: warnings.clues, warningFailures: warnings.failed,
    warningUnavailable: warnings.unavailable,
    deviation: procurementAiWeeklyDeviations(range, chain), projects, today, chain
  };
  procurementAiDataCache.set(key, data);
  return data;
}

const procurementAiClueReaders = new Map();
const procurementAiClueCache = new WeakMap();

function procurementAiReviewClues(data, range) {
  if (!data.today) return [];
  const cached = procurementAiClueCache.get(data);
  if (cached?.readers === procurementAiClueReaders.size) return cached.rows;
  const { today, chain } = data;
  const checkCurrent = range.start <= today && today <= range.end;
  const rows = checkCurrent && !data.work.some(row => row.keyType === "project")
    ? procurementAiProjectTaskExamples(data.projects, today) : [];
  for (const reader of procurementAiClueReaders.values()) {
    try {
      const entries = reader({ range, today, checkCurrent });
      rows.push(...entries.map(row => ({ ...row, clue: true })));
    } catch {
      data.clueReadError = true;
    }
  }
  const unique = new Map();
  for (const row of rows) {
    if (!row.name || !Zx(row.date) || row.date < range.start || row.date > range.end
      || !procurementAiChainMatches(row.category, chain)) continue;
    const key = row.tab + "|" + row.id;
    if (!unique.has(key)) unique.set(key, row);
  }
  const result = [...unique.values(), ...data.warningClues];
  procurementAiClueCache.set(data, { readers: procurementAiClueReaders.size, rows: result });
  return result;
}

function procurementAiDisplayRows(data, view, tab) {
  const confirmed = procurementAiTabRows(data, view, tab);
  if (confirmed.length || (view !== "work" && view !== "deviation")) return confirmed;
  const examples = data.clues.filter(row => row.tab === tab);
  if (tab === "high-risk") {
    return Array.from(procurementAiWarningTypes, type => examples.find(row => row.objectType === type)).filter(Boolean);
  }
  if (examples.length <= 2) return examples;
  const first = examples[0];
  return [first, examples.find(row => row.source !== first.source) || examples[1]];
}

function procurementAiClueFacts(row) {
  return row.facts.filter(([, value]) => value !== "" && value != null && value !== "—");
}

function procurementAiClueListRow(row, view) {
  const isProject = row.tab === "project";
  const facts = procurementAiClueFacts(row).map(([label, value]) => `${label} ${value}`);
  return {
    ...row,
    kind: view === "work" ? "key-work" : row.tab,
    workKey: row.id,
    keyType: row.tab,
    object: { name: row.name, type: row.objectType || (isProject ? "project" : ""), id: row.reference || row.id },
    projectLight: isProject ? "红灯" : "",
    riskBoardName: row.source,
    problem: [row.source, ...facts].join(" · "),
    participants: [{ assignee: isProject ? row.owner || "—" : row.owner,
      department: isProject && row.owner ? "采购部" : "", action: row.review }]
  };
}

function openProcurementAiClue(row, view) {
  const finding = procurementAiClueListRow(row, view);
  const facts = procurementAiClueFacts(row).map(([label, value]) => label + " " + value).join("\n");
  const action = "【核对台账记录】" + row.review;
  const sources = [{
    id: row.id,
    systemName: "采购部看板",
    moduleName: row.source,
    sourceName: [row.name, row.reference].filter(value => value && value !== "—").join(" · "),
    content: facts
  }];
  Hre({
    ...finding,
    object: { ...finding.object, type: row.objectType },
    problem: [row.source, facts].filter(Boolean).join("\n"),
    participants: [{ ...finding.participants[0], assignee: row.owner || "—", action }],
    sources,
    followUp: { records: [{
      at: row.date,
      judgement: facts,
      action: row.owner ? row.owner + "：" + action : action,
      sources
    }] }
  });
  if (row.objectType === "contract") {
    b("#dialogsub").innerHTML = '<span class="tag gd-business-type" data-business-object-type="contract">合同</span>';
  }
}

function procurementAiModuleRows(group, reader, context) {
  try {
    const rows = reader(context);
    return rows.map(row => ({ group, ...row }));
  } catch (error) {
    return [{ group, name: group, values: [], basis: "读取失败，请刷新诊断后重试。", error: true }];
  }
}

function procurementAiCoreSources({ range, data, chain }) {
  const metric = procurementAiMetric;
  const withSource = (key, read) => A2(key, Ge(key), read);
  const period = key => procurementAiSourceRange(Ge(key));
  const byChain = row => procurementAiChainMatches(row.category || row.chain, chain);
  const projects = data.projects;
  const projectRed = projects.filter(project => Mm(project) === "红灯").length;
  const readyStages = projects.filter(project => Array.isArray(project.stageData)
    && project.stageData.some(stage => stage.tasks?.length)).length;
  const newRows = withSource("new", () => c3()).filter(byChain);
  const success = withSource("new", () => ic(newRows));
  const matrix = withSource("matrix", () => dc()).filter(byChain);
  const life = withSource("lifecycle", () => ya.map((name, index) => {
    if (chain === "all") return { ...Ng(index), name };
    const rows = v0(index).filter(row => procurementAiChainMatches(row.chain ?? row.category ?? row.name, chain));
    return { name, actual: rows.length ? Di(rows, "actual") : null };
  }));
  const selection = Xt("selection", () => {
    const samples = selectionDashboardSamples().filter(byChain);
    return selectionStages.map((label, index) => metric(label + "数量", Li(index, samples).length, " 个"));
  });
  const sourceRange = mi({ year: Number(data.today.slice(0, 4)), mode: "year", value: 1 });
  const supplierTarget = ui(Number(data.today.slice(0, 4)));
  const sourcing = Kh().filter(({ project }) => procurementAiChainMatches(qt(project), chain))
    .map(({ project }) => yc({ kind: "project", id: project.id }, sourceRange));
  const reserveRange = mi(Te.categoryPeriod);
  const reserveTarget = ui(Te.categoryPeriod.year);
  const reserve = Sa.filter(category => procurementAiChainMatches(qt(category), chain))
    .map(category => yc({ kind: "machine", categoryId: category.id }, reserveRange));
  const scorePeriod = procurementScorePeriod();
  const scorePeople = procurementScoreTableRows(scorePeriod).map(({ person }) => person).filter(byChain)
    .filter(person => Number.isFinite(person.score));
  const avgScore = scorePeople.length ? (Di(scorePeople, "score") / scorePeople.length).toFixed(1) + " 分" : null;
  const tasks = procurementAiTasks().map(({ task }) => task);
  const registered = procurementAiTasks(true).filter(({ task }) =>
    task.registrationDate >= range.start && task.registrationDate <= range.end).length;
  const feeLedger = window.__PROCUREMENT_COST_FEE_LEDGER__;
  const mold = feeLedger.list(2);
  const refurb = feeLedger.list(3);
  const feePeriod = procurementAiSourceRange(z("inventory"));
  return [
    { name: "项目进度", period: { start: data.today, end: data.today }, source: "看板项目快照",
      values: [metric("采购职责相关项目", projects.length, " 项"), metric("红灯项目", projectRed, " 项"), metric("有阶段任务明细", readyStages, " 项"), metric("已识别卡点", data.work.filter(row => row.keyType === "project").length, " 项")],
      basis: "项目卡点按延期采购任务统计，建议负责人取任务负责人。" },
    { name: "新品专项", period: { start: success.start, end: success.end },
      values: [metric("纳入成功考核", success.total, " 个"), metric("成功", success.success, " 个"), metric("成功率", Number.isFinite(success.rate) ? $(success.rate, 1) + "%" : "未形成分母")],
      basis: "复用新品成功考核，按产品简称归集。保留新品专项的考核周期和口径。" },
    { name: "产品生命周期", period: period("lifecycle"),
      values: life.map(row => metric(row.name, row.actual, " 项")),
      basis: "分别读取看板各阶段实际完成量。不同阶段的数量独立显示。" },
    { name: "关键产品", period: period("matrix"),
      values: [metric("产品数", matrix.length, " 个"), ...["S", "A", "B", "C"].map(level => metric(level + "级", matrix.filter(row => row.level === level).length, " 个"))],
      basis: "沿用关键产品分级及新品出池范围。同档次的经营标签按源看板判断。" },
    { group: "部门管理", name: "供应商管理", period: String(sourceRange.start).slice(0, 4) + " 年寻源 / " + String(reserveRange.start).slice(0, 4) + " 年准入",
      values: [metric("寻源未达标", sourcing.filter(row => row.reserved < supplierTarget.projectReserved || row.admitted < supplierTarget.projectAdmitted).length, " 项"),
        metric("类目准入或新增合作未达标", reserveRange.future ? null : reserve.filter(row => row.newAdmitted < reserveTarget.categoryAdmitted || row.newCooperation < reserveTarget.categoryCooperation).length, " 类")],
      basis: "按产品寻源和类目准入当前有效目标比较；复用供应商关联及统计口径。" },
    { group: "部门管理", name: "自选品管理", period: period("selection"), source: "看板内置台账",
      values: selection, basis: "读取全景总览的节点统计。领样按源看板展示实际值。" },
    { group: "部门管理", name: "人员评分", period: { start: scorePeriod.start, end: scorePeriod.cutoff },
      source: "人员评分",
      values: [metric("已评分人数", scorePeople.length, " 人"), metric(scorePeriod.mode === "month" ? "本月平均分" : "本周平均分", avgScore)],
      basis: "按月汇总日报提交、风险披露、过程跟进和按期闭环的评分结果。缺少可核对依据的记录显示待评分。" },
    { group: "成本管控", name: "模具费", period: feePeriod, source: mold.isDemo ? "看板内置台账" : "本地导入台账",
      values: [metric("台账记录", mold.rows.filter(byChain).length, " 条")], basis: "调用成本管控的模具费台账，沿用余额、费率和单位。" },
    { group: "成本管控", name: refurbishmentPricingLabel, period: feePeriod, source: refurb.isDemo ? "看板内置台账" : "本地导入台账",
      values: [metric("有产品编码的 SPU", new Set(refurb.rows.filter(byChain).map(row => row.displayProductCode || row.productCode).filter(Boolean)).size, " 个")],
      basis: "同一 SPU 以源看板的最新有效记录为准。项目类型、报价阶段和涨降价取原记录。" },
    { group: "AI 总诊断", name: "任务清单", period: procurementAiRange("tasks") || "全部登记日期", source: "采购部本地任务台账",
      values: [metric("登记任务", tasks.length, " 项"), ...lb().map(([key, label]) => metric(label, tasks.filter(task => task.status === key).length, " 项")),
        metric("诊断范围内登记", registered, " 项")],
      basis: "按登记日期与采购部任务状态汇总；任务与诊断按原事项关联。" }
  ];
}

function procurementAiModuleData(range, refresh = false) {
  const data = procurementAiDataset(range, refresh);
  const context = { range, data, chain: data.chain, metric: procurementAiMetric, today: data.today };
  const groups = [
    ["风险预警", "risk"], ["风险预警", "returns"], ["部门管理", "contracts-projects"], ["部门管理", "quote"],
    ["部门管理", "selection"], ["成本管控", "savings"]
  ];
  const rows = procurementAiModuleRows("采购部看板", procurementAiCoreSources, context);
  for (const [group, key] of groups) {
    const reader = procurementAiSourceReaders.get(key);
    if (reader) rows.push(...procurementAiModuleRows(group, reader, context));
    else rows.push({ group, name: group, values: [], basis: "当前页面尚未提供该模块数据。" });
  }
  return rows;
}

function procurementAiTasks(ignoreRegistration = false) {
  Wre();
  const range = ignoreRegistration ? null : procurementAiRange("tasks");
  return Object.values(te).filter(task => task.gdLedger && !task.deletedAt && task.department === "采购部"
    && (O.chain === "all" || jl(task.gdCategory) === ce.chainByIndex[Number(O.chain)])
    && (!range || (task.registrationDate >= range.start && task.registrationDate <= range.end))).map(C4);
}

let procurementTaskClosurePeriod;
let procurementTaskClosureChain = "all";
const taskClosureColumns = ["应完成任务数", "按时完成", "延期完成", "延期未完成", "任务按时闭环率"];

const procurementTaskClosureExamples = [
  { primaryOwner: "霍雪静", gdCategory: "厨电", due: "2026-12-02", status: "done", completedAt: "2026-12-02", count: 2 },
  { primaryOwner: "袁野", gdCategory: "清洁", due: "2026-12-01", status: "done", completedAt: "2026-12-01", count: 8 },
  { primaryOwner: "袁野", gdCategory: "清洁", due: "2026-12-02", status: "done", completedAt: "2026-12-02", count: 11 },
  { primaryOwner: "袁野", gdCategory: "清洁", due: "2026-12-01", status: "done", completedAt: "2026-12-02" },
  { primaryOwner: "王欣", gdCategory: "环境", due: "2026-12-02", status: "done", completedAt: "2026-12-01", count: 2 },
  { primaryOwner: "王欣", gdCategory: "环境", due: "2026-12-02", status: "working" },
  { primaryOwner: "张耀江", gdCategory: "厨电", due: "2026-12-02", status: "done", completedAt: "2026-12-02", count: 2 },
  { primaryOwner: "尚颖颖", gdCategory: "个护&健康", due: "2026-12-04", status: "pending" }
].flatMap(({ count = 1, ...task }) => Array.from({ length: count }, () => ({ ...task })));

function getProcurementTaskClosurePeriod() {
  if (!procurementTaskClosurePeriod) {
    const [year, value] = Ma().split("-").map(Number);
    procurementTaskClosurePeriod = { mode: "month", year, value };
  }
  return procurementTaskClosurePeriod;
}

function procurementTaskClosureControls() {
  const period = getProcurementTaskClosurePeriod();
  return `<div class="pm-task-closure-context" data-pm-task-closure-controls>
    <div class="pb-risk-facet-group pb-risk-chain-group" role="group" aria-label="任务闭环管理链群筛选">
      ${["all", ...ce.chains].map(chain => `<button type="button" data-pm-task-closure-chain="${h(chain)}"
        aria-pressed="${chain === procurementTaskClosureChain}"><span>${chain === "all" ? "全部" : h(chain)}</span><b>0</b></button>`).join("")}
    </div>
    ${m9("任务闭环管理", period, "pm-task-closure", true, period.mode === "week" ? procurementWeekField(period, "task-closure") : "")}
  </div>`;
}

function procurementTaskClosureTotals(tasks, { start, end }, today, chain) {
  const people = new Map(procurementMetricPeople.map(({ name }) => [name, [0, 0, 0, 0]]));
  const totals = [0, 0, 0, 0];
  const chainCounts = Object.fromEntries(["all", ...ce.chains].map(value => [value, 0]));
  const count = (values, outcome) => {
    values[0]++;
    if (outcome) values[outcome]++;
  };
  for (const task of tasks) {
    const due = hW(task.due);
    if (!due || due < start || due > end) continue;
    const assigned = bw(task.primaryOwner || task.assignee);
    const owners = assigned.length ? assigned.filter(isProcurementMetricOwner) : ["未分配"];
    if (!owners.length) continue;
    const taskChain = jl(task.gdCategory);
    chainCounts.all++;
    if (Object.hasOwn(chainCounts, taskChain)) chainCounts[taskChain]++;
    if (chain !== "all" && chain !== taskChain) continue;
    const completed = task.status === "done" ? hW(task.completedAt) : "";
    const outcome = completed && completed <= today ? (completed <= due ? 1 : 2)
      : task.status !== "done" && today > due ? 3 : 0;
    count(totals, outcome);
    for (const owner of owners) {
      if (!people.has(owner)) people.set(owner, [0, 0, 0, 0]);
      count(people.get(owner), outcome);
    }
  }
  return { totals, chainCounts, people: [...people].filter(([, counts]) => chain === "all" || counts[0] > 0) };
}

function refreshProcurementTaskClosure(page) {
  const section = Ei.querySelector("#pb-management [data-pm-task-closure-content]");
  if (!section) return;
  const today = Ma();
  const period = getProcurementTaskClosurePeriod();
  const bounds = T(period);
  const tasks = procurementAiTasks(true).map(({ task }) => task);
  const hasRecordedLedger = Object.values(te).some(task =>
    task.gdLedger && task.department === "采购部" && !task.sampleSource);
  const scope = procurementAiChain();
  const examples = hasRecordedLedger ? [] : procurementTaskClosureExamples.filter(task =>
    scope === "all" || task.gdCategory === scope);
  const { totals, people, chainCounts } = procurementTaskClosureTotals(
    tasks.concat(examples), bounds, today, procurementTaskClosureChain
  );
  for (const button of section.parentElement.querySelectorAll("[data-pm-task-closure-chain]")) {
    const chain = button.dataset.pmTaskClosureChain;
    const count = $(chainCounts[chain]);
    button.setAttribute("aria-pressed", String(chain === procurementTaskClosureChain));
    button.setAttribute("aria-label", `${button.querySelector("span").textContent}链群，${count}项任务`);
    button.querySelector("b").textContent = count;
  }
  const pageKey = "pb-task-closure";
  const size = E(pageKey, 10);
  const current = Math.min(page ?? Number(section.dataset.page || 1), Math.max(1, Math.ceil(people.length / size)));
  section.dataset.page = String(current);
  const metric = (label, value, extraClass = "") => `<div class="pm-closure-metric${extraClass}">
    <dt>${h(label)}</dt><dd>${value}</dd>
  </div>`;
  const countTones = ["", "green", "orange", "red"];
  const countMetrics = counts => counts.map((value, index) => {
    const count = $(value);
    const tone = countTones[index];
    return metric(taskClosureColumns[index], tone ? `<span class="${tone}">${count}</span>` : count);
  }).join("");
  const rateMetric = ([expected, onTime]) => {
    const percent = expected > 0 ? onTime * 100 / expected : null;
    const tone = percent === null ? "muted" : percent === 100 ? "green" : percent >= 95 ? "orange" : "red";
    const value = percent === null ? "–" : $(percent, 1) + "%";
    return metric(taskClosureColumns[4], `<span class="${tone}">${value}</span>`, " pm-closure-rate");
  };
  const pagePeople = people.slice((current - 1) * size, current * size);
  const assignments = window.__PB_PROJECT_PERSON_CHAINS__(pagePeople.map(([name]) => name));
  const cards = pagePeople.map(([name, counts]) => {
    const chains = ce.chains.filter(chain =>
      chain === procurementTaskClosureChain || assignments.get(name).has(chain)).join("、") || "—";
    return renderProcurementPersonnelCard(name, chains, rateMetric(counts), countMetrics(counts));
  }).join("");
  section.innerHTML = `<section class="pm-closure-summary" aria-label="任务闭环范围汇总">
    <div class="pm-closure-summary-heading"><h3>范围汇总</h3><p>采购部</p></div>
    <dl class="pm-closure-view-metrics">${countMetrics(totals)}${rateMetric(totals)}</dl>
  </section>
  ${cards ? `<ul class="pm-closure-people" aria-label="人员任务闭环统计">${cards}</ul>`
    : '<p class="pm-personnel-cards-empty">当前筛选范围内暂无任务</p>'}
  ${tt(people.length, current, size, { sizeKey: pageKey })}`;
  vr(section, refreshProcurementTaskClosure, pageKey);
}

function updateProcurementTaskClosureControls(control, eventType) {
  const parent = control.closest("[data-pm-task-closure-controls]");
  if (!parent) return;
  if (eventType === "click" && control.hasAttribute("data-pm-task-closure-chain")) {
    const chain = control.dataset.pmTaskClosureChain;
    if (chain === procurementTaskClosureChain) return;
    procurementTaskClosureChain = chain;
    refreshProcurementTaskClosure(1);
    return;
  }
  const period = getProcurementTaskClosurePeriod();

  function render(focusSelector) {
    const hadFocus = document.activeElement === control;
    const host = parent.parentElement;
    parent.outerHTML = procurementTaskClosureControls();
    if (hadFocus) host.querySelector(focusSelector)?.focus({ preventScroll: true });
    refreshProcurementTaskClosure(1);
  }

  if (eventType === "click" && control.matches("[data-pm-week-picker]")) {
    openProcurementWeekCalendar(control, period, mr(0, period.year), (year, week) => {
      period.year = year;
      period.value = week;
      render("[data-pm-week-picker]");
    }, Ma());
    return;
  }

  let attribute;
  if (eventType === "click" && control.hasAttribute("data-pm-task-closure-mode")) {
    const mode = control.dataset.pmTaskClosureMode;
    if (period.mode === mode) return;
    const today = new Date(Ma() + "T00:00:00Z");
    const weekYear = window.__PB_MANAGEMENT_RUNTIME__.projectReporting.isoWeekYear(today);
    const currentYear = today.getUTCFullYear();
    if (period.year === (period.mode === "week" ? weekYear : currentYear)) period.year = mode === "week" ? weekYear : currentYear;
    period.mode = mode;
    period.value = Wc(period);
    attribute = `[data-pm-task-closure-mode="${mode}"]`;
  } else if (eventType === "change" && control.hasAttribute("data-pm-task-closure-year")) {
    period.year = Number(control.value);
    period.value = Math.min(period.value, Wc(period));
    attribute = "[data-pm-task-closure-year]";
  } else if (eventType === "change" && control.hasAttribute("data-pm-task-closure-value")) {
    period.value = Number(control.value);
    attribute = "[data-pm-task-closure-value]";
  } else {
    return;
  }
  render(attribute);
}

Ei.addEventListener("pb:management-rendered", () => refreshProcurementTaskClosure());
document.addEventListener("product-todos-updated", () => refreshProcurementTaskClosure());
Ei.addEventListener("click", event => {
  const control = event.target.closest?.(
    '[data-pm-task-closure-chain], [data-pm-task-closure-mode], [data-pm-week-picker="task-closure"]'
  );
  if (control) updateProcurementTaskClosureControls(control, "click");
});
Ei.addEventListener("change", event => updateProcurementTaskClosureControls(event.target, "change"));

const procurementAiWeeklyUploads = new Map();
let procurementAiWeeklyFileDatabase;

function openProcurementAiDatabase(name, store, options) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, options);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openProcurementAiWeeklyFileDatabase() {
  if (!procurementAiWeeklyFileDatabase) {
    procurementAiWeeklyFileDatabase = openProcurementAiDatabase("procurement-ai-weekly-files-v1", "uploads",
      { keyPath: "id", autoIncrement: true }).catch(error => {
      procurementAiWeeklyFileDatabase = null;
      throw error;
    });
  }
  return procurementAiWeeklyFileDatabase;
}

async function loadProcurementAiWeeklyUploads() {
  const database = await openProcurementAiWeeklyFileDatabase();
  const uploads = await new Promise((resolve, reject) => {
    const request = database.transaction("uploads").objectStore("uploads").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const grouped = new Map();
  for (const entry of uploads.reverse()) {
    if (!(entry.file instanceof Blob) || !Zx(entry.week) || typeof entry.name !== "string") continue;
    if (!grouped.has(entry.week)) grouped.set(entry.week, []);
    grouped.get(entry.week).push(entry);
  }
  procurementAiWeeklyUploads.clear();
  for (const [week, entries] of grouped) procurementAiWeeklyUploads.set(week, entries);
}

async function saveProcurementAiWeeklyUpload(weekStart, file) {
  const database = await openProcurementAiWeeklyFileDatabase();
  const entry = { week: weekStart, name: file.name, file, at: new Date().toISOString() };
  const id = await new Promise((resolve, reject) => {
    const transaction = database.transaction("uploads", "readwrite");
    const request = transaction.objectStore("uploads").add(entry);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || new Error("周报保存失败"));
  });
  const uploads = procurementAiWeeklyUploads.get(weekStart) || [];
  procurementAiWeeklyUploads.set(weekStart, [...uploads, { ...entry, id }].sort((left, right) => right.id - left.id));
}

function chooseProcurementAiWeeklyUpload(week, trigger) {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".pdf,application/pdf";
  picker.hidden = true;
  picker.addEventListener("cancel", () => picker.remove(), { once: true });
  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    picker.remove();
    if (!file) return;
    if (!file.size) {
      K("请选择非空的周报文件");
      return;
    }
    try {
      if (!/\.pdf$/i.test(file.name) || !(await file.slice(0, 1024).text()).includes("%PDF-")) {
        K("请选择 PDF 周报文件");
        return;
      }
      await saveProcurementAiWeeklyUpload(week.start, file);
    } catch {
      K("周报上传失败，请重试");
      return;
    }
    K("周报已上传");
    if (procurementAiState.view === "weekly" && b("#pb-ai")?.checkVisibility()) {
      const restoreFocus = document.activeElement === trigger;
      Rx();
      if (restoreFocus) b(`#pb-ai [popovertarget="pai-week-menu-${week.start}"]`)?.focus({ preventScroll: true });
    }
  }, { once: true });
  document.body.append(picker);
  picker.click();
}

function procurementAiWeeklyDownload(entry) {
  const url = URL.createObjectURL(entry.file);
  const link = document.createElement("a");
  link.href = url;
  link.download = entry.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function procurementAiDownloadPublishedWeek(report) {
  const base64 = b("#procurement-ai-published-week43").textContent.trim();
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  procurementAiWeeklyDownload({ name: report.name, file: new Blob([bytes], { type: "application/pdf" }) });
}

function procurementAiWeeklyReportChanges(report) {
  if (!report) return [];
  if (Array.isArray(report.changes)) return report.changes.filter(entry =>
    entry && typeof entry.action === "string" && Number.isFinite(Date.parse(entry.at)));
  return Zx(report.generated) ? [{ at: report.generated, action: "生成周报" }] : [];
}

function openProcurementAiWeeklyHistory(week) {
  const uploadChanges = week.uploads.map((upload, index) => ({
    upload,
    at: upload.at ?? upload.uploadedAt,
    action: index === week.uploads.length - 1 ? "上传周报" : "重新上传周报"
  }));
  const published = week.published ? [{ published: week.published, action: "历史周报" }] : [];
  const changes = [...uploadChanges, ...procurementAiWeeklyReportChanges(week.report), ...published].sort(
    (left, right) => (Date.parse(right.at) || 0) - (Date.parse(left.at) || 0)
  );
  const timeText = (at) => !Number.isFinite(Date.parse(at)) ? "—" : Zx(at) ? at
    : new Date(at).toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" });
  const rows = changes.map(({ at, action, upload, published }, index) => {
    const name = upload?.name || published?.name;
    return `<tr>
      <td>${h(timeText(at))}</td><td>${h(action)}</td>
      <td>${name ? `<button type="button" class="link" data-pai-week-version="${index}">${h(name)}</button>` : "—"}</td>
    </tr>`;
  }).join("");
  V("周报变更记录", `<article class="pai-weekly-detail">
    <div class="tablewrap pai-weekly-history" data-drawer-no-tabs role="region" tabindex="0" aria-label="周报变更记录列表">
      <table class="ui-table" aria-label="周报变更记录" data-date-raw>
        <thead><tr><th scope="col">变更时间</th><th scope="col">操作</th><th scope="col">周报文件</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="3" class="gd-empty">本周暂无变更记录</td></tr>'}</tbody>
      </table>
    </div>
  </article>`, true, week.label);
  b("#dialogbody .pai-weekly-history").onclick = (event) => {
    const version = event.target.closest("[data-pai-week-version]")?.dataset.paiWeekVersion;
    if (version === undefined) return;
    const change = changes[Number(version)];
    if (change.upload) procurementAiWeeklyDownload(change.upload);
    else if (change.published) procurementAiDownloadPublishedWeek(change.published);
  };
}

function readProcurementAiReports() {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(procurementAiReportStore) || "{}"))
      .filter(([date, report]) => Zx(date) && typeof report?.result === "string" && Zx(report.through)
        && Array.isArray(report.risks) && report.risks.every(risk => typeof risk === "string")));
  } catch {
    return new Map();
  }
}

function procurementAiWeeks() {
  const today = Ma();
  const earliest = procurementScoreMonday(da);
  const reports = readProcurementAiReports();
  const rows = [];
  for (let start = procurementScoreMonday(today); start >= earliest; start = q(start, -7)) {
    const thursday = q(start, 3);
    const year = thursday.slice(0, 4);
    const week = Math.floor(jx(year + "-01-01", thursday) / 7) + 1;
    const end = q(start, 6);
    const dateText = [start, end].map(date => date.slice(5).replace("-", "/")).join("-");
    rows.push({ start, week,
      label: `${year.slice(2)}年第${week}周（${dateText}）`, dateText, report: reports.get(start),
      published: start === procurementAiWeek43.start ? procurementAiWeek43 : null,
      uploads: procurementAiWeeklyUploads.get(start) || [] });
  }
  return rows;
}

function procurementAiWeeklyTable(weeks) {
  const rows = weeks.map(week => {
    const { published, uploads } = week;
    const file = uploads[0];
    const report = file ? null : published || week.report;
    const risks = report?.risks.length
      ? `<ul class="pai-weekly-risks">${report.risks.map(item => `<li>${h(item)}</li>`).join("")}</ul>` : '<span class="muted">–</span>';
    return `<tr><th scope="row">${h(week.label)}</th>
      <td${file && !report ? " data-date-raw" : ""}>${report ? h(report.result) : file ? h(file.name) : '<span class="muted">–</span>'}</td><td>${risks}</td>
      <td><button type="button" class="link pai-week-menu-trigger" popovertarget="pai-week-menu-${week.start}" aria-label="${h(week.label)}周报操作">周报操作 <i class="ui-dropdown-icon" aria-hidden="true"></i></button>
        <div class="pai-week-menu" id="pai-week-menu-${week.start}" popover="auto" data-pai-week-menu data-week="${week.start}">
          <button type="button" data-pai-week-action="download"${report || file ? "" : " disabled"}>下载周报</button>
          <button type="button" data-pai-week-action="upload">上传周报</button>
          <button type="button" data-pai-week-action="history">变更记录</button>
        </div>
      </td></tr>`;
  }).join("");
  return `<div class="gd-table-scroll pai-weekly-scroll" tabindex="0" role="region" aria-label="采购部周报">
    <table class="pai-weekly-table" aria-label="采购部周报"><thead><tr><th scope="col">统计周</th>
      <th scope="col">本周结果</th><th scope="col">最大风险</th><th scope="col">采购部</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`;
}

function procurementAiWeeklyAction(button) {
  const menu = button.closest("[data-pai-week-menu]");
  const week = procurementAiWeeks().find(row => row.start === menu.dataset.week);
  menu.hidePopover();
  if (!week) return;
  const trigger = b(`#pb-ai [popovertarget="${menu.id}"]`);
  trigger?.focus({ preventScroll: true });
  const action = button.dataset.paiWeekAction;
  if (action === "upload") {
    chooseProcurementAiWeeklyUpload(week, trigger);
    return;
  }
  if (action === "history") {
    openProcurementAiWeeklyHistory(week);
    return;
  }
  if (action !== "download") return;
  const { report, uploads } = week;
  if (uploads.length) {
    procurementAiWeeklyDownload(uploads[0]);
  } else if (week.published) {
    procurementAiDownloadPublishedWeek(week.published);
  } else if (report) {
    _b(["统计周", "本周结果", "最大风险", "数据截至"],
      [[week.label, report.result, report.risks.join("\n"), report.through]], "采购部周报-" + week.start);
  }
}

function procurementAiFilterMatches(row, view, filters) {
  if (row.clue) {
    if (!(row.categories || [row.category]).some(category => procurementAiChainMatches(category, filters.chain))
        && filters.chain !== "all") return false;
    if (row.tab === "project" && filters.projectType !== "all" && row.projectType !== filters.projectType) return false;
    if (view === "deviation" && filters.priority !== "all") return false;
    if (filters.follow !== "all" && filters.follow !== "empty") return false;
    const query = filters.search.trim().toLocaleLowerCase("zh-CN");
    return !query || [row.name, row.reference, row.owner, row.source, row.review, ...row.facts.flat()]
      .some(value => String(value ?? "").toLocaleLowerCase("zh-CN").includes(query));
  }
  const task = row.task;
  if (view === "tasks") {
    if (filters.taskStatus !== "all" && task.status !== filters.taskStatus) return false;
    if (filters.due && (!task.due || task.due < filters.due.start || task.due > filters.due.end)) return false;
    return xD(task, { status: "all", priority: filters.priority, category: filters.chain, department: filters.department ?? "采购部", query: filters.search });
  }
  if (filters.chain !== "all" && !(row.categories || []).includes(filters.chain)) return false;
  if (view === "work" && row.keyType === "project" && filters.projectType !== "all" && row.projectType !== filters.projectType) return false;
  if (view === "deviation" && filters.priority !== "all" && Rr(row.priority) !== filters.priority) return false;
  return ub(row, { query: filters.search, category: "all", department: "all", priority: "all", followStatus: filters.follow,
    status: "all", reportType: "all" });
}

function procurementAiTabRows(data, view, key) {
  return view === "work" ? data.work.filter(row => row.keyType === key)
    : view === "deviation" ? data.deviation.filter(row => row.kind === key) : data.tasks;
}

function procurementAiFacet(view, rows, filters, key, label, options) {
  return `<div class="gd-tag-filter pai-facet"><span>${label}</span><div class="gd-filter-options" role="group" aria-label="${label}">${
    options.map(([value, name]) => {
      const active = filters[key] === value;
      const count = value === "all" ? "" : rows.filter(row => procurementAiFilterMatches(row, view, { ...filters, [key]: value })).length;
      return `<button type="button" class="gd-filter-option${active ? " active" : ""}" data-pai-facet="${key}" data-value="${h(value)}" aria-pressed="${active}">
        <span class="gd-filter-label">${key === "priority" && value !== "all" ? mw({ priority: value }) : h(name)}</span>
        ${count === "" ? "" : `<span class="gd-filter-count">${count}</span>`}
      </button>`;
    }).join("")
  }</div></div>`;
}

function procurementAiControls(data, view, tab, rows, filters) {
  const isTasks = view === "tasks";
  const isWork = view === "work";
  const tabOptions = isTasks ? [["all", "全部任务"], ...lb()] : Vd[isWork ? "coordination" : "resource"];
  const tabs = tabOptions.map(([key, label]) => {
    const tabRows = procurementAiDisplayRows(data, view, key);
    const count = tabRows.filter(row =>
      procurementAiFilterMatches(row, view, { ...filters, ...(isTasks ? { taskStatus: key } : {}) })).length;
    const button = `<button type="button" role="tab" data-pai-tab="${key}" class="${tab === key ? "active" : ""}"
      aria-selected="${tab === key}" tabindex="${tab === key ? 0 : -1}">${label}<span>${count}</span></button>`;
    const rule = key === "project" ? procurementAiProjectRule : key === "high-risk" ? procurementAiHighRiskRule : undefined;
    const help = isTasks ? "" : Mre(isWork ? "coordination" : "resource", key, rule);
    return help ? `<span class="gd-core-tab">${button}${help}</span>` : button;
  }).join("");
  const placeholder = isTasks ? "搜索任务类型 / 任务 / 目标/交付物 / 最新进展 / 责任人" :
    "搜索业务对象 / 问题描述 / 行动建议 / " + (isWork ? "负责人" : "涉及人员");
  const statuses = [["all", "全部"], ...s4.map(status => [status, status]), ["empty", "暂无"]];
  const options = statuses.map(([value, label]) => `<option value="${h(value)}" ${value === filters.follow ? "selected" : ""}>${label}</option>`).join("");
  const follow = `<label class="unified-input-group pai-follow"><span class="unified-field-name">跟进状态</span>
    <select data-pai-follow aria-label="跟进状态">${options}</select></label>`;
  const due = `<div class="gd-task-due-filter pai-due">
    <button type="button" class="unified-input-group gd-task-due-trigger" data-pai-due aria-haspopup="dialog" aria-expanded="false" aria-controls="pai-date-popover" aria-label="选择计划完成日期">
      <span class="unified-field-name">计划完成日期</span><span class="${filters.due ? "" : "is-placeholder"}">${filters.due ? h(procurementAiDateLabel(filters.due)) : "请选择"}</span>
      <i class="ui-dropdown-icon" aria-hidden="true"></i>
    </button>${filters.due ? '<button type="button" class="gd-task-due-clear" data-pai-clear-due aria-label="清空计划完成日期">×</button>' : ""}
  </div>`;
  const taskActions = '<div class="gd-task-management"><button type="button" class="btn primary" data-pai-task-create>新增任务</button><button type="button" class="btn" data-pai-task-import>导入任务</button></div>';
  const chains = [["all", "全部"], ...ce.chains.map(chain => [chain, chain]), ...(isTasks ? [["无", "无"]] : [])];
  return `<div class="gd-filters gd-redesigned-filters pai-filters">
    <div class="gd-filter-toolbar pai-toolbar">
      <div class="tabs gd-scope-tabs pai-tabs" role="tablist" aria-label="${isTasks ? "任务状态" : "诊断分类"}">${tabs}</div>
      <div class="pai-toolbar-controls"><label class="ui-search-field"><input data-pai-search type="search" aria-label="${h(placeholder)}" placeholder="${h(placeholder)}" value="${h(filters.search)}"></label>
        ${isTasks ? due + taskActions : follow}
      </div>
    </div>
    <div class="gd-filter-groups gd-panel-navigation pai-facets">
      ${procurementAiFacet(view, rows, filters, "chain", "链群", chains)}
      ${isWork
        ? (tab === "project" ? procurementAiFacet(view, rows, filters, "projectType", "项目类型", procurementAiProjectTypes) : "")
        : procurementAiFacet(view, rows, filters, "priority", "优先级", [["all", "全部"], ...Object.entries(za)])}
    </div>
  </div>`;
}

function renderAiDiagnosisCards(cards, selected, label) {
  return `<div class="aigrid" role="group" aria-label="${h(label)}">${cards.map(({ key, label: name, metrics, count }) =>
    `<button type="button" class="aicard${selected === key ? " selected" : ""}" data-pai-kind="${key}" aria-pressed="${selected === key}">
      <h3>${h(name)}</h3><div class="an" aria-label="${count} 条">${count}</div>
      <p>${metrics.map(([metric, value]) => `<span>${h(metric)}${value == null ? "" : ` <b>${value}</b>`}</span>`).join("")}</p>
    </button>`).join("")}</div>`;
}

function procurementAiMarkup() {
  const state = procurementAiState;
  const { view } = state;
  const range = procurementAiRange();
  let data;
  try {
    data = procurementAiDataset(range);
  } catch {
    data = { work: [], deviation: [] };
    state.error = "诊断数据读取失败，请刷新诊断后重试。";
  }
  const clues = procurementAiReviewClues(data, range);
  data = { ...data, tasks: procurementAiTasks(), clues };
  const weeks = procurementAiWeeks();
  const latest = weeks.find(week => week.published || week.uploads.some(upload => /\.pdf$/i.test(upload.name)));
  const scopes = {
    work: Vd.coordination.map(([key, label]) => [label, procurementAiDisplayRows(data, "work", key).length]),
    deviation: Vd.resource.map(([key, label]) => [label, procurementAiDisplayRows(data, "deviation", key).length]),
    weekly: [[latest ? `${latest.published && !latest.uploads.length ? "历史" : "已上传"}第${latest.week}周（${latest.dateText}）周报` : "暂无 PDF 周报"]],
    tasks: lb().map(([key, label]) => [label, data.tasks.filter(row => row.task.status === key).length])
  };
  const cards = procurementAiCards.map(([key, label]) => {
    const metrics = scopes[key];
    const count = key === "weekly" ? Number(Boolean(latest)) : metrics.reduce((total, [, value]) => total + value, 0);
    return { key, label, metrics, count };
  });

  const tab = state.tabs[view];
  const filters = { ...state.filters[view], taskStatus: tab, columnScale: 0.92 };
  const pageKey = "pai-page-" + view;
  const pageSize = E(pageKey, 10);
  const rows = view === "weekly" ? weeks : procurementAiDisplayRows(data, view, tab);
  const visible = view === "weekly" ? rows : rows.filter(row => procurementAiFilterMatches(row, view, filters));
  const sorted = view === "work" ? rre(visible, filters)
    : view === "deviation" ? _r(visible, { key: filters.sort, direction: filters.sortDirection }, row => row.clue ? null : WA(row.priority))
    : view === "tasks" ? ZP(visible, { ...filters, category: "all", status: "all", priority: "all", department: "采购部", query: "" }) : visible;
  const page = Math.min(state.filters[view].page, Math.max(1, Math.ceil(sorted.length / pageSize)));
  state.filters[view].page = page;
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  state.rows = new Map(view === "tasks" ? pageRows.map(({ row }) => [row.id, row]) : pageRows.map(row => [row.id, row]));
  const listRows = pageRows.map(row => row.clue ? procurementAiClueListRow(row, view) : row);
  if (!rows.length && (view === "deviation" || (view === "work" && tab === "high-risk"))) {
    const pending = data.clues.filter(row => row.tab === tab).length;
    filters.emptyText = view === "deviation"
      ? "本期暂无已确认的工作偏差" + (pending ? "，" + pending + " 条线索待核" : "") + "。"
      : "本期暂无已确认的新增或复核风险" + (pending ? "，已建立 " + pending + " 条观察基线" : "") + "。";
  }
  const table = view === "work" ? Cre(listRows, tab, filters)
    : view === "deviation" ? $re(listRows, filters)
    : view === "tasks" ? JE(pageRows, filters)
    : procurementAiWeeklyTable(pageRows);
  const riskNotice = view === "work" && tab === "high-risk" ? [
    data.warningFailures?.length ? "部分风险榜单读取失败（" + data.warningFailures.join("、") + "）。" : "",
    !rows[0]?.clue && data.warningUnavailable?.length ? "部分风险资料待核（" + data.warningUnavailable.join("、") + "）。" : "",
    procurementAiWarningArchiveError
  ].filter(Boolean).join(" ") : "";
  const deviationNotice = view === "deviation" && data.clueReadError ? "部分待核线索读取失败。" : "";
  const warning = view === "work" || view === "deviation" ? state.error || riskNotice || deviationNotice : "";
  return `${renderAiDiagnosisCards(cards, view, "采购部诊断视图")}
    <div class="gd-panel pai-panel">
      ${warning ? `<p class="pai-data-feedback" role="alert">${h(warning)}</p>` : ""}
      ${view === "weekly" ? "" : procurementAiControls(data, view, tab, rows, filters)}
      ${table}
      <div class="gd-pagination" data-pai-pagination="${pageKey}">${tt(sorted.length, page, pageSize, { sizeKey: pageKey })}</div>
    </div>`;
}

function revealProcurementAiTasks(newTasks = []) {
  const state = procurementAiState;
  const range = procurementAiRange("tasks");
  if (range && newTasks.some(task => task.registrationDate < range.start || task.registrationDate > range.end)) {
    state.dates.tasks = { mode: "", range: null, anchor: "" };
  }
  state.view = "tasks";
  state.tabs.tasks = "all";
  Object.assign(state.filters.tasks, { search: "", chain: "all", priority: "all", due: null, page: 1 });
  Rx();
}

Ei.addEventListener("click", event => {
  const button = event.target.closest("#pb-ai button");
  if (!button) return;
  const state = procurementAiState;
  const filters = state.filters[state.view];
  const scope = state.view === "tasks" ? "tasks" : "diagnosis";
  const { paiKind, paiTab, paiFacet, paiTimeMode, gdHeaderSort, gdAction } = button.dataset;
  const repaint = (selector) => { Rx(); if (selector) b("#pb-ai " + selector)?.focus({ preventScroll: true }); };
  if (paiKind) {
    if (paiKind === state.view) return;
    procurementAiPicker?.close(false);
    state.view = paiKind;
    repaint(`[data-pai-kind="${paiKind}"]`);
  } else if (paiTab) {
    if (paiTab === state.tabs[state.view]) return;
    state.tabs[state.view] = paiTab;
    filters.page = 1;
    if (state.view === "work") Object.assign(filters, { sort: "listedAt", sortDirection: "desc" });
    repaint(`[data-pai-tab="${paiTab}"]`);
  } else if (paiFacet) {
    filters[paiFacet] = button.dataset.value;
    filters.page = 1;
    repaint(`[data-pai-facet="${paiFacet}"][data-value="${CSS.escape(button.dataset.value)}"]`);
  } else if (gdHeaderSort) {
    event.stopPropagation();
    filters.sortDirection = filters.sort === gdHeaderSort
      ? filters.sortDirection === "asc" ? "desc" : "asc" : gdHeaderSort === "listedAt" ? "desc" : "asc";
    filters.sort = gdHeaderSort;
    filters.page = 1;
    repaint(`[data-gd-header-sort="${gdHeaderSort}"]`);
  } else if (gdAction) {
    event.stopPropagation();
    const row = state.rows.get(button.dataset.gdId);
    if (!row) return;
    if (gdAction === "analysis" && row.clue) openProcurementAiClue(row, state.view);
    else if (gdAction === "analysis") Hre(row);
    else if (gdAction === "task-detail") fne(row);
    else if (gdAction === "task-delete" && row.task) q1(row.task, "delete", {}, Rx);
  } else if (paiTimeMode) {
    procurementAiPicker?.close(false);
    procurementAiSetMode(scope, paiTimeMode);
    b(`#pb-ai [data-pai-time-mode="${paiTimeMode}"]`)?.focus({ preventScroll: true });
  } else if (button.hasAttribute("data-pai-date-range")) {
    procurementAiOpenCalendar(button, scope);
  } else if (button.hasAttribute("data-pai-due")) {
    procurementAiOpenCalendar(button, "due");
  } else if (button.hasAttribute("data-pai-clear-due")) {
    filters.due = null;
    filters.page = 1;
    repaint("[data-pai-due]");
  } else if (button.hasAttribute("data-pai-clear-registration")) {
    state.dates.tasks = { mode: "", anchor: "", range: null };
    filters.page = 1;
    repaint("[data-pai-date-range]");
  } else if (button.hasAttribute("data-pai-refresh")) {
    try {
      const modules = procurementAiModuleData(procurementAiRange(), true);
      state.error = modules.some(module => module.error) ? "部分看板数据读取失败，请刷新诊断后重试。" : "";
      K("已根据当前台账刷新采购部诊断");
    } catch {
      state.error = "诊断刷新失败，当前保留已读取的结果。";
      K("诊断刷新失败");
    }
    repaint("[data-pai-refresh]");
  } else if (button.hasAttribute("data-pai-task-create")) {
    ED({ department: "采购部", onSaved: revealProcurementAiTasks });
  } else if (button.hasAttribute("data-pai-task-import")) {
    dne({ department: "采购部", onSaved: revealProcurementAiTasks });
  } else if (button.hasAttribute("data-pai-week-action")) {
    procurementAiWeeklyAction(button);
  }
});
Ei.addEventListener("change", event => {
  const control = event.target;
  if (!control.closest("#pb-ai")) return;
  const state = procurementAiState;
  const scope = state.view === "tasks" ? "tasks" : "diagnosis";
  if (control.hasAttribute("data-pai-follow")) {
    const filters = state.filters[state.view];
    filters.follow = wE(control.value);
    filters.page = 1;
    Rx();
    b("#pb-ai [data-pai-follow]")?.focus({ preventScroll: true });
  }
  if (control.matches("[data-pai-time-year], [data-pai-time-unit]")) {
    const date = state.dates[scope];
    const today = Ma();
    const [currentYear, currentMonth] = (date.anchor || today).split("-").map(Number);
    const year = control.hasAttribute("data-pai-time-year") ? Number(control.value) : currentYear;
    const month = control.hasAttribute("data-pai-time-unit")
      ? (date.mode === "quarter" ? (Number(control.value) - 1) * 3 + 1 : Number(control.value))
      : currentMonth;
    const selected = year + "-" + String(month).padStart(2, "0") + "-01";
    date.anchor = selected > today ? today : selected;
    if (scope === "diagnosis") {
      state.filters.work.page = 1;
      state.filters.deviation.page = 1;
    } else {
      state.filters.tasks.page = 1;
    }
    const attribute = control.hasAttribute("data-pai-time-year") ? "data-pai-time-year" : "data-pai-time-unit";
    Rx();
    b(`#pb-ai [${attribute}]`)?.focus({ preventScroll: true });
  }
});

function handleProcurementAiSearch(event) {
  const input = event.target;
  if (event.isComposing || !input.matches("#pb-ai [data-pai-search]")) return;
  const filters = procurementAiState.filters[procurementAiState.view];
  if (filters.search === input.value) return;
  const start = input.selectionStart;
  const end = input.selectionEnd;
  filters.search = input.value;
  filters.page = 1;
  Rx();
  const updated = b("#pb-ai [data-pai-search]");
  if (updated) {
    updated.focus({ preventScroll: true });
    updated.setSelectionRange(start, end);
  }
}
Ei.addEventListener("input", handleProcurementAiSearch);
Ei.addEventListener("compositionend", handleProcurementAiSearch);
document.addEventListener("DOMContentLoaded", () => {
  if (b("#pb-ai")?.checkVisibility()) Rx();
  loadProcurementAiWarningArchive().then(loaded => {
    if (loaded && b("#pb-ai")?.checkVisibility()) Rx();
  }).catch(() => procurementAiWarningArchiveFailed("浏览器中的风险复核记录暂无法读取。"));
  loadProcurementAiWeeklyUploads().then(() => {
    if (procurementAiWeeklyUploads.size && b("#pb-ai")?.checkVisibility()) Rx();
  }).catch(() => {});
}, { once: true });

let procurementAiTaskRender = 0;
document.addEventListener("product-todos-updated", () => {
  const section = b("#pb-ai");
  if (!section?.checkVisibility() || procurementAiTaskRender) return;
  procurementAiTaskRender = requestAnimationFrame(() => {
    procurementAiTaskRender = 0;
    if (b("#pb-ai")?.checkVisibility()) Rx();
  });
});

