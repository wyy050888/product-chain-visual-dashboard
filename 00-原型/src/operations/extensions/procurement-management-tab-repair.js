
(() => {
  "use strict";
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  const managementTabs = [
    ["score", "人员评分"],
    ["process", "关键指标大盘"]
  ];
  const processTabs = [
    ["supplier", "供应商管理"],
    ["selection", "自选品管理"],
    ["quote", "报价任务管理"],
    ["contract", "合同签署量"],
    ["project", "项目管理"],
    ["task-closure", "任务闭环管理"]
  ];
  const parkedSectionIds = ["pb-suppliers", "pb-selection"];
  let rendering = false;

  function normalizeManagementKey(key) {
    return key === "deviation" ? "score" : key;
  }

  function syncManagementTabLabel(tab, key, label) {
    if (key !== "score") {
      if (tab.textContent.trim() !== label) tab.textContent = label;
      tab.removeAttribute("aria-label");
      return;
    }
    const currentLabel = tab.querySelector(":scope > .pm-score-tab-label")?.textContent.trim();
    if (!tab.querySelector(":scope > .pm-score-tab-icon") || currentLabel !== label) {
      tab.innerHTML = '<span class="ai-logo ai-logo--icon pm-score-tab-icon" aria-hidden="true"></span><span class="pm-score-tab-label">人员评分</span>';
    }
    tab.setAttribute("aria-label", label);
  }

  /* 旧书签或历史脚本仍请求 deviation 时，统一回到人员评分。 */
  const originalManagementRenderer = window.__PB_RENDER_MANAGEMENT__;
  if (typeof originalManagementRenderer === "function" && !originalManagementRenderer.__pmDeviationRemoved) {
    const guardedManagementRenderer = function (group, value, force) {
      return originalManagementRenderer.call(this, group, group === "management" ? normalizeManagementKey(value) : value, force);
    };
    guardedManagementRenderer.__pmDeviationRemoved = true;
    window.__PB_RENDER_MANAGEMENT__ = guardedManagementRenderer;
  }

  function setTabState(tab, selected) {
    tab.classList.toggle("active", selected);
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("aria-pressed", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }

  function parkIntegratedSections(management) {
    for (const id of parkedSectionIds) {
      const section = document.getElementById(id);
      if (!section || !management.contains(section)) continue;
      section.hidden = true;
      section.setAttribute("aria-hidden", "true");
      view.append(section);
    }
  }

  function syncManagementTabs(management, selectedKey) {
    selectedKey = normalizeManagementKey(selectedKey);
    const header = management.querySelector(":scope > .sectionhead");
    const content = management.querySelector(":scope > .pb-content");
    if (!header || !content) return;
    window.__PB_SYNC_SCORE_PERIOD__?.(header, selectedKey === "score");

    const sourceHost = content.querySelector('[data-pb-tab="management"]')?.parentElement;
    if (sourceHost) {
      sourceHost.classList.add("pm-management-tabs-source");
      sourceHost.hidden = true;
      sourceHost.setAttribute("aria-hidden", "true");
      sourceHost.querySelectorAll('[data-pb-tab="management"]').forEach((tab) => {
        const copy = managementTabs.find(([key]) => key === tab.dataset.value);
        if (!copy) {
          tab.remove();
          return;
        }
        syncManagementTabLabel(tab, copy[0], copy[1]);
        setTabState(tab, tab.dataset.value === selectedKey);
      });
    }

    let headerHost = header.querySelector(":scope > .pm-management-tabs");
    if (!headerHost && sourceHost) {
      headerHost = sourceHost.cloneNode(true);
      headerHost.classList.remove("pm-management-tabs-source");
      headerHost.classList.add("pm-management-tabs");
      headerHost.hidden = false;
      headerHost.removeAttribute("aria-hidden");
      const period = header.querySelector(":scope > .dp-period");
      header.insertBefore(headerHost, period || null);
    }
    if (!headerHost) return;
    headerHost.setAttribute("role", "tablist");
    headerHost.setAttribute("aria-label", "部门管理视图");
    headerHost.querySelectorAll('[data-pb-tab="management"]').forEach((tab) => {
      const copy = managementTabs.find(([key]) => key === tab.dataset.value);
      if (!copy) {
        tab.remove();
        return;
      }
      syncManagementTabLabel(tab, copy[0], copy[1]);
      setTabState(tab, tab.dataset.value === selectedKey);
    });
  }

  function ensureProcessTabs(management, selectedKey) {
    const content = management.querySelector(":scope > .pb-content");
    const firstTab = content?.querySelector('[data-pb-tab="process"]');
    const host = firstTab?.parentElement;
    if (!host) return;

    host.classList.add("pm-process-tabs");
    host.setAttribute("role", "tablist");
    host.setAttribute("aria-label", "关键指标大盘模块");
    host.querySelectorAll('[data-pb-tab="process"]').forEach((tab) => {
      if (!processTabs.some(([key]) => key === tab.dataset.value)) tab.remove();
    });

    const anchor = [...host.children].find((child) => !child.matches?.('[data-pb-tab="process"]')) || null;
    for (const [key, label] of processTabs) {
      let tab = host.querySelector(`[data-pb-tab="process"][data-value="${key}"]`);
      if (!tab) {
        tab = document.createElement("button");
        tab.type = "button";
        tab.dataset.pbTab = "process";
        tab.dataset.value = key;
      }
      if (tab.textContent.trim() !== label) tab.textContent = label;
      host.insertBefore(tab, anchor);
      setTabState(tab, key === selectedKey);
    }
  }

  function renderManagement(group, value) {
    if (rendering) return false;
    if (group === "management") value = normalizeManagementKey(value);
    if (group === "process" && !processTabs.some(([key]) => key === value)) value = "supplier";
    const management = document.getElementById("pb-management");
    if (!management || typeof window.__PB_RENDER_MANAGEMENT__ !== "function") return false;

    /* 快速缓存已经就绪时，直接交给它处理；不要先执行 parkIntegratedSections。 */
    if (management.querySelector(":scope > .pb-content")?.dataset.pmFastShell === "true") {
      return window.__PB_RENDER_MANAGEMENT__(group, value);
    }

    rendering = true;
    try {
      parkIntegratedSections(management);
      if (!window.__PB_RENDER_MANAGEMENT__(group, value)) return false;
      const managementKey = group === "management" ? value : "process";
      const processKey = group === "process"
        ? value
        : management.dataset.pmProcessTab
          || management.querySelector('[data-pb-tab="process"].active')?.dataset.value
          || "supplier";
      syncManagementTabs(management, managementKey);
      if (managementKey === "process") {
        ensureProcessTabs(management, processKey);
      }
      requestAnimationFrame(() => {
        const current = document.getElementById("pb-management");
        if (!current) return;
        const currentManagementKey = current.dataset.pmManagementTab || managementKey;
        syncManagementTabs(current, currentManagementKey);
        if (currentManagementKey === "process") {
          ensureProcessTabs(current, current.dataset.pmProcessTab || processKey);
        }
      });
    } finally {
      rendering = false;
    }
    return true;
  }

  /*
   * 部门管理所有入口共用这一条局部切换链路。它只替换 #pb-management
   * 的内容区并同步一级/二级 TAB，不再模拟点击隐藏菜单，也不会重建整页。
   */
  window.__PB_SWITCH_MANAGEMENT__ = renderManagement;

  view.addEventListener("pb:management-rendered", (event) => {
    const management = event.target.closest?.("#pb-management") || document.getElementById("pb-management");
    if (!management) return;
    const managementKey = normalizeManagementKey(management.dataset.pmManagementTab || "score");
    syncManagementTabs(management, managementKey);
    if (managementKey === "process") {
      ensureProcessTabs(management, management.dataset.pmProcessTab || "supplier");
    }
  });

  /*
   * 不在 document 捕获阶段接管部门管理 TAB。
   * 顶部、二级及嵌套菜单均沿用其原有事件链，避免打断自选品等模块的本地交互。
   */

  const initialManagement = document.getElementById("pb-management");
  if (initialManagement) {
    const storedManagementKey = initialManagement.dataset.pmManagementTab
      || initialManagement.querySelector(':scope > .sectionhead [data-pb-tab="management"].active')?.dataset.value
      || "score";
    const initialManagementKey = normalizeManagementKey(storedManagementKey);
    const initialProcessKey = initialManagement.dataset.pmProcessTab
      || initialManagement.querySelector('[data-pb-tab="process"].active')?.dataset.value
      || "supplier";
    initialManagement.dataset.pmRenderedKey = initialManagementKey === "process"
      ? `process:${initialProcessKey}`
      : `management:${initialManagementKey}`;
    syncManagementTabs(initialManagement, initialManagementKey);
    if (initialManagementKey === "process") {
      ensureProcessTabs(initialManagement, initialProcessKey);
    }
    if (storedManagementKey !== initialManagementKey) {
      requestAnimationFrame(() => renderManagement("management", initialManagementKey));
    }
  }

  /* 顶部筛选等旧入口可能整段重建采购看板；重建后只做一次轻量 TAB 同步。 */
  let rebuildSyncScheduled = false;
  new MutationObserver(() => {
    if (rebuildSyncScheduled) return;
    rebuildSyncScheduled = true;
    requestAnimationFrame(() => {
      rebuildSyncScheduled = false;
      const management = document.getElementById("pb-management");
      if (!management) return;
      const managementKey = normalizeManagementKey(management.dataset.pmManagementTab
        || management.querySelector('[data-pb-tab="management"].active')?.dataset.value
        || "score");
      if (management.dataset.pmManagementTab === "deviation") {
        renderManagement("management", "score");
        return;
      }
      syncManagementTabs(management, managementKey);
      if (managementKey === "process") {
        ensureProcessTabs(management, management.dataset.pmProcessTab || "supplier");
      }
    });
  }).observe(view, { childList: true, subtree: false });
})();
