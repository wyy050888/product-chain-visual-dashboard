
function openProcurementSettingsDatabase(name, store, options) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, options);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}


const procurementTargetHistoryKey = "__targetChangeHistory";

function readProcurementTargetHistory(stored) {
  const history = JSON.parse(stored || "{}")?.[procurementTargetHistoryKey];
  return Array.isArray(history) ? history : [];
}

function buildProcurementTargetStore(targets, history, changes) {
  const nextHistory = [...history];
  const changed = changes.filter(({ before, after }) => before !== after);
  if (changed.length) {
    const actor = document.querySelector(".head .admin-account")?.textContent.trim() || "管理员账户";
    const time = new Date().toISOString();
    nextHistory.unshift(...changed.map(change => ({ ...change, actor, time })));
  }
  return nextHistory.length ? { ...targets, [procurementTargetHistoryKey]: nextHistory } : targets;
}

function saveProcurementTargetStore(storageKey, targets, stored, changes) {
  const next = buildProcurementTargetStore(targets, readProcurementTargetHistory(stored), changes);
  if (localStorage.getItem(storageKey) !== stored) {
    throw Error("目标配置已更新，请重新保存。");
  }
  localStorage.setItem(storageKey, JSON.stringify(next));
}

const procurementFeeTargetStorageKey = "procurement-fee-targets-v1";
const allFeeTargetProducts = "全部产品";
const managementFeeTargetKeys = { 四季品: "yearRoundManagementRate", 两季品: "twoSeasonManagementRate" };
const procurementFeeTargetGroups = [
  ["装配费率", [["assemblyRate", allFeeTargetProducts]]],
  ["管理费率", Object.entries(managementFeeTargetKeys).map(([scope, key]) => [key, scope])],
  ["利润费率", [["profitRate", allFeeTargetProducts]]],
  ["税费率", [["taxRate", allFeeTargetProducts]]]
];
const procurementFeeTargetKeys = procurementFeeTargetGroups.flatMap(([, fields]) => fields.map(([key]) => key));

function loadProcurementFeeTargets(raw = localStorage.getItem(procurementFeeTargetStorageKey)) {
  const stored = JSON.parse(raw || "{}");
  return Object.fromEntries(procurementFeeTargetKeys.map(key => [key, stored?.[key]])
    .filter(([, rate]) => Number.isFinite(rate) && rate >= 0 && rate <= 100));
}

const selectionTargetMetrics = new Map([
  [0, "到样数量"],
  [2, "意向数量"],
  [3, "确品数量"],
  [4, "立项数量"],
  [5, "上市数量"]
]);
const selectionTargetChainOrder = [2, 0, 1, 3];
const selectionTargetStorageKey = "procurement-selection-monthly-targets-v1";
const selectionTargetImportModule = "自选品目标";
function loadSelectionMonthlyTargets(stored = localStorage.getItem(selectionTargetStorageKey)) {
  const targets = JSON.parse(stored || "{}");
  if (!targets || typeof targets !== "object" || Array.isArray(targets)) return {};
  delete targets[procurementTargetHistoryKey];
  return targets;
}

let selectionMonthlyTargets = {};
try {
  selectionMonthlyTargets = loadSelectionMonthlyTargets();
} catch {}

