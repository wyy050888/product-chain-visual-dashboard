/* 部门管理最新版性能运行时：直接安装在主应用闭包内，避免外部补丁访问不到内部状态。 */
window.__PB_PROJECT_PERSON_CHAINS__ = function(names) {
  const assignments = new Map(names.map(name => [name, new Set()]));
  let ledgerRows = Object.values(te).filter(row => row.gdLedger);
  let useSampleLedger = !ledgerRows.length && !vD;
  if (useSampleLedger) {
    try {
      const stored = JSON.parse(localStorage.getItem(yD) || "[]");
      if (Array.isArray(stored)) ledgerRows = stored.filter(row => row?.gdLedger && row.gdManualEntry);
      useSampleLedger = !ledgerRows.length && !localStorage.getItem(wD);
    } catch {}
  }
  const rows = useSampleLedger ? Pb.map(([, ...cells]) =>
    Object.fromEntries(on.map(([field], index) => [field, cells[index]]))) : ledgerRows;
  for (const row of rows) {
    if (row.deletedAt || row.department !== "采购部") continue;
    const chain = jl(row.gdCategory);
    if (!ce.chains.includes(chain)) continue;
    for (const name of [...bw(row.primaryOwner), ...bw(row.secondaryOwner)]) {
      assignments.get(name)?.add(chain);
    }
  }
  return assignments;
};
const pbPreviousManagementRenderer=gr.management;
gr.management=l(function(){
  if (O.tabs.management === "score") return renderProcurementWeeklyScores();
  if(O.tabs.management!=="process")return pbPreviousManagementRenderer();
  O.tabs.process = pbProcessKey(O.tabs.process);
  const taskClosure = O.tabs.process === "task-closure";
  const e=nr("management",[["score","人员评分"],["process","关键指标大盘"]]);
  const controls = taskClosure ?
    `<span class="metric-help pm-task-closure-help" role="button" tabindex="0"
      aria-label="查看任务闭环管理取数说明" data-metric-rule="数据源取值统计来源于采购部WPS采购事项清单表"></span>${procurementTaskClosureControls()}` : "";
  const a=nr("process",pbProcessTabs,controls);
  return e+a+(taskClosure ? '<section class="pm-task-closure-view" data-pm-task-closure-content aria-label="任务闭环管理"></section>' : "");
},"pbRenderManagementLatest");

let procurementScoreMonth = "";

const procurementScoreBands = [
  { min: 90, label: "优秀", tone: "green", range: "90 分及以上" },
  { min: 80, label: "良好", tone: "blue", range: "80 分至不足 90 分" },
  { min: 70, label: "合格", tone: "orange", range: "70 分至不足 80 分" },
  { min: 0, label: "待改进", tone: "red", range: "低于 70 分" }
];
const procurementScoreDeviationTypes = ["工作遗漏", "协同卡点", "缺少方案", "资源错配"];
const personnelScoreDimensions = [
  { key: "submission", label: "日报提交合规", weight: 20,
    rule: [
      "① 按时提交，得 20 分。",
      "② 迟交（超过规定提交时间），一次性扣 2 分。",
      "③ 当日未提交，一次扣 4 分。"
    ].join("\n") },
  { key: "disclosure", label: "风险事项主动披露", weight: 30,
    rule: [
      "① 全部预警风险如实披露，得 30 分。",
      "② 存在系统预警事项，日报未提及、隐瞒不报，每条风险扣 10 分，扣完为止。",
      "③ 只写标题，不写风险现状，每条扣 5 分。"
    ].join("\n") },
  { key: "followUp", label: "事项跟进过程透明", weight: 25,
    rule: [
      "① 事项均写清进度、动作和协同，得 25 分。",
      "② 有事项只写结果、无过程跟进描述，每条扣 5 分。",
      "③ 完全没有跟进信息，或一句话带过，每条扣 10 分。"
    ].join("\n") },
  { key: "closure", label: "任务按期闭环", weight: 25,
    rule: [
      "① 按期闭环，得 25 分。",
      "② 到节点未闭环，同时写明原因和补救计划，每条扣 5 分。",
      "③ 到节点未闭环、无任何说明，每条扣 10 分，扣完为止。"
    ].join("\n") },
];



