
const inventoryTurnoverTargetStorageKey = "procurement-inventory-turnover-targets-v1";
// 仅初始化未配置的原型，已有设置（含手动清空）以保存记录为准。
const inventoryTurnoverInitialTargets = {
  "2026-Q1": 2.5, "2026-Q2": 2.5, "2026-Q3": 2.5, "2026-Q4": 2.5, "2026": 10
};
let inventoryTurnoverTargetDatabase;
let inventoryTurnoverTargetSnapshot = readLegacyInventoryTurnoverTargetStore();

function readLegacyInventoryTurnoverTargetStore() {
  try {
    const stored = localStorage.getItem(inventoryTurnoverTargetStorageKey);
    if (stored === null) return inventoryTurnoverInitialTargets;
    const record = JSON.parse(stored);
    return record && typeof record === "object" && !Array.isArray(record) ? record : {};
  } catch {
    return {};
  }
}

function loadInventoryTurnoverTargets(record = inventoryTurnoverTargetSnapshot) {
  return Object.fromEntries(Object.entries(record).filter(([key, value]) =>
    /^[1-9]\d{3}(?:-Q[1-4])?$/.test(key) && Number.isFinite(value) && value >= 0
  ));
}

function inventoryTurnoverTargetHistory(record) {
  const history = record[procurementTargetHistoryKey];
  return Array.isArray(history) ? history : [];
}

function openInventoryTurnoverTargetDatabase() {
  inventoryTurnoverTargetDatabase ||= openProcurementSettingsDatabase(inventoryTurnoverTargetStorageKey, "settings")
    .catch(error => {
      inventoryTurnoverTargetDatabase = null;
      throw error;
    });
  return inventoryTurnoverTargetDatabase;
}

async function readInventoryTurnoverTargetStore() {
  const database = await openInventoryTurnoverTargetDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction("settings").objectStore("settings").get("quarters");
    request.onsuccess = () => resolve(request.result ?? readLegacyInventoryTurnoverTargetStore());
    request.onerror = () => reject(request.error);
  });
}

function setInventoryTurnoverTargetSnapshot(record) {
  inventoryTurnoverTargetSnapshot = record;
  document.dispatchEvent(new Event("pb:turnover-targets-updated"));
}

function refreshInventoryTurnoverTargetStore() {
  return readInventoryTurnoverTargetStore().then(setInventoryTurnoverTargetSnapshot).catch(() => {});
}

